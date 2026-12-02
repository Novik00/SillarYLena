const mongoose = require('mongoose');

const documentoSchema = new mongoose.Schema({

    cuenta: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Cuenta',
        required: true,
        unique: true
    },

    tipo: {
        type: String,
        enum: ['boleta', 'factura'],
        required: true
    },

    numero: {
        type: String,
        required: true,
        unique: true
    },

    cliente: {
        nombre: {
            type: String,
            required: true
        },

        dni: {
            type: String,
            default: ''
        },

        ruc: {
            type: String,
            default: ''
        },

        razonSocial: {
            type: String,
            default: ''
        },

        direccion: {
            type: String,
            default: ''
        }
    },

    total: {
        type: Number,
        required: true,
        min: 0
    },

    fechaEmision: {
        type: Date,
        default: Date.now
    }

}, {
    timestamps: true
});

module.exports = mongoose.model('Documento', documentoSchema);
