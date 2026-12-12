const codigoMesa = document.getElementById('codigoMesa').textContent.trim();
const listaCarta = document.getElementById('listaCarta');
const listaMenuDia = document.getElementById('listaMenuDia');
const listaCarrito = document.getElementById('listaCarrito');
const totalCarrito = document.getElementById('totalCarrito');
const btnConfirmarPedido = document.getElementById('btnConfirmarPedido');

let carrito = [];
let platosCartaDisponibles = [];
let platosMenuDisponibles = [];
let categoriaActiva = 'Todos';

const categoriasCarta = [
    'Todos',
    'Carnes',
    'Pastas',
    'Criollos',
    'Bebidas',
    'Entradas',
    'Postres',
    'Otros'
];



function agregarPlatosDesdeChat(acciones) {
    if (!Array.isArray(acciones)) return;
    acciones.forEach(accion => {
        const platoCarta = platosCartaDisponibles.find(
            item => String(item._id) === String(accion.id)
        );

        const platoMenu = platosMenuDisponibles.find(
            item => String(item._id) === String(accion.id)
        );

        const plato = platoCarta || platoMenu;
        if(!plato) return;
        const seccion = platoCarta ? 'carta' : 'menu';
        const existente = carrito.find(
            item => String(item.id) === String(plato._id) &&
                    item.seccion === seccion
        );

        if (accion.tipo === 'agregar') {
            if (existente) {
                existente.cantidad += accion.cantidad;
            } else {
                carrito.push({
                    id: plato._id,
                    nombre: plato.nombre,
                    precio: Number(plato.precio),
                    cantidad: accion.cantidad,
                    seccion
                });
            }
        }

        else if (accion.tipo === 'establecer') {
            if (existente) {
                existente.cantidad = accion.cantidad;
            } else {
                carrito.push({
                    id: plato._id,
                    nombre: plato.nombre,
                    precio: Number(plato.precio),
                    cantidad: accion.cantidad,
                    seccion
                });
            }
        }

        else if (accion.tipo === 'quitar') {
            if (existente) {
                existente.cantidad -= accion.cantidad;

                if (existente.cantidad <= 0) {
                    carrito = carrito.filter(item =>
                        !(String(item.id) === String(plato._id) &&
                          item.seccion === seccion)
                    );
                }
            }
        }

        else if (accion.tipo === 'eliminar') {
            carrito = carrito.filter(item =>
                !(String(item.id) === String(plato._id) &&
                  item.seccion === seccion)
            );
        }
    });

    mostrarCarrito();
}



function mostrarCarrito() {
    listaCarrito.innerHTML = '';

    if (carrito.length === 0) {
        listaCarrito.textContent = 'Tu carrito está vacío.';
    }

    carrito.forEach((item, index) => {
        const fila = document.createElement('div');
        fila.className = 'item-carrito';

        const informacion = document.createElement('div');

        const nombre = document.createElement('strong');
        nombre.textContent = item.nombre;

        const precio = document.createElement('p');
        precio.textContent = `S/ ${(item.precio * item.cantidad).toFixed(2)}`;

        informacion.append(nombre, precio);

        const controles = document.createElement('div');
        controles.className = 'cantidad-carrito';

        const disminuir = document.createElement('button');
        disminuir.textContent = '-';
        disminuir.onclick = () => cambiarCantidad(index, -1);

        const cantidad = document.createElement('span');
        cantidad.textContent = item.cantidad;

        const aumentar = document.createElement('button');
        aumentar.textContent = '+';
        aumentar.onclick = () => cambiarCantidad(index, 1);

        const eliminar = document.createElement('button');
        eliminar.className = 'eliminar-plato';
        eliminar.textContent = 'Eliminar';
        eliminar.onclick = () => eliminarDelCarrito(index);

        controles.append(disminuir, cantidad, aumentar, eliminar);
        fila.append(informacion, controles);

        listaCarrito.appendChild(fila);
    });

    const total = carrito.reduce(
        (suma, item) => suma + item.precio * item.cantidad,
        0
    );

    totalCarrito.textContent = total.toFixed(2);
    btnConfirmarPedido.disabled = carrito.length === 0;
}

function cambiarCantidad(index, cambio) {
    carrito[index].cantidad += cambio;

    if (carrito[index].cantidad <= 0) {
        carrito.splice(index, 1);
    }

    mostrarCarrito();
}

function eliminarDelCarrito(index) {
    carrito.splice(index, 1);
    mostrarCarrito();
}



function crearTarjeta(plato, seccion) {
    const item = document.createElement('div');
    item.className = 'plato-comensal';

    const imagen = document.createElement('img');
    imagen.className = 'imagen-plato';
    imagen.src = plato.imagen
        ? `/img/platos/${plato.imagen}`
        : '/img/platos/sin-imagen.jpg';
    imagen.alt = plato.nombre;

    imagen.onerror = () => {
        imagen.style.display = 'none';
    };

    // Información del plato
    const informacion = document.createElement('div');
    informacion.className = 'informacion-plato';

    const nombre = document.createElement('h3');
    nombre.textContent = plato.nombre;

    const descripcion = document.createElement('p');
    descripcion.textContent = plato.descripcion || '';

    const precio = document.createElement('strong');
    precio.textContent = `S/ ${Number(plato.precio).toFixed(2)}`;

    // Botón para agregar
    const boton = document.createElement('button');
    boton.className = 'btn-agregar';
    boton.textContent = 'Agregar al pedido';

    boton.addEventListener('click', () => {
        agregarAlCarrito(plato, seccion);
    });

    informacion.append(nombre, descripcion, precio, boton);
    item.append(imagen, informacion);

    return item;
}

function obtenerCategoria(plato) {
    const categoria = (plato.categoria || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    if (categoria.includes('carne') || categoria.includes('parrilla')) {
        return 'Carnes';
    }

    if (categoria.includes('pasta')) {
        return 'Pastas';
    }

    if (categoria.includes('crioll')) {
        return 'Criollos';
    }

    if (categoria.includes('bebida') || categoria.includes('jugo')) {
        return 'Bebidas';
    }

    if (categoria.includes('entrada')) {
        return 'Entradas';
    }

    if (categoria.includes('postre') || categoria.includes('dulce')) {
        return 'Postres';
    }

    return 'Otros';
}

function crearFiltrosCarta() {
    let contenedor = document.getElementById('filtrosCarta');

    if (!contenedor) {
        contenedor = document.createElement('div');
        contenedor.id = 'filtrosCarta';
        contenedor.className = 'filtros-carta';

        listaCarta.parentElement.insertBefore(contenedor, listaCarta);
    }

    contenedor.innerHTML = '';

    categoriasCarta.forEach(categoria => {
        const boton = document.createElement('button');

        boton.type = 'button';
        boton.className = 'filtro-categoria';
        boton.textContent = categoria;

        if (categoria === categoriaActiva) {
            boton.classList.add('activo');
        }

        boton.addEventListener('click', () => {
            categoriaActiva = categoria;
            filtrarCarta();
        });

        contenedor.appendChild(boton);
    });
}

function filtrarCarta() {
    listaCarta.innerHTML = '';

    const platosFiltrados = categoriaActiva === 'Todos'
        ? platosCartaDisponibles
        : platosCartaDisponibles.filter(
            plato => obtenerCategoria(plato) === categoriaActiva
        );

    if (platosFiltrados.length === 0) {
        listaCarta.textContent = 'No hay platos disponibles en esta categoría.';
    } else {
        platosFiltrados.forEach(plato => {
            listaCarta.appendChild(crearTarjeta(plato, 'carta'));
        });
    }

    crearFiltrosCarta();
}

async function cargarCarta() {
    try {
        const respuesta = await fetch('/api/platos');
        const datos = await respuesta.json();

        const platos = Array.isArray(datos) ? datos : datos.platos;

        if (!Array.isArray(platos)) {
            throw new Error('Formato de carta inesperado');
        }

        platosCartaDisponibles = platos.filter(plato => plato.disponible);

        if (platosCartaDisponibles.length === 0) {
            listaCarta.textContent = 'No hay platos disponibles por el momento.';
            return;
        }

        filtrarCarta();

    } catch (error) {
        listaCarta.textContent = 'No se pudo cargar la carta.';
        console.error(error);
    }
}


async function cargarMenuDia() {
    try {
        const respuesta = await fetch('/api/menu-del-dia');
        const datos = await respuesta.json();

        const menus = Array.isArray(datos) ? datos : datos.menus;

        if (!Array.isArray(menus)) {
            throw new Error('Formato de menú inesperado');
        }

        listaMenuDia.innerHTML = '';

        const fechaHoy = new Date().toLocaleDateString('en-CA', {
            timeZone: 'America/Lima'
        });

        const menuActual = menus.find(menu => {
            const fechaMenu = new Date(menu.fecha).toLocaleDateString('en-CA', {
                timeZone: 'UTC'
            });

            return fechaMenu === fechaHoy;
        });

        if (!menuActual) {
            listaMenuDia.textContent = 'Hoy no tenemos un menú del día registrado.';
            return;
        }

        const disponibles = menuActual.platos.filter(plato => plato.disponible);
        platosMenuDisponibles = disponibles;

        if (disponibles.length === 0) {
            listaMenuDia.textContent = 'El menú del día está agotado.';
            return;
        }

        disponibles.forEach(plato => {
            listaMenuDia.appendChild(crearTarjeta(plato, 'menu'));
        });

    } catch (error) {
        listaMenuDia.textContent = 'No se pudo cargar el menú del día.';
        console.error(error);
    }
}

btnConfirmarPedido.addEventListener('click', async () => {

    if (carrito.length === 0) {
        alert('Tu carrito está vacío.');
        return;
    }

    const confirmar = confirm(
        `¿Deseas confirmar tu pedido por S/ ${totalCarrito.textContent}?`
    );

    if (!confirmar) return;

    btnConfirmarPedido.disabled = true;
    btnConfirmarPedido.textContent = 'Enviando pedido...';

    const platos = carrito.map(item => ({
        platoId: item.id,
        seccion: item.seccion === 'menu'
            ? 'menu-del-dia'
            : 'carta',
        cantidad: item.cantidad
    }));

    try {
        const respuesta = await fetch('/api/pedidos', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                codigoMesa,
                platos
            })
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            alert(datos.mensaje || 'No se pudo registrar el pedido.');
            return;
        }

        alert(
            `¡Pedido registrado correctamente!\nMesa: ${codigoMesa}\nTotal: S/ ${Number(datos.pedido.total).toFixed(2)}`
        );

        carrito = [];
        mostrarCarrito();

        await cargarCuenta();

    } catch (error) {
        console.error(error);
        alert('Error de conexión con el servidor.');

    } finally {
        btnConfirmarPedido.textContent = 'Confirmar pedido';
        btnConfirmarPedido.disabled = carrito.length === 0;
    }
});


const listaPedidos = document.getElementById('listaPedidos');

async function cargarPedidos() {
    try {
        const respuesta = await fetch(`/api/pedidos/mesa/${codigoMesa}`);
        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(datos.mensaje || 'Error al consultar pedidos');
        }

        listaPedidos.innerHTML = '';

        if (!datos.pedidos || datos.pedidos.length === 0) {
            listaPedidos.textContent = 'Todavía no tienes pedidos registrados.';
            return;
        }

        datos.pedidos.forEach(pedido => {
            const bloque = document.createElement('div');
            bloque.className = 'pedido-comensal';

            const titulo = document.createElement('h3');
            titulo.textContent = `Pedido #${pedido._id.slice(-6)}`;

            const platos = document.createElement('p');
            platos.textContent = pedido.platos
                .map(plato => `${plato.cantidad}x ${plato.nombre}`)
                .join(', ');

            const total = document.createElement('p');
            total.textContent = `Total: S/ ${Number(pedido.total).toFixed(2)}`;

            const estado = document.createElement('span');
            estado.className = 'estado-pedido';
            estado.textContent = pedido.estado;

            bloque.append(titulo, platos, total, estado);
            listaPedidos.appendChild(bloque);
        });

    } catch (error) {
        console.error('Error al cargar pedidos:', error);
        listaPedidos.textContent = 'No se pudo consultar el estado de tus pedidos.';
    }
}

const informacionCuenta = document.getElementById('informacionCuenta');
const listaPagos = document.getElementById('listaPagos');
const montoPago = document.getElementById('montoPago');
const metodoPago = document.getElementById('metodoPago');
const referenciaPago = document.getElementById('referenciaPago');
const btnRealizarPago = document.getElementById('btnRealizarPago');

const btnAbrirPago = document.getElementById('btnAbrirPago');
const modalPago = document.getElementById('modalPago');
const btnCerrarPago = document.getElementById('btnCerrarPago');
const resumenPago = document.getElementById('resumenPago');

let cuentaActual = null;

const claveCuenta = `sillar_cuenta_${codigoMesa}`;

function abrirVentanaPago() {
    if (!cuentaActual) return;

    const saldo = Number(cuentaActual.saldoPendiente);

    if (saldo <= 0) {
        alert('Tu cuenta ya está pagada.');
        return;
    }

    resumenPago.innerHTML = `
        <p><strong>Mesa:</strong> ${codigoMesa}</p>
        <p><strong>Total consumido:</strong> S/ ${Number(cuentaActual.total).toFixed(2)}</p>
        <p><strong>Total pagado:</strong> S/ ${Number(cuentaActual.totalPagado).toFixed(2)}</p>
        <p><strong>Saldo pendiente:</strong> S/ ${saldo.toFixed(2)}</p>
    `;

    montoPago.max = saldo;
    modalPago.style.display = 'flex';
}

function cerrarVentanaPago() {
    modalPago.style.display = 'none';
}

btnAbrirPago.addEventListener('click', abrirVentanaPago);
btnCerrarPago.addEventListener('click', cerrarVentanaPago);

modalPago.addEventListener('click', (event) => {
    if (event.target === modalPago) {
        cerrarVentanaPago();
    }
});

async function recuperarCuentaCerrada() {
    const cuentaId = sessionStorage.getItem(claveCuenta);

    if (!cuentaId) {
        return null;
    }

    try {
        const respuesta = await fetch(`/api/cuentas/${cuentaId}`);

        if (!respuesta.ok) {
            sessionStorage.removeItem(claveCuenta);
            return null;
        }

        const datos = await respuesta.json();

        if (
            !datos.cuenta ||
            !datos.cuenta.mesa ||
            datos.cuenta.mesa.codigo !== codigoMesa
        ) {
            return null;
        }

        return datos.cuenta;

    } catch (error) {
        console.error('Error al recuperar cuenta anterior:', error);
        return null;
    }
}

async function cargarCuenta() {
    try {
        // Primero buscamos una cuenta abierta.
        const respuesta = await fetch(`/api/cuentas/mesa/${codigoMesa}`);

        if (respuesta.ok) {
            const datos = await respuesta.json();

            cuentaActual = datos.cuenta;

            sessionStorage.setItem(claveCuenta, cuentaActual._id);

        } else {
            // Si no existe una cuenta abierta, recuperamos la última
            // cuenta conocida de esta sesión.
            cuentaActual = await recuperarCuentaCerrada();
        }

        if (!cuentaActual) {
            informacionCuenta.textContent =
                'Todavía no tienes una cuenta abierta. Registra tu primer pedido.';

            btnAbrirPago.style.display = 'none';
            listaPagos.textContent = 'Todavía no tienes pagos registrados.';

            return;
        }

        const saldo = Number(cuentaActual.saldoPendiente);

        informacionCuenta.innerHTML = `
            <p>Total consumido: S/ ${Number(cuentaActual.total).toFixed(2)}</p>
            <p>Total pagado: S/ ${Number(cuentaActual.totalPagado).toFixed(2)}</p>
            <p>Saldo pendiente: S/ ${saldo.toFixed(2)}</p>
            <p>Estado: ${cuentaActual.estado}</p>
        `;

        btnAbrirPago.style.display =
            saldo > 0 && cuentaActual.estado === 'abierta'
                ? 'block'
                : 'none';

        if (saldo <= 0) {
            cerrarVentanaPago();
        }

        await cargarPagos();

        if (cuentaActual.estado === 'cerrada' && saldo <= 0) {
            await gestionarDocumento();
        }

    } catch (error) {
        console.error('Error al cargar cuenta:', error);
        informacionCuenta.textContent = 'No se pudo consultar tu cuenta.';
    }
}

async function cargarPagos() {
    if (!cuentaActual) return;

    try {
        const respuesta = await fetch(
            `/api/pagos/cuenta/${cuentaActual._id}`
        );

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(datos.mensaje || 'Error al consultar pagos');
        }

        listaPagos.innerHTML = '';

        if (!datos.pagos || datos.pagos.length === 0) {
            listaPagos.textContent = 'Todavía no tienes pagos registrados.';
            return;
        }

        datos.pagos.forEach(pago => {
            const bloque = document.createElement('div');
            bloque.className = 'pago-comensal';

            const monto = document.createElement('p');
            monto.textContent = `Monto: S/ ${Number(pago.monto).toFixed(2)}`;

            const metodo = document.createElement('p');
            metodo.textContent = `Método: ${pago.metodo.toUpperCase()}`;

            const estado = document.createElement('p');
            estado.textContent = `Estado: ${pago.estado.toUpperCase()}`;
            estado.className = `estado-pago ${pago.estado}`;

            const referencia = document.createElement('p');
            referencia.textContent =
                `Referencia: ${pago.referencia || 'No registrada'}`;

            bloque.append(monto, metodo, estado, referencia);
            listaPagos.appendChild(bloque);
        });

    } catch (error) {
        console.error('Error al cargar pagos:', error);
        listaPagos.textContent = 'No se pudo consultar el historial de pagos.';
    }
}

btnRealizarPago.addEventListener('click', async () => {
    if (!cuentaActual || cuentaActual.estado !== 'abierta') {
        alert('No tienes una cuenta abierta.');
        return;
    }

    const monto = Number(montoPago.value);
    const saldo = Number(cuentaActual.saldoPendiente);
    const metodo = metodoPago.value;
    const referencia = referenciaPago.value.trim();

    if (!Number.isFinite(monto) || monto <= 0) {
        alert('Ingresa un monto válido.');
        return;
    }

    if (monto > saldo) {
        alert('El monto supera tu saldo pendiente.');
        return;
    }

    if (!referencia) {
        alert('Ingresa el número de operación o referencia.');
        return;
    }

    const confirmar = confirm(
        `¿Deseas registrar un pago de S/ ${monto.toFixed(2)} mediante ${metodo.toUpperCase()}?`
    );

    if (!confirmar) return;

    btnRealizarPago.disabled = true;
    btnRealizarPago.textContent = 'Registrando pago...';

    try {
        const respuesta = await fetch('/api/pagos', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                cuentaId: cuentaActual._id,
                monto,
                metodo,
                referencia
            })
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(datos.mensaje || 'No se pudo registrar el pago.');
        }

        alert('Solicitud de pago registrada. Caja debe confirmar el pago.');

        montoPago.value = '';
        referenciaPago.value = '';

        cerrarVentanaPago();
        await cargarCuenta();

    } catch (error) {
        console.error('Error al registrar pago:', error);
        alert(error.message);

    } finally {
        btnRealizarPago.disabled = false;
        btnRealizarPago.textContent = 'Registrar pago';
    }
});

const modalDocumento = document.getElementById('modalDocumento');
const btnCerrarDocumento = document.getElementById('btnCerrarDocumento');
const tipoDocumento = document.getElementById('tipoDocumento');
const datosBoleta = document.getElementById('datosBoleta');
const datosFactura = document.getElementById('datosFactura');
const btnGenerarDocumento = document.getElementById('btnGenerarDocumento');
const resultadoDocumento = document.getElementById('resultadoDocumento');

const nombreBoleta = document.getElementById('nombreBoleta');
const dniBoleta = document.getElementById('dniBoleta');
const rucFactura = document.getElementById('rucFactura');
const razonSocial = document.getElementById('razonSocial');
const direccionFactura = document.getElementById('direccionFactura');

let documentoActual = null;

function abrirVentanaDocumento() {
    modalDocumento.style.display = 'flex';
}

function cerrarVentanaDocumento() {
    modalDocumento.style.display = 'none';
}

btnCerrarDocumento.addEventListener('click', cerrarVentanaDocumento);

modalDocumento.addEventListener('click', (event) => {
    if (event.target === modalDocumento) {
        cerrarVentanaDocumento();
    }
});

tipoDocumento.addEventListener('change', () => {
    const esBoleta = tipoDocumento.value === 'boleta';

    datosBoleta.style.display = esBoleta ? 'block' : 'none';
    datosFactura.style.display = esBoleta ? 'none' : 'block';
});

async function consultarDocumento(cuentaId) {
    try {
        const respuesta = await fetch(`/api/documentos/cuenta/${cuentaId}`);

        if (respuesta.status === 404) {
            return null;
        }

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(datos.mensaje || 'Error al consultar documento');
        }

        return datos.documento;

    } catch (error) {
        console.error('Error al consultar documento:', error);
        return null;
    }
}

function mostrarDocumento(documento) {
    documentoActual = documento;

    resultadoDocumento.innerHTML = '';

    const informacion = document.createElement('p');
    informacion.textContent =
        `${documento.tipo.toUpperCase()} ${documento.numero} generado correctamente.`;

    const enlace = document.createElement('a');
    enlace.href = `/api/documentos/${documento._id}/pdf`;
    enlace.textContent = 'Descargar documento PDF';
    enlace.target = '_blank';
    enlace.rel = 'noopener';

    resultadoDocumento.append(informacion, enlace);
}

async function gestionarDocumento() {
    const documento = await consultarDocumento(cuentaActual._id);

    if (documento) {
        mostrarDocumento(documento);
        return;
    }

    resultadoDocumento.textContent = '';

    const boton = document.getElementById('btnAbrirDocumento');

    if (!boton) {
        const nuevoBoton = document.createElement('button');

        nuevoBoton.id = 'btnAbrirDocumento';
        nuevoBoton.className = 'btn-abrir-pago';
        nuevoBoton.textContent = 'Generar boleta o factura';

        nuevoBoton.addEventListener('click', abrirVentanaDocumento);

        informacionCuenta.appendChild(nuevoBoton);
    }
}

btnGenerarDocumento.addEventListener('click', async () => {
    if (
        !cuentaActual ||
        cuentaActual.estado !== 'cerrada' ||
        Number(cuentaActual.saldoPendiente) > 0
    ) {
        alert('La cuenta todavía no está completamente pagada.');
        return;
    }

    const tipo = tipoDocumento.value;

    let cliente;

    if (tipo === 'boleta') {
        cliente = {
            nombre: nombreBoleta.value.trim(),
            dni: dniBoleta.value.trim()
        };

        if (!cliente.nombre) {
            alert('Ingresa el nombre del cliente.');
            return;
        }

        if (cliente.dni && !/^\d{8}$/.test(cliente.dni)) {
            alert('El DNI debe tener 8 dígitos.');
            return;
        }

    } else {
        cliente = {
            ruc: rucFactura.value.trim(),
            razonSocial: razonSocial.value.trim(),
            direccion: direccionFactura.value.trim()
        };

        if (
            !/^\d{11}$/.test(cliente.ruc) ||
            !cliente.razonSocial ||
            !cliente.direccion
        ) {
            alert('Completa correctamente el RUC, razón social y dirección.');
            return;
        }
    }

    btnGenerarDocumento.disabled = true;
    btnGenerarDocumento.textContent = 'Generando documento...';

    try {
        const respuesta = await fetch('/api/documentos', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                cuentaId: cuentaActual._id,
                tipo,
                cliente
            })
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(datos.mensaje || 'No se pudo generar el documento.');
        }

        mostrarDocumento(datos.documento);

        const boton = document.getElementById('btnAbrirDocumento');

        if (boton) {
            boton.remove();
        }

        alert('Documento generado correctamente.');

    } catch (error) {
        console.error('Error al generar documento:', error);
        alert(error.message);

    } finally {
        btnGenerarDocumento.disabled = false;
        btnGenerarDocumento.textContent = 'Generar documento';
    }
});

cargarCarta();
cargarMenuDia();
mostrarCarrito();

cargarPedidos();
cargarCuenta();

setInterval(cargarPedidos, 5000);
setInterval(cargarCuenta, 5000);
