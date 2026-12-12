const express = require('express');
const router = express.Router();
const Ingrediente = require('../models/Ingrediente');
const MovimientoInventario = require('../models/MovimientoInventario');
const verificarAdmin = require('../middleware/authAdmin');

router.post('/', verificarAdmin, async (req, res) => {
    try {
        const { nombre, unidad, stock, stockMinimo, costoUnitario } = req.body;

        if (!nombre || !unidad) {
            return res.status(400).json({
                mensaje: 'El nombre y la unidad son obligatorios'
            });
        }

        const ingredienteExistente = await Ingrediente.findOne({
            nombre: nombre.trim()
        });

        if (ingredienteExistente) {
            return res.status(400).json({
                mensaje: 'Este ingrediente ya está registrado'
            });
        }

        const nuevoIngrediente = new Ingrediente({
            nombre,
            unidad,
            stock: stock ?? 0,
            stockMinimo: stockMinimo ?? 0,
            costoUnitario: costoUnitario ?? 0
        });

        await nuevoIngrediente.save();

        res.status(201).json({
            mensaje: 'Ingrediente registrado correctamente',
            ingrediente: nuevoIngrediente
        });

    } catch (error) {
        res.status(400).json({
            mensaje: 'Error al registrar ingrediente',
            error: error.message
        });
    }
});

router.get('/', verificarAdmin, async (req, res) => {
    try {
        const ingredientes = await Ingrediente.find()
            .sort({ nombre: 1 });

        res.json({
            mensaje: 'Ingredientes obtenidos correctamente',
            total: ingredientes.length,
            ingredientes
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al obtener ingredientes',
            error: error.message
        });
    }
});

router.put('/:id', verificarAdmin, async (req, res) => {
    try {
        const { nombre, unidad, stockMinimo, costoUnitario } = req.body;

        const ingrediente = await Ingrediente.findByIdAndUpdate(
            req.params.id,
            { nombre, unidad, stockMinimo, costoUnitario },
            { new: true, runValidators: true }
        );

        if (!ingrediente) {
            return res.status(404).json({
                mensaje: 'Ingrediente no encontrado'
            });
        }

        res.json({
            mensaje: 'Ingrediente actualizado correctamente',
            ingrediente
        });

    } catch (error) {
        res.status(400).json({
            mensaje: 'Error al actualizar ingrediente',
            error: error.message
        });
    }
});

router.put('/:id/estado', verificarAdmin, async (req, res) => {
    try {
        const { activo } = req.body;

        if (typeof activo !== 'boolean') {
            return res.status(400).json({
                mensaje: 'El campo activo debe ser true o false'
            });
        }

        const ingrediente = await Ingrediente.findByIdAndUpdate(
            req.params.id,
            { activo },
            { new: true }
        );

        if (!ingrediente) {
            return res.status(404).json({
                mensaje: 'Ingrediente no encontrado'
            });
        }

        res.json({
            mensaje: 'Estado actualizado correctamente',
            ingrediente
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al actualizar estado',
            error: error.message
        });
    }
});

router.post('/:id/entrada', verificarAdmin, async (req, res) => {
    try {
        const { cantidad, motivo } = req.body;

        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            return res.status(400).json({
                mensaje: 'La cantidad debe ser mayor a cero'
            });
        }

        if (!motivo || !motivo.trim()) {
            return res.status(400).json({
                mensaje: 'Debes indicar el motivo de la entrada'
            });
        }

        const ingrediente = await Ingrediente.findById(req.params.id);

        if (!ingrediente || !ingrediente.activo) {
            return res.status(404).json({
                mensaje: 'Ingrediente no encontrado o inactivo'
            });
        }

        const stockAnterior = ingrediente.stock;
        const stockNuevo = stockAnterior + cantidad;

        ingrediente.stock = stockNuevo;
        await ingrediente.save();

        try {
            await MovimientoInventario.create({
                ingrediente: ingrediente._id,
                tipo: 'entrada',
                cantidad,
                stockAnterior,
                stockNuevo,
                motivo: motivo.trim()
            });
        } catch (error) {
            ingrediente.stock = stockAnterior;
            await ingrediente.save();
            throw error;
        }

        res.json({
            mensaje: 'Entrada registrada correctamente',
            ingrediente
        });

    } catch (error) {
        res.status(400).json({
            mensaje: 'Error al registrar entrada',
            error: error.message
        });
    }
});

router.post('/:id/salida', verificarAdmin, async (req, res) => {
    try {
        const { cantidad, motivo } = req.body;

        if (!Number.isFinite(cantidad) || cantidad <= 0) {
            return res.status(400).json({
                mensaje: 'La cantidad debe ser mayor a cero'
            });
        }

        if (!motivo || !motivo.trim()) {
            return res.status(400).json({
                mensaje: 'Debes indicar el motivo de la salida'
            });
        }

        const ingrediente = await Ingrediente.findById(req.params.id);

        if (!ingrediente || !ingrediente.activo) {
            return res.status(404).json({
                mensaje: 'Ingrediente no encontrado o inactivo'
            });
        }

        if (ingrediente.stock < cantidad) {
            return res.status(400).json({
                mensaje: 'No hay suficiente stock disponible',
                stockDisponible: ingrediente.stock
            });
        }

        const stockAnterior = ingrediente.stock;
        const stockNuevo = stockAnterior - cantidad;

        ingrediente.stock = stockNuevo;
        await ingrediente.save();

        try {
            await MovimientoInventario.create({
                ingrediente: ingrediente._id,
                tipo: 'salida',
                cantidad,
                stockAnterior,
                stockNuevo,
                motivo: motivo.trim()
            });
        } catch (error) {
            ingrediente.stock = stockAnterior;
            await ingrediente.save();
            throw error;
        }

        res.json({
            mensaje: 'Salida registrada correctamente',
            ingrediente
        });

    } catch (error) {
        res.status(400).json({
            mensaje: 'Error al registrar salida',
            error: error.message
        });
    }
});

router.get('/movimientos/historial', verificarAdmin, async (req, res) => {
    try {
        const movimientos = await MovimientoInventario.find()
            .populate('ingrediente', 'nombre unidad')
            .sort({ createdAt: -1 });

        res.json({
            mensaje: 'Historial obtenido correctamente',
            total: movimientos.length,
            movimientos
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al obtener historial',
            error: error.message
        });
    }
});

module.exports = router;
