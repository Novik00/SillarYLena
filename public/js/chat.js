const btnAbrirChat = document.getElementById('btnAbrirChat');
const btnCerrarChat = document.getElementById('btnCerrarChat');
const ventanaChat = document.getElementById('ventanaChat');
const formularioChat = document.getElementById('formularioChat');
const entradaChat = document.getElementById('entradaChat');
const mensajesChat = document.getElementById('mensajesChat');
const btnEnviarChat = document.getElementById('btnEnviarChat');

let historialChat = [];

btnAbrirChat.addEventListener('click', () => {
    ventanaChat.style.display = 'flex';
    btnAbrirChat.style.display = 'none';
    entradaChat.focus();
});

btnCerrarChat.addEventListener('click', () => {
    ventanaChat.style.display = 'none';
    btnAbrirChat.style.display = 'block';
});

function agregarMensaje(texto, tipo) {
    const mensaje = document.createElement('div');
    mensaje.className = `mensaje-chat mensaje-${tipo}`;
    mensaje.textContent = texto;
    mensajesChat.appendChild(mensaje);
    mensajesChat.scrollTop = mensajesChat.scrollHeight;
    return mensaje;
}

formularioChat.addEventListener('submit', async (e) => {
    e.preventDefault();

    const mensaje = entradaChat.value.trim();

    if (!mensaje) return;

    agregarMensaje(mensaje, 'usuario');

    entradaChat.value = '';
    entradaChat.disabled = true;
    btnEnviarChat.disabled = true;

    const cargando = agregarMensaje(
        'Estoy preparando tu respuesta...',
        'bot'
    );

    try {
        const respuesta = await fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                mensaje,
                historial: historialChat
            })
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(
                datos.mensaje || 'No se pudo obtener una respuesta.'
            );
        }

        cargando.textContent = datos.respuesta;
        if (
            Array.isArray(datos.acciones) &&
            datos.acciones.length > 0
        ) {
            agregarPlatosDesdeChat(datos.acciones);
        }

        historialChat.push({
            role: 'user',
            text: mensaje
        });

        historialChat.push({
            role: 'model',
            text: datos.respuesta
        });

    } catch (error) {
        console.error('Error en el chat:', error);
        cargando.textContent =
            'Lo siento, no pude responder en este momento. Inténtalo nuevamente.';

    } finally {
        entradaChat.disabled = false;
        btnEnviarChat.disabled = false;
        entradaChat.focus();
        mensajesChat.scrollTop = mensajesChat.scrollHeight;
    }
});
