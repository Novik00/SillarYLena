const Ingrediente = require('../models/Ingrediente');
const Receta = require('../models/Receta');
const MovimientoInventario = require('../models/MovimientoInventario');

function convertirCantidad(cantidad, unidadOrigen, unidadDestino) {
    const conversiones = {
        kg: { tipo: 'peso', factor: 1000 },
        g: { tipo: 'peso', factor: 1 },
        l: { tipo: 'volumen', factor: 1000 },
        ml: { tipo: 'volumen', factor: 1 },
        unidad: { tipo: 'unidad', factor: 1 }
    };

    const origen = conversiones[unidadOrigen];
    const destino = conversiones[unidadDestino];

    if (!origen || !destino || origen.tipo !== destino.tipo) {
        throw new Error('Las unidades del ingrediente no son compatibles');
    }

    return Number(
        (cantidad * origen.factor / destino.factor).toFixed(6)
    );
}

async function descontarIngredientes(platos, session) {
    const consumos = new Map();

    for (const plato of platos) {
        const receta = await Receta.findOne({
            platoId: plato.platoId,
            seccion: plato.seccion
        }).session(session);

        if (!receta) {
            throw new Error(
                `El plato ${plato.nombre} no tiene una receta registrada`
            );
        }

        for (const item of receta.ingredientes) {
            const ingrediente = await Ingrediente.findById(
                item.ingrediente
            ).session(session);

            if (!ingrediente || !ingrediente.activo) {
                throw new Error(
                    'Uno de los ingredientes no está disponible'
                );
            }

            const cantidad = convertirCantidad(
                item.cantidad * plato.cantidad,
                item.unidad,
                ingrediente.unidad
            );

            const id = String(ingrediente._id);

            if (consumos.has(id)) {
                consumos.get(id).cantidad += cantidad;
            } else {
                consumos.set(id, {
                    ingredienteId: ingrediente._id,
                    nombre: ingrediente.nombre,
                    cantidad
                });
            }
        }
    }

    for (const consumo of consumos.values()) {
        const ingrediente = await Ingrediente.findById(
            consumo.ingredienteId
        ).session(session);

        if (!ingrediente || !ingrediente.activo) {
            throw new Error(
                `El ingrediente ${consumo.nombre} ya no está disponible`
            );
        }

        const stockAnterior = ingrediente.stock;

        if (stockAnterior < consumo.cantidad) {
            throw new Error(
                `Stock insuficiente de ${ingrediente.nombre}. ` +
                `Disponible: ${stockAnterior} ${ingrediente.unidad}`
            );
        }

        const resultado = await Ingrediente.updateOne(
            {
                _id: ingrediente._id,
                activo: true,
                stock: { $gte: consumo.cantidad }
            },
            {
                $inc: { stock: -consumo.cantidad }
            },
            { session }
        );

        if (resultado.modifiedCount !== 1) {
            throw new Error(
                `No se pudo descontar el stock de ${ingrediente.nombre}`
            );
        }

        const stockNuevo = Number(
            (stockAnterior - consumo.cantidad).toFixed(6)
        );

        await MovimientoInventario.create([{
            ingrediente: ingrediente._id,
            tipo: 'salida',
            cantidad: consumo.cantidad,
            stockAnterior,
            stockNuevo,
            motivo: 'Consumo por pedido'
        }], { session });
    }
}

module.exports = {
    convertirCantidad,
    descontarIngredientes
};
