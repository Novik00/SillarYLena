const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Receta = require('../models/Receta');
const Ingrediente = require('../models/Ingrediente');
const Plato = require('../models/Plato');
const MenuDelDia = require('../models/MenuDelDia');
const verificarAdmin = require('../middleware/authAdmin');

const unidadesCompatibles = {
    kg: 'peso',
    g: 'peso',
    l: 'volumen',
    ml: 'volumen',
    unidad: 'unidad'
};

async function buscarPlato(platoId, seccion) {
    if (seccion === 'carta') {
        return await Plato.findById(platoId);
    }

    const menu = await MenuDelDia.findOne({
        'platos._id': platoId
    });

    if (!menu) return null;

    return menu.platos.id(platoId);
}

router.post('/', verificarAdmin, async (req, res) => {
    try {
        const { platoId, seccion, ingredientes } = req.body;

        if (!mongoose.Types.ObjectId.isValid(platoId)) {
            return res.status(400).json({
                mensaje: 'ID del plato inválido'
            });
        }

        if (!['carta', 'menu-del-dia'].includes(seccion)) {
            return res.status(400).json({
                mensaje: 'Sección inválida'
            });
        }

        if (!Array.isArray(ingredientes) || ingredientes.length === 0) {
            return res.status(400).json({
                mensaje: 'La receta debe tener ingredientes'
            });
        }

        const plato = await buscarPlato(platoId, seccion);

        if (!plato) {
            return res.status(404).json({
                mensaje: 'Plato no encontrado'
            });
        }

        const recetaExistente = await Receta.findOne({
            platoId,
            seccion
        });

        if (recetaExistente) {
            return res.status(400).json({
                mensaje: 'Este plato ya tiene una receta registrada'
            });
        }

        const ingredientesValidados = [];

        for (const item of ingredientes) {
            const { ingrediente, cantidad, unidad } = item;

            if (!mongoose.Types.ObjectId.isValid(ingrediente)) {
                return res.status(400).json({
                    mensaje: 'ID de ingrediente inválido'
                });
            }

            if (!Number.isFinite(cantidad) || cantidad <= 0) {
                return res.status(400).json({
                    mensaje: 'La cantidad debe ser mayor a cero'
                });
            }

            const ingredienteEncontrado = await Ingrediente.findById(ingrediente);

            if (!ingredienteEncontrado || !ingredienteEncontrado.activo) {
                return res.status(400).json({
                    mensaje: 'Ingrediente no encontrado o inactivo'
                });
            }

            if (
                !unidadesCompatibles[unidad] ||
                unidadesCompatibles[unidad] !== unidadesCompatibles[ingredienteEncontrado.unidad]
            ) {
                return res.status(400).json({
                    mensaje: `La unidad ${unidad} no es compatible con ${ingredienteEncontrado.unidad}`
                });
            }

            ingredientesValidados.push({
                ingrediente,
                cantidad,
                unidad
            });
        }

        const nuevaReceta = new Receta({
            platoId,
            seccion,
            ingredientes: ingredientesValidados
        });

        await nuevaReceta.save();

        res.status(201).json({
            mensaje: 'Receta registrada correctamente',
            receta: nuevaReceta
        });

    } catch (error) {
        res.status(400).json({
            mensaje: 'Error al registrar receta',
            error: error.message
        });
    }
});

router.get('/', verificarAdmin, async (req, res) => {
    try {
        const recetas = await Receta.find()
            .populate('ingredientes.ingrediente', 'nombre unidad stock')
            .sort({ createdAt: -1 });

        res.json({
            mensaje: 'Recetas obtenidas correctamente',
            total: recetas.length,
            recetas
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al obtener recetas',
            error: error.message
        });
    }
});

router.put('/:id', verificarAdmin, async (req, res) => {
    try {
        const { ingredientes } = req.body;

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                mensaje: 'ID de receta inválido'
            });
        }

        if (!Array.isArray(ingredientes) || ingredientes.length === 0) {
            return res.status(400).json({
                mensaje: 'La receta debe tener ingredientes'
            });
        }

        const receta = await Receta.findById(req.params.id);

        if (!receta) {
            return res.status(404).json({
                mensaje: 'Receta no encontrada'
            });
        }

        const ingredientesValidados = [];

        for (const item of ingredientes) {
            const { ingrediente, cantidad, unidad } = item;

            if (!mongoose.Types.ObjectId.isValid(ingrediente)) {
                return res.status(400).json({
                    mensaje: 'ID de ingrediente inválido'
                });
            }

            if (!Number.isFinite(cantidad) || cantidad <= 0) {
                return res.status(400).json({
                    mensaje: 'La cantidad debe ser mayor a cero'
                });
            }

            const ingredienteEncontrado = await Ingrediente.findById(ingrediente);

            if (!ingredienteEncontrado || !ingredienteEncontrado.activo) {
                return res.status(400).json({
                    mensaje: 'Ingrediente no encontrado o inactivo'
                });
            }

            if (
                !unidadesCompatibles[unidad] ||
                unidadesCompatibles[unidad] !== unidadesCompatibles[ingredienteEncontrado.unidad]
            ) {
                return res.status(400).json({
                    mensaje: `La unidad ${unidad} no es compatible con ${ingredienteEncontrado.unidad}`
                });
            }

            ingredientesValidados.push({
                ingrediente,
                cantidad,
                unidad
            });
        }

        receta.ingredientes = ingredientesValidados;

        await receta.save();

        res.json({
            mensaje: 'Receta actualizada correctamente',
            receta
        });

    } catch (error) {
        res.status(400).json({
            mensaje: 'Error al actualizar receta',
            error: error.message
        });
    }
});

module.exports = router;
