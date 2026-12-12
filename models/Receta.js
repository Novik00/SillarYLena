const mongoose = require('mongoose');
const recetaSchema = new mongoose.Schema({
    platoId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },

    seccion: {
        type: String,
        enum: ['carta', 'menu-del-dia'],
        required: true
    },

    ingredientes: [{
        ingrediente: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Ingrediente',
            required: true
        },

        cantidad: {
            type: Number,
            required: true,
            min: 0.001
        },

        unidad: {
            type: String,
            enum: ['kg', 'g', 'l', 'ml', 'unidad'],
            required: true
        }
    }]

}, {
    timestamps: true
});

recetaSchema.index(
    { platoId: 1, seccion: 1 },
    { unique: true }
);

module.exports = mongoose.model('Receta', recetaSchema);
