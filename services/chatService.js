const { GoogleGenAI } = require('@google/genai');
const Plato = require('../models/Plato');
const MenuDelDia = require('../models/MenuDelDia');

const responderChat = async (mensaje, historial = []) => {
    if (!process.env.GEMINI_API_KEY) {
        throw new Error('La API de Gemini no está configurada');
    }

    const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY
    });

    const carta = await Plato.find({
        disponible: true
    }).select('nombre descripcion categoria precio');

    const partes = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Lima',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(new Date());

    const anio = partes.find(p => p.type === 'year').value;
    const mes = partes.find(p => p.type === 'month').value;
    const dia = partes.find(p => p.type === 'day').value;
    const fechaTexto = `${anio}-${mes}-${dia}`;
    const inicio = new Date(`${fechaTexto}T00:00:00.000Z`);
    const fin = new Date(inicio);
    fin.setUTCDate(fin.getUTCDate() + 1);

    const menu = await MenuDelDia.findOne({
        fecha: {
            $gte: inicio,
            $lt: fin
        }
    });

    const menuDisponible = menu
        ? menu.platos.filter(plato => plato.disponible)
        : [];

    const productos = [
        ...carta.map(plato => ({
            id: String(plato._id),
            nombre: plato.nombre,
            precio: Number(plato.precio),
            seccion: 'carta'
        })),

        ...menuDisponible.map(plato => ({
            id: String(plato._id),
            nombre: plato.nombre,
            precio: Number(plato.precio),
            seccion: 'menu'
        }))
    ];

    const instrucciones = `
Eres el asistente virtual de Sillar & Leña, restaurante de Arequipa.

Ayudas a los clientes a conocer el menú, recomendar platos
y modificar los productos de su carrito.

PRODUCTOS DISPONIBLES:
${JSON.stringify(productos, null, 2)}

REGLAS:
- Responde siempre en español.
- Sé amable, natural y breve.
- Recomienda únicamente productos disponibles.
- Nunca inventes platos, precios ni identificadores.
- Utiliza únicamente los ID de los productos disponibles.
- Si el cliente pregunta por recomendaciones, no agregues nada.
- Si el nombre del plato es ambiguo, pregunta antes de modificar el carrito.
- Respeta las cantidades solicitadas.
- Nunca registres pedidos ni pagos.
- Nunca confirmes un pedido automáticamente.

OPERACIONES DEL CARRITO:

1. agregar:
Utiliza cuando el cliente quiera añadir productos.
Ejemplos:
"Agrega 2 rocotos rellenos".
"Quiero 2 lomo saltado".
"También quiero un ají de gallina".

2. establecer:
Utiliza cuando el cliente quiera cambiar la cantidad total
que desea tener de un plato.
Ejemplos:
"Quiero 3 lomo saltado en total".
"Mejor quiero 3 rocotos".
"Deja solamente 2 ají de gallina".

3. quitar:
Utiliza cuando el cliente quiera disminuir una cantidad.
Ejemplos:
"Quita un lomo saltado".
"Resta 2 rocotos".

4. eliminar:
Utiliza cuando el cliente quiera eliminar completamente
un plato del carrito.
Ejemplos:
"Elimina el lomo saltado".
"Ya no quiero rocoto relleno".
"Quita todos los rocotos".

IMPORTANTE:
- No confundas una recomendación con una solicitud de modificación.
- Si el cliente dice que quiere cambiar una cantidad,
  utiliza establecer.
- Si solicita quitar una cantidad específica, utiliza quitar.
- Si solicita eliminar un plato completo, utiliza eliminar.
- Si no está claro qué modificación desea, pregunta primero.
- Si no hay ninguna modificación, devuelve acciones vacías.

FORMATO OBLIGATORIO:
Devuelve únicamente un JSON válido:

{
  "respuesta": "Mensaje para el cliente",
  "acciones": [
    {
      "tipo": "agregar",
      "id": "ID_REAL_DEL_PRODUCTO",
      "cantidad": 2
    }
  ]
}

Los valores permitidos para tipo son:
"agregar", "establecer", "quitar", "eliminar".

Para eliminar no es necesario indicar cantidad.

No incluyas bloques Markdown ni explicaciones fuera del JSON.
`;

    const conversacion = [
        {
            role: 'user',
            parts: [{ text: instrucciones }]
        },
        ...historial.map(item => ({
            role: item.role,
            parts: [{ text: item.text }]
        })),
        {
            role: 'user',
            parts: [{ text: mensaje }]
        }
    ];

    const resultado = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: conversacion,
        config: {
            maxOutputTokens: 500,
            responseMimeType: 'application/json'
        }
    });

    let respuestaIA;

    try {
        respuestaIA = JSON.parse(resultado.text);
    } catch (error) {
        console.error('Respuesta JSON inválida de Gemini:', resultado.text);

        return {
            respuesta: 'No pude interpretar tu solicitud. ¿Podrías escribirla nuevamente?',
            acciones: []
        };
    }

    const acciones = Array.isArray(respuestaIA.acciones)
        ? respuestaIA.acciones
        : [];

    const accionesValidas = acciones
        .filter(accion => {
            const productoExiste = productos.some(
                producto => producto.id === String(accion.id)
            );

            const tipoValido = [
                'agregar',
                'establecer',
                'quitar',
                'eliminar'
            ].includes(accion.tipo);

            if (!productoExiste || !tipoValido) {
                return false;
            }

            if (accion.tipo === 'eliminar') {
                return true;
            }

            return (
                Number.isInteger(accion.cantidad) &&
                accion.cantidad > 0 &&
                accion.cantidad <= 20
            );
        })
        .map(accion => ({
            tipo: accion.tipo,
            id: String(accion.id),
            ...(accion.tipo !== 'eliminar'
                ? { cantidad: accion.cantidad }
                : {})
        }));

    return {
        respuesta: typeof respuestaIA.respuesta === 'string'
            ? respuestaIA.respuesta
            : '¿En qué puedo ayudarte?',
        acciones: accionesValidas
    };
};

module.exports = responderChat;
