const mongoose = require('mongoose');
const ingredienteSchema = new mongoose.Schema({
    nombre: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },

    unidad: {
        type: String,
        enum: ['kg', 'g', 'l', 'ml', 'unidad'],
        required: true
    },

    stock: {
        type: Number,
        required: true,
        default: 0,
        min: 0
    },

    stockMinimo: {
        type: Number,
        required: true,
        default: 0,
        min: 0
    },

    costoUnitario: {
        type: Number,
        default: 0,
        min: 0
    },

    activo: {
        type: Boolean,
        default: true
    }

}, {
    timestamps: true
});

module.exports = mongoose.model('Ingrediente', ingredienteSchema);
