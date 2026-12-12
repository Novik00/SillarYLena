const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Pedido = require('../models/Pedido');
const Cuenta = require('../models/Cuenta');
const Mesa = require('../models/Mesa');
const Plato = require('../models/Plato');
const MenuDelDia = require('../models/MenuDelDia');

const verificarCocinero = require('../middleware/authCocinero');
const { descontarIngredientes } = require('../services/inventarioService');

function crearError(mensaje, estado = 400) {
    const error = new Error(mensaje);
    error.status = estado;
    return error;
}

router.post('/', async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const { codigoMesa, platos } = req.body;

        if (!codigoMesa || !Array.isArray(platos) || platos.length === 0) {
            throw crearError('Debes indicar la mesa y al menos un plato');
        }

        let resultadoPedido;
        let resultadoCuenta;

        await session.withTransaction(async () => {
            const mesa = await Mesa.findOne({
                codigo: codigoMesa
            }).session(session);

            if (!mesa) {
                throw crearError('Mesa no encontrada', 404);
            }

            const fechaHoy = new Intl.DateTimeFormat('en-CA', {
                timeZone: 'America/Lima',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).format(new Date());

            const inicioDia = new Date(`${fechaHoy}T00:00:00.000Z`);
            const finDia = new Date(inicioDia);
            finDia.setUTCDate(finDia.getUTCDate() + 1);

            const menuDelDia = await MenuDelDia.findOne({
                fecha: {
                    $gte: inicioDia,
                    $lt: finDia
                }
            }).session(session);

            const platosPedido = [];
            let totalPedido = 0;

            for (const item of platos) {
                const { platoId, seccion, cantidad } = item;

                if (!mongoose.isValidObjectId(platoId)) {
                    throw crearError('Identificador de plato no válido');
                }

                if (!Number.isInteger(cantidad) || cantidad < 1) {
                    throw crearError(
                        'La cantidad debe ser un número entero mayor a cero'
                    );
                }

                if (!['carta', 'menu-del-dia'].includes(seccion)) {
                    throw crearError(
                        'La sección debe ser carta o menu-del-dia'
                    );
                }

                let platoEncontrado;

                if (seccion === 'carta') {
                    platoEncontrado = await Plato.findById(
                        platoId
                    ).session(session);

                    if (!platoEncontrado) {
                        throw crearError(
                            'Plato de la carta no encontrado',
                            404
                        );
                    }
                } else {
                    if (!menuDelDia) {
                        throw crearError(
                            'No existe un menú del día para hoy',
                            404
                        );
                    }

                    platoEncontrado = menuDelDia.platos.id(platoId);

                    if (!platoEncontrado) {
                        throw crearError(
                            'Plato del menú del día no encontrado',
                            404
                        );
                    }
                }

                if (!platoEncontrado.disponible) {
                    throw crearError(
                        `El plato ${platoEncontrado.nombre} está agotado`
                    );
                }

                const subtotal = platoEncontrado.precio * cantidad;

                platosPedido.push({
                    platoId: platoEncontrado._id,
                    nombre: platoEncontrado.nombre,
                    seccion,
                    cantidad,
                    precio: platoEncontrado.precio,
                    subtotal
                });

                totalPedido += subtotal;
            }

            await descontarIngredientes(platosPedido, session);

            let cuenta = await Cuenta.findOne({
                mesa: mesa._id,
                estado: 'abierta'
            }).session(session);

            if (!cuenta) {
                cuenta = new Cuenta({
                    mesa: mesa._id
                });

                await cuenta.save({ session });

                mesa.estado = 'ocupada';
                await mesa.save({ session });
            }

            const nuevoPedido = new Pedido({
                cuenta: cuenta._id,
                mesa: mesa._id,
                platos: platosPedido,
                total: totalPedido
            });

            await nuevoPedido.save({ session });

            cuenta.total += totalPedido;
            cuenta.saldoPendiente += totalPedido;

            await cuenta.save({ session });

            resultadoPedido = nuevoPedido;
            resultadoCuenta = cuenta;
        });

        res.status(201).json({
            mensaje: 'Pedido registrado y stock actualizado correctamente',
            pedido: resultadoPedido,
            cuenta: {
                total: resultadoCuenta.total,
                totalPagado: resultadoCuenta.totalPagado,
                saldoPendiente: resultadoCuenta.saldoPendiente
            }
        });

    } catch (error) {
        console.error('ERROR AL REGISTRAR PEDIDO:', error);

        res.status(error.status || 500).json({
            mensaje: error.status
                ? error.message
                : 'Error al registrar el pedido',
            error: error.message
        });

    } finally {
        await session.endSession();
    }
});

router.get('/', async (req, res) => {
    try {
        const pedidos = await Pedido.find()
            .populate('mesa')
            .populate('cuenta')
            .sort({ createdAt: -1 });

        res.json({
            mensaje: 'Pedidos obtenidos correctamente',
            total: pedidos.length,
            pedidos
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al obtener los pedidos',
            error: error.message
        });
    }
});

router.get('/cocina', verificarCocinero, async (req, res) => {
    try {
        const pedidos = await Pedido.find({
            estado: {
                $in: ['Pendiente', 'En preparación']
            }
        })
            .populate('mesa')
            .sort({ createdAt: 1 });

        res.json({
            mensaje: 'Pedidos de cocina obtenidos correctamente',
            total: pedidos.length,
            pedidos
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al obtener los pedidos de cocina',
            error: error.message
        });
    }
});

router.get('/mesa/:codigoMesa', async (req, res) => {
    try {
        const mesa = await Mesa.findOne({
            codigo: req.params.codigoMesa
        });

        if (!mesa) {
            return res.status(404).json({
                mensaje: 'Mesa no encontrada'
            });
        }

        const cuenta = await Cuenta.findOne({
            mesa: mesa._id,
            estado: 'abierta'
        });

        if (!cuenta) {
            return res.json({
                mensaje: 'No hay pedidos en esta visita',
                total: 0,
                pedidos: []
            });
        }

        const pedidos = await Pedido.find({
            mesa: mesa._id,
            cuenta: cuenta._id
        }).sort({ createdAt: 1 });

        res.json({
            mensaje: 'Pedidos de la visita actual obtenidos correctamente',
            total: pedidos.length,
            pedidos
        });

    } catch (error) {
        console.error('ERROR AL OBTENER PEDIDOS DE LA MESA:', error);

        res.status(500).json({
            mensaje: 'Error al obtener los pedidos de la mesa',
            error: error.message
        });
    }
});

router.put('/:id/estado', verificarCocinero, async (req, res) => {
    try {
        const { estado } = req.body;

        const pedido = await Pedido.findById(req.params.id);

        if (!pedido) {
            return res.status(404).json({
                mensaje: 'Pedido no encontrado'
            });
        }

        const transicionesPermitidas = {
            'Pendiente': ['En preparación'],
            'En preparación': ['Listo']
        };

        const estadosSiguientes = transicionesPermitidas[pedido.estado];

        if (!estadosSiguientes || !estadosSiguientes.includes(estado)) {
            return res.status(400).json({
                mensaje: `No se puede cambiar de ${pedido.estado} a ${estado}`
            });
        }

        pedido.estado = estado;

        await pedido.save();

        res.json({
            mensaje: 'Estado del pedido actualizado correctamente',
            pedido
        });

    } catch (error) {
        console.error('ERROR AL ACTUALIZAR PEDIDO:', error);

        res.status(500).json({
            mensaje: 'Error al actualizar el pedido',
            error: error.message
        });
    }
});

module.exports = router;
