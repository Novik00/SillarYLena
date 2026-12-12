
const express = require('express');
const router = express.Router();

const mongoose = require('mongoose');
const PDFDocument = require('pdfkit');

const Documento = require('../models/Documento');
const Cuenta = require('../models/Cuenta');
const Pago = require('../models/Pago');
const Pedido = require('../models/Pedido');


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

router.get('/:id/pdf', async (req, res) => {
    try {
        const documento = await Documento.findById(req.params.id)
            .populate({
                path: 'cuenta',
                populate: { path: 'mesa' }
            });

        if (!documento) {
            return res.status(404).json({
                mensaje: 'Documento no encontrado.'
            });
        }

        const cuenta = documento.cuenta;

        if (!cuenta) {
            return res.status(404).json({
                mensaje: 'No se encontró la cuenta.'
            });
        }

        const pedidos = await Pedido.find({
            cuenta: cuenta._id
        });

        const detallePlatos = [];

        pedidos.forEach(pedido => {
            pedido.platos.forEach(plato => {
                detallePlatos.push(plato);
            });
        });

        const altura = Math.max(650, 570 + detallePlatos.length * 38);

        const pdf = new PDFDocument({
            size: [226.77, altura],
            margins: {
                top: 22,
                bottom: 22,
                left: 18,
                right: 18
            }
        });

        res.setHeader('Content-Type', 'application/pdf');

        res.setHeader(
            'Content-Disposition',
            `attachment; filename=${documento.numero}.pdf`
        );

        pdf.pipe(res);

        const centro = { align: 'center' };
        const ancho = pdf.page.width - 36;

        function linea() {
            const y = pdf.y;
            pdf.moveTo(18, y)
                .lineTo(pdf.page.width - 18, y)
                .lineWidth(0.7)
                .dash(2, { space: 2 })
                .strokeColor('#777777')
                .stroke()
                .undash();

            pdf.moveDown(0.8);
        }

        function textoCentrado(texto, tamano = 9) {
            pdf.fontSize(tamano)
                .text(texto, 18, pdf.y, {
                    width: ancho,
                    align: 'center'
                });
        }

        pdf.fillColor('#292521')
            .font('Helvetica-Bold')
            .fontSize(19)
            .text('SILLAR & LEÑA', centro);

        pdf.moveDown(0.3);

        pdf.font('Helvetica')
            .fontSize(9)
            .text('RESTAURANTE AREQUIPEÑO', centro);

        pdf.fontSize(8)
            .text('Arequipa - Perú', centro);

        pdf.moveDown(0.7);

        linea();

        pdf.font('Helvetica-Bold')
            .fontSize(15)
            .text(
                documento.tipo === 'boleta'
                    ? 'BOLETA INTERNA'
                    : 'FACTURA INTERNA',
                centro
            );

        pdf.moveDown(0.3);

        pdf.fontSize(10)
            .text(documento.numero, centro);

        pdf.moveDown(0.7);

        linea();

        pdf.font('Helvetica-Bold')
            .fontSize(9)
            .text('DATOS DEL CLIENTE');

        pdf.moveDown(0.4);

        pdf.font('Helvetica')
            .fontSize(8)
            .text(`Cliente: ${documento.cliente.nombre}`);

        if (documento.tipo === 'boleta') {
            pdf.text(`DNI: ${documento.cliente.dni || 'No registrado'}`);
        } else {
            pdf.text(`RUC: ${documento.cliente.ruc}`);
            pdf.text(`Razon social: ${documento.cliente.razonSocial}`);
            pdf.text(`Direccion: ${documento.cliente.direccion}`);
        }

        pdf.moveDown(0.5);

        linea();

        pdf.font('Helvetica-Bold')
            .fontSize(9)
            .text('DATOS DEL CONSUMO');

        pdf.moveDown(0.4);

        pdf.font('Helvetica')
            .fontSize(8)
            .text(`Mesa: ${cuenta.mesa?.codigo || 'No disponible'}`);

        pdf.text(
            `Fecha: ${new Date(documento.fechaEmision).toLocaleString('es-PE', {
                timeZone: 'America/Lima'
            })}`
        );

        pdf.moveDown(0.5);

        linea();

        pdf.font('Helvetica-Bold')
            .fontSize(9)
            .text('DETALLE DE CONSUMO');

        pdf.moveDown(0.6);

        pdf.font('Helvetica-Bold')
            .fontSize(8);

        pdf.text('CANT.  DESCRIPCION', 18, pdf.y, {
            width: 115
        });

        pdf.text('IMPORTE', 135, pdf.y - 9, {
            width: 73,
            align: 'right'
        });

        pdf.moveDown(0.5);

        linea();

        pdf.font('Helvetica')
            .fontSize(8)
            .fillColor('#292521');

        if (detallePlatos.length === 0) {
            pdf.text('Detalle no disponible.');
        } else {
            detallePlatos.forEach(plato => {
                const cantidad = Number(plato.cantidad);
                const subtotal = Number(plato.subtotal);

                const nombre = plato.nombre || 'Plato';

                const inicioY = pdf.y;

                pdf.text(`${cantidad} x ${nombre}`, 18, inicioY, {
                    width: 125,
                    lineBreak: true
                });

                pdf.text(
                    `S/ ${subtotal.toFixed(2)}`,
                    135,
                    inicioY,
                    {
                        width: 73,
                        align: 'right'
                    }
                );

                pdf.moveDown(0.5);
            });
        }

        linea();

        // TOTAL
        pdf.font('Helvetica-Bold')
            .fontSize(12)
            .text(
                `TOTAL: S/ ${Number(documento.total).toFixed(2)}`,
                18,
                pdf.y,
                {
                    width: ancho,
                    align: 'right'
                }
            );

        pdf.moveDown(1);

        linea();

        // AVISO LEGAL
        pdf.font('Helvetica-Bold')
            .fontSize(8)
            .text(
                'DOCUMENTO INTERNO',
                centro
            );

        pdf.moveDown(0.3);

        pdf.font('Helvetica')
            .fontSize(7)

        pdf.moveDown(1);

        pdf.font('Helvetica-Bold')
            .fontSize(10)
            .text('¡GRACIAS POR SU PREFERENCIA!', centro);

        pdf.moveDown(0.4);

        pdf.font('Helvetica')
            .fontSize(8)
            .text('Esperamos verte pronto.', centro);

        pdf.moveDown(1);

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
