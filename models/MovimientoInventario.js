const mongoose = require('mongoose');
const movimientoInventarioSchema = new mongoose.Schema({
    ingrediente: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Ingrediente',
        required: true
    },

    tipo: {
        type: String,
        enum: ['entrada', 'salida'],
        required: true
    },

    cantidad: {
        type: Number,
        required: true,
        min: 0.001
    },

    stockAnterior: {
        type: Number,
        required: true,
        min: 0
    },

    stockNuevo: {
        type: Number,
        required: true,
        min: 0
    },

    motivo: {
        type: String,
        required: true,
        trim: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model(
    'MovimientoInventario',
    movimientoInventarioSchema
);
