const express = require('express');
const router = express.Router();

const verificarCajero = require('../middleware/authCajero');
const Documento = require('../models/Documento');

const {
    obtenerCuentasAbiertas,
    obtenerHistorialPagos
} = require('../controllers/cajaController');

router.get('/cuentas-abiertas', verificarCajero, obtenerCuentasAbiertas);

router.get('/historial-pagos', verificarCajero, obtenerHistorialPagos);

// Obtener boletas y facturas
router.get('/documentos', verificarCajero, async (req, res) => {
    try {
        const documentos = await Documento.find()
            .populate({
                path: 'cuenta',
                populate: {
                    path: 'mesa'
                }
            })
            .sort({ fechaEmision: -1 });

        res.json({ documentos });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al consultar los documentos.',
            error: error.message
        });
    }
});

module.exports = router;
