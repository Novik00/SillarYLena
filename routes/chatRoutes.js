const express = require('express');
const router = express.Router();

const responderChat = require('../services/chatService');

router.post('/', async (req, res) => {
    try {
        const { mensaje, historial = [] } = req.body;

        if (!mensaje || typeof mensaje !== 'string' || !mensaje.trim()) {
            return res.status(400).json({
                mensaje: 'Debes escribir un mensaje'
            });
        }

        if (mensaje.length > 1000) {
            return res.status(400).json({
                mensaje: 'El mensaje no puede superar los 1000 caracteres'
            });
        }

        if (!Array.isArray(historial) || historial.length > 20) {
            return res.status(400).json({
                mensaje: 'El historial de conversación no es válido'
            });
        }

        const historialValido = historial.every(item =>
            item &&
            ['user', 'model'].includes(item.role) &&
            typeof item.text === 'string' &&
            item.text.length <= 2000
        );

        if (!historialValido) {
            return res.status(400).json({
                mensaje: 'El historial contiene mensajes no válidos'
            });
        }

        const respuesta = await responderChat(
            mensaje.trim(),
            historial
        );

        res.json({
            respuesta: respuesta.respuesta,
            acciones: respuesta.acciones
        });
        
    } catch (error) {
        console.error('Error en el chat inteligente:', error);

        res.status(500).json({
            mensaje: 'No se pudo obtener una respuesta. Inténtalo nuevamente.'
        });
    }
});

module.exports = router;
