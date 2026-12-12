const API = '/api/inventario';
const tablaInventario = document.getElementById('tablaInventario');
const tablaMovimientos = document.getElementById('tablaMovimientos');
const mensaje = document.getElementById('mensaje');

let ingredientes = [];

function mostrarMensaje(texto, error = false) {
    mensaje.textContent = texto;
    mensaje.style.color = error ? '#c0392b' : '#218838';
}

function mostrarFormulario(id) {
    document.querySelectorAll('.formulario').forEach(formulario => {
        formulario.classList.remove('activo');
    });

    document.getElementById(id).classList.add('activo');
    mensaje.textContent = '';
}

async function peticion(url, opciones = {}) {
    const respuesta = await fetch(url, {
        ...opciones,
        headers: {
            'Content-Type': 'application/json',
            ...(opciones.headers || {}),
            'Authorization': `Bearer ${sessionStorage.getItem('tokenAdmin') || ''}`
        }
    });

    const datos = await respuesta.json();

    if (!respuesta.ok) {
        throw new Error(datos.mensaje || 'Ocurrió un error');
    }

    return datos;
}

async function cargarInventario() {
    try {
        const datos = await peticion(API);

        ingredientes = datos.ingredientes || [];

        tablaInventario.innerHTML = '';

        if (ingredientes.length === 0) {
            tablaInventario.innerHTML = `
                <tr>
                    <td colspan="5">Todavía no hay ingredientes registrados.</td>
                </tr>
            `;
        }

        ingredientes.forEach(ingrediente => {
            const stockBajo = ingrediente.stock <= ingrediente.stockMinimo;

            const fila = document.createElement('tr');

            const valores = [
                ingrediente.nombre,
                `${ingrediente.stock} ${ingrediente.unidad}`,
                `${ingrediente.stockMinimo} ${ingrediente.unidad}`,
                `S/ ${Number(ingrediente.costoUnitario || 0).toFixed(2)}`,
                stockBajo ? 'Stock bajo' : 'Disponible'
            ];

            valores.forEach((valor, indice) => {
                const celda = document.createElement('td');
                celda.textContent = valor;

                if (indice === 4) {
                    celda.className = stockBajo
                        ? 'stock-bajo'
                        : 'stock-normal';
                }

                fila.appendChild(celda);
            });

            tablaInventario.appendChild(fila);
        });

        cargarOpcionesIngredientes();

    } catch (error) {
        mostrarMensaje(error.message, true);
        tablaInventario.innerHTML = `
            <tr>
                <td colspan="5">No se pudo cargar el inventario.</td>
            </tr>
        `;
    }
}

function cargarOpcionesIngredientes() {
    const selectores = [
        document.getElementById('ingredienteEntrada'),
        document.getElementById('ingredienteSalida')
    ];

    selectores.forEach(selector => {
        selector.innerHTML = '<option value="">Selecciona un ingrediente</option>';

        ingredientes
            .filter(ingrediente => ingrediente.activo)
            .forEach(ingrediente => {
                const opcion = document.createElement('option');
                opcion.value = ingrediente._id;
                opcion.textContent = `${ingrediente.nombre} (${ingrediente.stock} ${ingrediente.unidad})`;
                selector.appendChild(opcion);
            });
    });
}

document.getElementById('formNuevoIngrediente')
    .addEventListener('submit', async event => {
        event.preventDefault();

        const formulario = event.target;
        const datos = Object.fromEntries(new FormData(formulario));

        datos.stock = Number(datos.stock);
        datos.stockMinimo = Number(datos.stockMinimo);
        datos.costoUnitario = Number(datos.costoUnitario);

        try {
            const resultado = await peticion(API, {
                method: 'POST',
                body: JSON.stringify(datos)
            });

            mostrarMensaje(resultado.mensaje);
            formulario.reset();

            mostrarFormulario('formIngrediente');
            await cargarInventario();

        } catch (error) {
            mostrarMensaje(error.message, true);
        }
    });

document.getElementById('formNuevaEntrada')
    .addEventListener('submit', async event => {
        event.preventDefault();

        const formulario = event.target;
        const datos = Object.fromEntries(new FormData(formulario));

        datos.cantidad = Number(datos.cantidad);

        try {
            const resultado = await peticion(
                `${API}/${datos.ingredienteId}/entrada`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        cantidad: datos.cantidad,
                        motivo: datos.motivo
                    })
                }
            );

            mostrarMensaje(resultado.mensaje);
            formulario.reset();

            await cargarInventario();

        } catch (error) {
            mostrarMensaje(error.message, true);
        }
    });

document.getElementById('formNuevaSalida')
    .addEventListener('submit', async event => {
        event.preventDefault();

        const formulario = event.target;
        const datos = Object.fromEntries(new FormData(formulario));

        datos.cantidad = Number(datos.cantidad);

        try {
            const resultado = await peticion(
                `${API}/${datos.ingredienteId}/salida`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        cantidad: datos.cantidad,
                        motivo: datos.motivo
                    })
                }
            );

            mostrarMensaje(resultado.mensaje);
            formulario.reset();

            await cargarInventario();

        } catch (error) {
            mostrarMensaje(error.message, true);
        }
    });

async function cargarMovimientos() {
    try {
        const datos = await peticion(`${API}/movimientos/historial`);

        const movimientos = datos.movimientos || [];

        document.getElementById('seccionMovimientos').style.display = 'block';

        tablaMovimientos.innerHTML = '';

        if (movimientos.length === 0) {
            tablaMovimientos.innerHTML = `
                <tr>
                    <td colspan="7">No hay movimientos registrados.</td>
                </tr>
            `;
            return;
        }

        movimientos.forEach(movimiento => {
            const fila = document.createElement('tr');

            const valores = [
                new Date(movimiento.createdAt).toLocaleString('es-PE'),
                movimiento.ingrediente?.nombre || 'Ingrediente eliminado',
                movimiento.tipo,
                movimiento.cantidad,
                movimiento.stockAnterior,
                movimiento.stockNuevo,
                movimiento.motivo
            ];

            valores.forEach(valor => {
                const celda = document.createElement('td');
                celda.textContent = valor;
                fila.appendChild(celda);
            });

            tablaMovimientos.appendChild(fila);
        });

    } catch (error) {
        mostrarMensaje(error.message, true);
    }
}

cargarInventario();
