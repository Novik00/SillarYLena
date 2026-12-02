
const express = require('express');
const router = express.Router();

const mongoose = require('mongoose');
const PDFDocument = require('pdfkit');

const Documento = require('../models/Documento');
const Cuenta = require('../models/Cuenta');
const Pago = require('../models/Pago');
const Pedido = require('../models/Pedido');

// GENERAR BOLETA O FACTURA
router.post('/', async (req, res) => {
    try {
        const { cuentaId, tipo, cliente } = req.body;

        if (!cuentaId || !tipo || !cliente) {
            return res.status(400).json({
                mensaje: 'Debes completar los datos del documento.'
            });
        }

        if (!mongoose.Types.ObjectId.isValid(cuentaId)) {
            return res.status(400).json({
                mensaje: 'ID de cuenta no válido.'
            });
        }

        if (!['boleta', 'factura'].includes(tipo)) {
            return res.status(400).json({
                mensaje: 'Tipo de documento no válido.'
            });
        }

        const cuenta = await Cuenta.findById(cuentaId).populate('mesa');

        if (!cuenta || cuenta.estado !== 'cerrada') {
            return res.status(400).json({
                mensaje: 'La cuenta todavía no está completamente pagada.'
            });
        }

        if (Number(cuenta.saldoPendiente) > 0) {
            return res.status(400).json({
                mensaje: 'La cuenta tiene un saldo pendiente.'
            });
        }

        const pagosPendientes = await Pago.countDocuments({
            cuenta: cuentaId,
            estado: 'pendiente'
        });

        if (pagosPendientes > 0) {
            return res.status(400).json({
                mensaje: 'Todavía existen pagos pendientes de confirmación.'
            });
        }

        const pagosConfirmados = await Pago.find({
            cuenta: cuentaId,
            estado: 'confirmado'
        });

        const totalConfirmado = pagosConfirmados.reduce(
            (total, pago) => total + pago.monto,
            0
        );

        if (Math.abs(totalConfirmado - cuenta.total) > 0.01) {
            return res.status(400).json({
                mensaje: 'Los pagos confirmados no coinciden con el total de la cuenta.'
            });
        }

        const documentoExistente = await Documento.findOne({
            cuenta: cuentaId
        });

        if (documentoExistente) {
            return res.status(409).json({
                mensaje: 'Esta cuenta ya tiene un documento emitido.',
                documento: documentoExistente
            });
        }

        let datosCliente = {};

        if (tipo === 'boleta') {
            if (!cliente.nombre || !cliente.nombre.trim()) {
                return res.status(400).json({
                    mensaje: 'Debes ingresar el nombre del cliente.'
                });
            }

            if (cliente.dni && !/^\d{8}$/.test(cliente.dni)) {
                return res.status(400).json({
                    mensaje: 'El DNI debe tener 8 dígitos.'
                });
            }

            datosCliente = {
                nombre: cliente.nombre.trim(),
                dni: cliente.dni || ''
            };
        }

        if (tipo === 'factura') {
            if (
                !/^\d{11}$/.test(cliente.ruc || '') ||
                !cliente.razonSocial ||
                !cliente.razonSocial.trim() ||
                !cliente.direccion ||
                !cliente.direccion.trim()
            ) {
                return res.status(400).json({
                    mensaje: 'Para la factura debes ingresar RUC, razón social y dirección.'
                });
            }

            datosCliente = {
                nombre: cliente.razonSocial.trim(),
                ruc: cliente.ruc,
                razonSocial: cliente.razonSocial.trim(),
                direccion: cliente.direccion.trim()
            };
        }

        // Numeración independiente por tipo de documento
        const cantidadDocumentos = await Documento.countDocuments({
            tipo
        });

        const prefijo = tipo === 'boleta' ? 'B001' : 'F001';

        const numero = `${prefijo}-${String(cantidadDocumentos + 1).padStart(8, '0')}`;

        const documento = new Documento({
            cuenta: cuentaId,
            tipo,
            numero,
            cliente: datosCliente,
            total: cuenta.total
        });

        await documento.save();

        res.status(201).json({
            mensaje: 'Documento interno generado correctamente.',
            documento
        });

    } catch (error) {
        console.error('Error al generar documento:', error);

        if (error.code === 11000) {
            return res.status(409).json({
                mensaje: 'Ya existe un documento con esos datos. Actualiza la página y consulta el documento.'
            });
        }

        res.status(500).json({
            mensaje: 'Error al generar el documento.',
            error: error.message
        });
    }
});


// CONSULTAR DOCUMENTO DE UNA CUENTA
router.get('/cuenta/:cuentaId', async (req, res) => {
    try {
        const documento = await Documento.findOne({
            cuenta: req.params.cuentaId
        });

        if (!documento) {
            return res.status(404).json({
                mensaje: 'Esta cuenta todavía no tiene un documento.'
            });
        }

        res.json({
            documento
        });

    } catch (error) {
        res.status(500).json({
            mensaje: 'Error al consultar el documento.'
        });
    }
});


// DESCARGAR DOCUMENTO PDF
router.get('/:id/pdf', async (req, res) => {
    try {
        const documento = await Documento.findById(req.params.id)
            .populate({
                path: 'cuenta',
                populate: {
                    path: 'mesa'
                }
            });

        if (!documento) {
            return res.status(404).json({
                mensaje: 'Documento no encontrado.'
            });
        }

        const cuenta = documento.cuenta;

        if (!cuenta) {
            return res.status(404).json({
                mensaje: 'No se encontró la cuenta relacionada con el documento.'
            });
        }

        const pedidos = await Pedido.find({
            cuenta: cuenta._id
        });

        const pdf = new PDFDocument({
            size: 'A4',
            margin: 50
        });

        res.setHeader('Content-Type', 'application/pdf');

        res.setHeader(
            'Content-Disposition',
            `attachment; filename=${documento.numero}.pdf`
        );

        pdf.pipe(res);

        pdf.fontSize(22)
            .text('SILLAR & LEÑA', { align: 'center' });

        pdf.moveDown(0.5);

        pdf.fontSize(11)
            .text('Restaurante - Arequipa', { align: 'center' });

        pdf.moveDown(1);

        pdf.fontSize(17)
            .text(documento.tipo.toUpperCase(), { align: 'center' });

        pdf.fontSize(12)
            .text(`Documento: ${documento.numero}`, { align: 'center' });

        pdf.moveDown(1);

        pdf.fontSize(10)
            .text('DOCUMENTO INTERNO - NO VÁLIDO COMO COMPROBANTE DE PAGO', {
                align: 'center'
            });

        pdf.moveDown(2);

        pdf.fontSize(12).text('DATOS DEL CLIENTE');

        pdf.fontSize(10)
            .text(`Nombre / Razón social: ${documento.cliente.nombre}`);

        if (documento.tipo === 'boleta') {
            pdf.text(`DNI: ${documento.cliente.dni || 'No registrado'}`);
        } else {
            pdf.text(`RUC: ${documento.cliente.ruc}`);
            pdf.text(`Dirección: ${documento.cliente.direccion}`);
        }

        pdf.moveDown(1);

        pdf.fontSize(12).text('DATOS DE LA CUENTA');

        pdf.fontSize(10)
            .text(`Mesa: ${cuenta.mesa ? cuenta.mesa.codigo : 'No disponible'}`)
            .text(`Fecha de emisión: ${documento.fechaEmision.toLocaleString('es-PE', {
                timeZone: 'America/Lima'
            })}`);

        pdf.moveDown(1);

        pdf.fontSize(12).text('RESUMEN DE PEDIDOS');

        if (pedidos.length === 0) {
            pdf.fontSize(10).text('Detalle de pedidos no disponible.');
        } else {
            pedidos.forEach(pedido => {
                pedido.platos.forEach(plato => {
                    pdf.fontSize(10).text(
                        `${plato.cantidad} x ${plato.nombre} - S/ ${Number(plato.subtotal).toFixed(2)}`
                    );
                });
            });
        }

        pdf.moveDown(1);

        pdf.fontSize(12)
            .text(`TOTAL: S/ ${Number(documento.total).toFixed(2)}`, {
                align: 'right'
            });

        pdf.moveDown(1);

        pdf.fontSize(9)
            .text('Gracias por visitar Sillar & Leña.', {
                align: 'center'
            });

        pdf.end();

    } catch (error) {
        console.error('Error al generar PDF:', error);

        if (!res.headersSent) {
            res.status(500).json({
                mensaje: 'Error al descargar el documento.'
            });
        }
    }
});

module.exports = router;
