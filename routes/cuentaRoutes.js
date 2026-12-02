const express = require('express');
const router = express.Router();

const Cuenta = require('../models/Cuenta');
const Mesa = require('../models/Mesa');

router.post('/', async (req, res) => {
    try {
        const { codigoMesa } = req.body;

        if (!codigoMesa) {
            return res.status(400).json({
                mensaje: 'Debes indicar el código de la mesa'
            });
        }

        const mesa = await Mesa.findOne({ codigo: codigoMesa });

        if (!mesa) {
            return res.status(404).json({
                mensaje: 'Mesa no encontrada'
            });
        }

        const cuentaExistente = await Cuenta.findOne({
            mesa: mesa._id,
            estado: 'abierta'
        });

        if (cuentaExistente) {
            return res.status(400).json({
                mensaje: 'La mesa ya tiene una cuenta abierta',
                cuenta: cuentaExistente
            });
        }

        const nuevaCuenta = new Cuenta({
            mesa: mesa._id
        });

        await nuevaCuenta.save();

        mesa.estado = 'ocupada';
        await mesa.save();

        res.status(201).json({
            mensaje: 'Cuenta creada correctamente',
            cuenta: nuevaCuenta
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al crear la cuenta',
            error: error.message
        });
    }
});

router.get('/', async (req, res) => {
    try {
        const cuentas = await Cuenta.find()
            .populate('mesa');

        res.json({
            mensaje: 'Cuentas obtenidas correctamente',
            total: cuentas.length,
            cuentas: cuentas
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al obtener las cuentas',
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
        }).populate('mesa');

        if (!cuenta) {
            return res.status(404).json({
                mensaje: 'La mesa no tiene una cuenta abierta'
            });
        }

        res.json({
            mensaje: 'Cuenta obtenida correctamente',
            cuenta: cuenta
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al obtener la cuenta',
            error: error.message
        });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const cuenta = await Cuenta.findById(req.params.id)
            .populate('mesa');

        if (!cuenta) {
            return res.status(404).json({
                mensaje: 'Cuenta no encontrada'
            });
        }

        res.json({
            mensaje: 'Cuenta obtenida correctamente',
            cuenta
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al consultar la cuenta',
            error: error.message
        });
    }
});

module.exports = router;
