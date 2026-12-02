
const token = sessionStorage.getItem('tokenCajero');
const cajeroGuardado = sessionStorage.getItem('cajero');

if (!token || !cajeroGuardado) {
    window.location.href = '/acceso/caja';
}

const cajero = JSON.parse(cajeroGuardado);

document.getElementById('nombreCajero').textContent =
    `${cajero.nombre} ${cajero.apellido}`;

const contenedorCuentas = document.getElementById('contenedorCuentas');
const contenedorPendientes = document.getElementById('contenedorPendientes');
const tablaHistorial = document.getElementById('tablaHistorial');
const tablaDocumentos = document.getElementById('tablaDocumentos');

let cuentasActuales = [];
let pagosActuales = [];

function formatoMoneda(monto) {
    return `S/ ${Number(monto || 0).toFixed(2)}`;
}

async function cargarDatos() {
    try {
        const [respuestaCuentas, respuestaPagos] = await Promise.all([
            fetch('/api/caja/cuentas-abiertas', {
                headers: { Authorization: `Bearer ${token}` }
            }),
            fetch('/api/caja/historial-pagos', {
                headers: { Authorization: `Bearer ${token}` }
            })
        ]);

        const datosCuentas = await respuestaCuentas.json();
        const datosPagos = await respuestaPagos.json();

        if (!respuestaCuentas.ok) {
            throw new Error(datosCuentas.mensaje);
        }

        if (!respuestaPagos.ok) {
            throw new Error(datosPagos.mensaje);
        }

        cuentasActuales = datosCuentas.cuentas || [];
        pagosActuales = datosPagos.pagos || [];

        actualizarResumen();
        mostrarCuentas();
        mostrarPagosPendientes();
        mostrarHistorial();

    } catch (error) {
        alert(error.message || 'No se pudieron cargar los datos');
        console.error(error);
    }
}

function actualizarResumen() {
    const pendientes = pagosActuales.filter(
        pago => pago.estado === 'pendiente'
    );

    const saldoTotal = cuentasActuales.reduce(
        (total, cuenta) => total + Number(cuenta.saldoPendiente || 0),
        0
    );

    document.getElementById('totalCuentas').textContent =
        cuentasActuales.length;

    document.getElementById('totalPendientes').textContent =
        pendientes.length;

    document.getElementById('totalSaldo').textContent =
        formatoMoneda(saldoTotal);
}

function mostrarCuentas() {
    contenedorCuentas.innerHTML = '';

    if (cuentasActuales.length === 0) {
        contenedorCuentas.innerHTML = '<p>No hay cuentas abiertas.</p>';
        return;
    }

    cuentasActuales.forEach(cuenta => {
        const tarjeta = document.createElement('article');
        tarjeta.className = 'cuenta';

        const titulo = document.createElement('h3');
        titulo.textContent = `Mesa ${cuenta.mesa?.codigo || 'Sin mesa'}`;

        const total = document.createElement('p');
        total.textContent = `Total: ${formatoMoneda(cuenta.total)}`;

        const pagado = document.createElement('p');
        pagado.textContent = `Total pagado: ${formatoMoneda(cuenta.totalPagado)}`;

        const saldo = document.createElement('p');
        saldo.className = 'saldo';
        saldo.textContent = `Saldo pendiente: ${formatoMoneda(cuenta.saldoPendiente)}`;

        tarjeta.append(titulo, total, pagado, saldo);

        const formulario = document.createElement('form');
        formulario.className = 'formulario-efectivo';

        const etiqueta = document.createElement('label');
        etiqueta.textContent = 'Registrar pago en efectivo';

        const monto = document.createElement('input');
        monto.type = 'number';
        monto.min = '0.01';
        monto.step = '0.01';
        monto.max = cuenta.saldoPendiente;
        monto.placeholder = 'Ingrese el monto';
        monto.required = true;

        const boton = document.createElement('button');
        boton.type = 'submit';
        boton.className = 'boton-efectivo';
        boton.textContent = 'Registrar y confirmar efectivo';

        formulario.append(etiqueta, monto, boton);

        formulario.addEventListener('submit', async (e) => {
            e.preventDefault();

            const cantidad = Number(monto.value);

            if (cantidad > Number(cuenta.saldoPendiente)) {
                alert('El monto supera el saldo pendiente.');
                return;
            }

            boton.disabled = true;
            await registrarEfectivo(cuenta._id, cantidad);
            boton.disabled = false;
        });

        tarjeta.appendChild(formulario);
        contenedorCuentas.appendChild(tarjeta);
    });
}

function mostrarPagosPendientes() {
    contenedorPendientes.innerHTML = '';

    const pendientes = pagosActuales.filter(
        pago => pago.estado === 'pendiente'
    );

    if (pendientes.length === 0) {
        contenedorPendientes.innerHTML =
            '<p>No hay pagos pendientes de verificación.</p>';
        return;
    }

    pendientes.forEach(pago => {
        const tarjeta = document.createElement('article');
        tarjeta.className = 'pago';

        const mesa = pago.cuenta?.mesa?.codigo || 'Sin mesa';

        const titulo = document.createElement('h3');
        titulo.textContent = `Pago - Mesa ${mesa}`;

        const monto = document.createElement('p');
        monto.textContent = `Monto: ${formatoMoneda(pago.monto)}`;

        const metodo = document.createElement('p');
        metodo.textContent = `Método: ${pago.metodo.toUpperCase()}`;

        const referencia = document.createElement('p');
        referencia.textContent =
            `Referencia: ${pago.referencia || 'No registrada'}`;

        const fecha = document.createElement('p');
        fecha.textContent =
            `Fecha: ${new Date(pago.createdAt).toLocaleString('es-PE')}`;

        const acciones = document.createElement('div');
        acciones.className = 'acciones';

        const confirmar = document.createElement('button');
        confirmar.className = 'boton-confirmar';
        confirmar.textContent = 'Confirmar';

        const rechazar = document.createElement('button');
        rechazar.className = 'boton-rechazar';
        rechazar.textContent = 'Rechazar';

        confirmar.addEventListener('click', async () => {
            confirmar.disabled = true;
            rechazar.disabled = true;
            await cambiarEstadoPago(pago._id, 'confirmado');
        });

        rechazar.addEventListener('click', async () => {
            confirmar.disabled = true;
            rechazar.disabled = true;
            await cambiarEstadoPago(pago._id, 'rechazado');
        });

        acciones.append(confirmar, rechazar);
        tarjeta.append(titulo, monto, metodo, referencia, fecha, acciones);

        contenedorPendientes.appendChild(tarjeta);
    });
}

function mostrarHistorial() {
    tablaHistorial.innerHTML = '';

    if (pagosActuales.length === 0) {
        tablaHistorial.innerHTML =
            '<tr><td colspan="6">Todavía no hay pagos registrados.</td></tr>';
        return;
    }

    pagosActuales.forEach(pago => {
        const fila = document.createElement('tr');

        const mesa = pago.cuenta?.mesa?.codigo || 'Sin mesa';

        const valores = [
            mesa,
            formatoMoneda(pago.monto),
            pago.metodo,
            pago.referencia || '-',
            pago.estado,
            new Date(pago.createdAt).toLocaleString('es-PE')
        ];

        valores.forEach((valor, indice) => {
            const celda = document.createElement('td');
            celda.textContent = valor;

            if (indice === 4) {
                const estado = document.createElement('span');
                estado.className = `estado ${pago.estado}`;
                estado.textContent = pago.estado;
                celda.innerHTML = '';
                celda.appendChild(estado);
            }

            fila.appendChild(celda);
        });

        tablaHistorial.appendChild(fila);
    });
}

async function cambiarEstadoPago(pagoId, estado) {
    const accion = estado === 'confirmado' ? 'confirmar' : 'rechazar';

    if (!confirm(`¿Estás seguro de ${accion} este pago?`)) {
        await cargarDatos();
        return;
    }

    try {
        const respuesta = await fetch(`/api/pagos/${pagoId}/estado`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ estado })
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(resultado.mensaje);
        }

        alert(resultado.mensaje);
        await cargarDatos();

    } catch (error) {
        alert(error.message);
        await cargarDatos();
    }
}

async function registrarEfectivo(cuentaId, monto) {
    if (!Number.isFinite(monto) || monto <= 0) {
        alert('Ingresa un monto válido.');
        return;
    }

    try {
        const respuesta = await fetch('/api/pagos', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                cuentaId,
                monto,
                metodo: 'efectivo'
            })
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(resultado.mensaje);
        }

        await confirmarEfectivo(resultado.pago._id);

    } catch (error) {
        alert(error.message);
        await cargarDatos();
    }
}

async function confirmarEfectivo(pagoId) {
    try {
        const respuesta = await fetch(`/api/pagos/${pagoId}/estado`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ estado: 'confirmado' })
        });

        const resultado = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(resultado.mensaje);
        }

        alert('Pago en efectivo registrado y confirmado correctamente.');
        await cargarDatos();

    } catch (error) {
        alert(error.message);
        await cargarDatos();
    }
}

document.getElementById('actualizarDatos')
    .addEventListener('click', cargarDatos);

document.getElementById('cerrarSesion').addEventListener('click', () => {
    sessionStorage.removeItem('tokenCajero');
    sessionStorage.removeItem('cajero');
    window.location.href = '/acceso/caja';
});

async function cargarDocumentos() {
    try {
        const respuesta = await fetch('/api/caja/documentos', {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(datos.mensaje || 'Error al cargar documentos.');
        }

        const documentos = datos.documentos || [];

        tablaDocumentos.innerHTML = '';

        if (documentos.length === 0) {
            tablaDocumentos.innerHTML = `
                    <tr>
                        <td colspan="8">Todavía no hay boletas ni facturas.</td>
                    </tr>
                `;
            return;
        }

        documentos.forEach(documento => {
            const fila = document.createElement('tr');

            const cliente = documento.cliente || {};

            const valores = [
                documento.numero,
                documento.tipo.toUpperCase(),
                cliente.nombre || '-',
                cliente.dni || cliente.ruc || '-',
                documento.cuenta?.mesa?.codigo || 'Sin mesa',
                formatoMoneda(documento.total),
                new Date(documento.fechaEmision).toLocaleString('es-PE')
            ];

            valores.forEach(valor => {
                const celda = document.createElement('td');
                celda.textContent = valor;
                fila.appendChild(celda);
            });

            const celdaPDF = document.createElement('td');
            const enlacePDF = document.createElement('a');

            enlacePDF.href = `/api/documentos/${documento._id}/pdf`;
            enlacePDF.textContent = 'Descargar PDF';
            enlacePDF.target = '_blank';

            celdaPDF.appendChild(enlacePDF);
            fila.appendChild(celdaPDF);

            tablaDocumentos.appendChild(fila);
        });

    } catch (error) {
        console.error('Error al cargar documentos:', error);

        tablaDocumentos.innerHTML = `
                <tr>
                    <td colspan="8">No se pudieron cargar los documentos.</td>
                </tr>
            `;
    }
}

document.getElementById('actualizarDocumentos')
    .addEventListener('click', cargarDocumentos);

cargarDatos();
cargarDocumentos();

setInterval(cargarDatos, 10000);
setInterval(cargarDocumentos, 15000);