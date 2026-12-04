let paginaActual = 0;
let filtroActual = '';
let hayMasPaginas = true;
let estaCargando = false;
let totalMostrados = 0;
let modalDetalleInstance = null;
let modalCarritoInstance = null;
let rolUsuarioActual = 'Cliente';

const mapaProductos = new Map();
const carritoItems = new Map(); // productId -> { productId, productName, unitPrice, quantity, maxStock }

const frmBusqueda = document.getElementById('frmBusqueda');
const txtFiltro = document.getElementById('txtFiltro');
const btnBuscar = document.getElementById('btnBuscar');
const btnLimpiarFiltro = document.getElementById('btnLimpiarFiltro');
const iconoBuscar = document.getElementById('iconoBuscar');
const spinnerBuscar = document.getElementById('spinnerBuscar');
const catalogoProductos = document.getElementById('catalogoProductos');
const contadorProductos = document.getElementById('contadorProductos');
const spinnerCarga = document.getElementById('spinnerCarga');
const mensajeEstado = document.getElementById('mensajeEstado');

function getApiBaseUrl() {
    if (window.APP_CONFIG && window.APP_CONFIG.apiBaseUrl) {
        return String(window.APP_CONFIG.apiBaseUrl).replace(/\/+$/, '');
    }
    if (typeof API_BASE_URL === 'string' && API_BASE_URL.trim().length > 0) {
        return API_BASE_URL.replace(/\/+$/, '');
    }
    return 'https://localhost:7192';
}

// Escapa caracteres HTML para evitar XSS al renderizar texto
function escapeHtml(texto) {
    if (texto === null || texto === undefined) return '';
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/'/g, '&#39;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// Muestra alertas temporales de forma segura (sin inyectar HTML sin escapar)
function mostrarAlerta(mensaje, tipo = 'danger') {
    const contenedor = document.getElementById('contenedorAlertas');
    if (!contenedor) return;

    contenedor.innerHTML = '';

    const alerta = document.createElement('div');
    alerta.className = `alert alert-${tipo} alert-dismissible fade show shadow-sm`;
    alerta.setAttribute('role', 'alert');

    const spanTexto = document.createElement('span');
    spanTexto.textContent = String(mensaje ?? '');

    const btnCerrar = document.createElement('button');
    btnCerrar.type = 'button';
    btnCerrar.className = 'btn-close';
    btnCerrar.setAttribute('data-bs-dismiss', 'alert');
    btnCerrar.setAttribute('aria-label', 'Close');

    alerta.appendChild(spanTexto);
    alerta.appendChild(btnCerrar);
    contenedor.appendChild(alerta);
}

function esStaff(rol) {
    return rol === 'Empleado' || rol === 'Administrador';
}

async function detectarRolYConfigurarNav() {
    const apiBase = getApiBaseUrl();
    try {
        const resp = await fetch(`${apiBase}/api/Auth/me`, {
            method: 'GET',
            credentials: 'include'
        });
        if (resp.status === 401) {
            window.location.href = 'login.html';
            return;
        }
        if (resp.ok) {
            const usuario = await resp.json();
            rolUsuarioActual = usuario?.rol ?? usuario?.role ?? usuario?.Rol ?? 'Cliente';
        }
    } catch {
        // Mantiene rol por defecto si falla la consulta de perfil
    }

    const navClientes = document.getElementById('navClientesItem');
    const bloqueClienteVenta = document.getElementById('bloqueClienteVenta');

    if (esStaff(rolUsuarioActual)) {
        if (navClientes) navClientes.classList.remove('d-none');
        if (bloqueClienteVenta) bloqueClienteVenta.classList.remove('d-none');
    } else {
        if (navClientes) navClientes.classList.add('d-none');
        if (bloqueClienteVenta) bloqueClienteVenta.classList.add('d-none');
    }
}

// Actualiza los indicadores visuales de carga y bloquea el botón de búsqueda
function establecerEstadoCarga(cargando, textoFinal = '') {
    estaCargando = cargando;
    btnBuscar.disabled = cargando;

    iconoBuscar.classList.toggle('d-none', cargando);
    spinnerBuscar.classList.toggle('d-none', !cargando);
    spinnerCarga.classList.toggle('d-none', !cargando);
    mensajeEstado.textContent = cargando ? '' : textoFinal;
}

// Consulta una página de productos usando AJAX (XMLHttpRequest) y callbacks
function solicitarProductosAjax(pagina, filtro, onExito, onError, onFin) {
    const apiBase = getApiBaseUrl();
    const params = new URLSearchParams({ p: pagina });
    if (filtro) {
        params.append('filtro', filtro);
    }

    const xhr = new XMLHttpRequest();
    xhr.open('GET', `${apiBase}/api/Products/paginados?${params.toString()}`);
    xhr.withCredentials = true;

    xhr.onload = function () {
        if (xhr.status === 401 || xhr.status === 403) {
            window.location.href = 'login.html';
            return;
        }

        if (xhr.status >= 200 && xhr.status < 300) {
            try {
                const data = JSON.parse(xhr.responseText);
                onExito(data);
            } catch {
                onError('No se pudo leer la respuesta del servidor.');
            }
        } else {
            onError('No se pudieron cargar los productos.');
        }
    };

    xhr.onerror = function () {
        onError('Error de conexión con el servidor.');
    };

    xhr.onloadend = function () {
        onFin();
    };

    xhr.send();
}

function actualizarContadorCarrito() {
    let totalUnidades = 0;
    for (const item of carritoItems.values()) {
        totalUnidades += item.quantity;
    }
    const badge = document.getElementById('contadorCarrito');
    if (badge) {
        badge.textContent = String(totalUnidades);
    }
}

function agregarAlCarrito(productId) {
    const producto = mapaProductos.get(productId);
    if (!producto) {
        mostrarAlerta('Producto no encontrado en el catálogo.', 'warning');
        return;
    }

    const stock = Number(producto.unitsInStock ?? 0);
    const descontinuado = Boolean(producto.discontinued);

    if (descontinuado || stock <= 0) {
        mostrarAlerta('Este producto no está disponible para compra.', 'warning');
        return;
    }

    const actual = carritoItems.get(productId);
    const nuevaCantidad = (actual ? actual.quantity : 0) + 1;

    if (nuevaCantidad > stock) {
        mostrarAlerta(`Solo hay ${stock} unidades disponibles de "${producto.productName}".`, 'warning');
        return;
    }

    carritoItems.set(productId, {
        productId: producto.productId,
        productName: producto.productName,
        unitPrice: Number(producto.unitPrice ?? 0),
        quantity: nuevaCantidad,
        maxStock: stock
    });

    actualizarContadorCarrito();
    renderizarCarritoModal();
    mostrarAlerta(`"${producto.productName}" agregado al carrito.`, 'success');
}

function renderizarCarritoModal() {
    const tbody = document.getElementById('tablaCarritoBody');
    const subtotalSpan = document.getElementById('subtotalCarrito');
    if (!tbody) return;

    tbody.innerHTML = '';
    let sumaReferencial = 0;

    if (carritoItems.size === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = 5;
        td.className = 'text-center text-muted py-3';
        td.textContent = 'Tu carrito está vacío.';
        tr.appendChild(td);
        tbody.appendChild(tr);
        if (subtotalSpan) subtotalSpan.textContent = '$0.00';
        return;
    }

    for (const item of carritoItems.values()) {
        const sub = item.unitPrice * item.quantity;
        sumaReferencial += sub;

        const tr = document.createElement('tr');

        const tdNombre = document.createElement('td');
        tdNombre.textContent = String(item.productName ?? '');

        const tdPrecio = document.createElement('td');
        tdPrecio.className = 'text-end';
        tdPrecio.textContent = `$${item.unitPrice.toFixed(2)}`;

        const tdCant = document.createElement('td');
        tdCant.className = 'text-end';
        const inputCant = document.createElement('input');
        inputCant.type = 'number';
        inputCant.min = '1';
        inputCant.max = String(item.maxStock);
        inputCant.value = String(item.quantity);
        inputCant.className = 'form-control form-control-sm text-end';
        inputCant.addEventListener('change', () => {
            const val = Number.parseInt(inputCant.value, 10);
            if (!Number.isInteger(val) || val <= 0) {
                inputCant.value = String(item.quantity);
                return;
            }
            if (val > item.maxStock) {
                mostrarAlerta(`Máximo disponible: ${item.maxStock}.`, 'warning');
                inputCant.value = String(item.quantity);
                return;
            }
            item.quantity = val;
            actualizarContadorCarrito();
            renderizarCarritoModal();
        });
        tdCant.appendChild(inputCant);

        const tdSub = document.createElement('td');
        tdSub.className = 'text-end';
        tdSub.textContent = `$${sub.toFixed(2)}`;

        const tdQuitar = document.createElement('td');
        tdQuitar.className = 'text-end';
        const btnQuitar = document.createElement('button');
        btnQuitar.type = 'button';
        btnQuitar.className = 'btn btn-sm btn-outline-danger';
        btnQuitar.textContent = 'Quitar';
        btnQuitar.addEventListener('click', () => {
            carritoItems.delete(item.productId);
            actualizarContadorCarrito();
            renderizarCarritoModal();
        });
        tdQuitar.appendChild(btnQuitar);

        tr.appendChild(tdNombre);
        tr.appendChild(tdPrecio);
        tr.appendChild(tdCant);
        tr.appendChild(tdSub);
        tr.appendChild(tdQuitar);
        tbody.appendChild(tr);
    }

    if (subtotalSpan) {
        subtotalSpan.textContent = `$${sumaReferencial.toFixed(2)}`;
    }
}

async function cargarClientesActivosParaCarrito() {
    if (!esStaff(rolUsuarioActual)) return;
    const select = document.getElementById('selectClienteCarrito');
    if (!select) return;

    try {
        const resp = await fetch(`${getApiBaseUrl()}/api/Customers`, {
            credentials: 'include'
        });
        if (!resp.ok) return;

        const clientes = await resp.json();
        select.innerHTML = '<option value="">Selecciona un cliente activo...</option>';
        for (const c of clientes) {
            const activo = Boolean(c.activo ?? c.Activo ?? true);
            if (!activo) continue;
            const id = c.customerId ?? c.CustomerId;
            const empresa = c.companyName ?? c.CompanyName;
            const opt = document.createElement('option');
            opt.value = id;
            opt.textContent = `${empresa} (${id})`;
            select.appendChild(opt);
        }
    } catch {
        // Ignora error si aún no se cargan clientes
    }
}

async function confirmarCompraCarrito(event) {
    event.preventDefault();

    if (carritoItems.size === 0) {
        mostrarAlerta('Tu carrito está vacío.', 'warning');
        return;
    }

    // Solo se envían productId y quantity en cada detalle; precios y stock los valida el servidor
    const itemsLista = Array.from(carritoItems.values());
    for (const item of itemsLista) {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0 || item.quantity > 32767) {
            mostrarAlerta(`Cantidad inválida para "${item.productName}".`, 'warning');
            return;
        }
        if (item.quantity > item.maxStock) {
            mostrarAlerta(`La cantidad de "${item.productName}" supera el stock disponible (${item.maxStock}).`, 'warning');
            return;
        }
    }

    const shipNameVal = (document.getElementById('shipNameCarrito')?.value || '').trim();
    const shipAddressVal = (document.getElementById('shipAddressCarrito')?.value || '').trim();
    const shipCityVal = (document.getElementById('shipCityCarrito')?.value || '').trim();
    const shipRegionVal = (document.getElementById('shipRegionCarrito')?.value || '').trim();
    const shipPostalCodeVal = (document.getElementById('shipPostalCodeCarrito')?.value || '').trim();
    const shipCountryVal = (document.getElementById('shipCountryCarrito')?.value || '').trim();

    if (shipNameVal.length > 40 || shipAddressVal.length > 60 || shipCityVal.length > 15 ||
        shipRegionVal.length > 15 || shipPostalCodeVal.length > 10 || shipCountryVal.length > 15) {
        mostrarAlerta('Revisa la longitud máxima de los campos de envío.', 'warning');
        return;
    }

    const detalles = itemsLista.map(item => ({
        productId: item.productId,
        quantity: item.quantity
    }));

    const payload = {
        shipName: shipNameVal || null,
        shipAddress: shipAddressVal || null,
        shipCity: shipCityVal || null,
        shipRegion: shipRegionVal || null,
        shipPostalCode: shipPostalCodeVal || null,
        shipCountry: shipCountryVal || null,
        detalles
    };

    if (esStaff(rolUsuarioActual)) {
        const customerIdSel = (document.getElementById('selectClienteCarrito')?.value || '').trim().toUpperCase();
        if (!/^[A-Z]{5}$/.test(customerIdSel)) {
            mostrarAlerta('Selecciona un cliente activo para registrar la venta.', 'warning');
            return;
        }
        payload.customerId = customerIdSel;
    }

    try {
        const resp = await fetch(`${getApiBaseUrl()}/api/Orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(payload)
        });

            if (!resp.ok) {
                let msg = 'No se pudo procesar la compra.';
                try {
                    const errData = await resp.json();
                    if (errData?.mensaje) {
                        msg = errData.mensaje;
                    } else if (errData?.message) {
                        msg = errData.message;
                    } else if (errData?.errors && typeof errData.errors === 'object') {
                        const primero = Object.values(errData.errors).flat().find(m => typeof m === 'string' && m.trim().length > 0);
                        if (primero) msg = primero;
                    } else if (errData?.title) {
                        msg = errData.title;
                    }
                } catch {
                    // Sin JSON de error
                }
                mostrarAlerta(msg, 'danger');
                return;
            }

        const pedidoCreado = await resp.json();
        carritoItems.clear();
        actualizarContadorCarrito();
        renderizarCarritoModal();
        document.getElementById('formCompraCarrito')?.reset();

        if (modalCarritoInstance) {
            modalCarritoInstance.hide();
        }

        mostrarAlerta(`Compra registrada correctamente (Pedido #${pedidoCreado.orderId}).`, 'success');
        reiniciarYBuscar();
    } catch {
        mostrarAlerta('Error de conexión al enviar el pedido.', 'danger');
    }
}

// Renderiza las tarjetas recibidas dentro de la cuadrícula
function renderizarTarjetas(productos) {
    const fragmento = document.createDocumentFragment();

    productos.forEach(producto => {
        mapaProductos.set(producto.productId, producto);

        const col = document.createElement('div');
        col.className = 'col';

        const stock = Number(producto.unitsInStock ?? 0);
        const descontinuado = Boolean(producto.discontinued);
        const noDisponible = descontinuado || stock <= 0;

        const precio = producto.unitPrice != null ? `$${parseFloat(producto.unitPrice).toFixed(2)}` : '$0.00';
        const estadoBadge = descontinuado
            ? '<span class="badge badge-descontinuado">Descontinuado</span>'
            : (stock <= 0 ? '<span class="badge bg-danger">Sin stock</span>' : '');

        col.innerHTML = `
            <div class="card h-100 card-producto shadow-sm ${noDisponible ? 'opacity-75' : ''}">
                <div class="card-body d-flex flex-column">
                    <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <span class="badge badge-categoria">${escapeHtml(producto.category)}</span>
                        ${estadoBadge}
                    </div>
                    <h5 class="card-title fw-semibold page-title mb-2">${escapeHtml(producto.productName)}</h5>
                    <p class="card-text text-secondary small mb-1">
                        <i class="bi bi-building me-1"></i>${escapeHtml(producto.supplier)}
                    </p>
                    <p class="card-text text-secondary small mb-1">
                        <i class="bi bi-box me-1"></i>${escapeHtml(producto.quantityPerUnit || 'Sin presentación')}
                    </p>
                    <p class="card-text text-secondary small mb-3">
                        <i class="bi bi-archive me-1"></i>Existencia: ${escapeHtml(stock)}
                    </p>
                    <div class="mt-auto d-flex justify-content-between align-items-center gap-2 pt-2 border-top">
                        <span class="fs-5 fw-bold precio-producto">${precio}</span>
                        <div class="d-flex gap-1">
                            <button type="button" class="btn btn-outline-primary btn-sm" onclick="verDetalleProducto(${producto.productId})">
                                <i class="bi bi-eye me-1"></i>Detalles
                            </button>
                            <button type="button" class="btn btn-primary btn-sm" ${noDisponible ? 'disabled' : ''} onclick="agregarAlCarrito(${producto.productId})">
                                <i class="bi bi-cart-plus me-1"></i>${noDisponible ? 'No disp.' : 'Agregar'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        fragmento.appendChild(col);
    });

    catalogoProductos.appendChild(fragmento);
}

// Carga la siguiente página disponible si no hay una petición en curso
function cargarSiguientePagina() {
    if (estaCargando || !hayMasPaginas) return;

    const paginaSolicitada = paginaActual + 1;
    let textoResultado = '';
    let huboExito = false;
    establecerEstadoCarga(true);

    solicitarProductosAjax(
        paginaSolicitada,
        filtroActual,
        data => {
            huboExito = true;
            paginaActual = paginaSolicitada;
            hayMasPaginas = Boolean(data.hayMas);
            totalMostrados += data.productos.length;

            renderizarTarjetas(data.productos);
            contadorProductos.textContent = `${totalMostrados} de ${data.totalRegistros} productos`;

            if (data.totalRegistros === 0) {
                textoResultado = 'No se encontraron productos con ese criterio.';
            } else if (!hayMasPaginas) {
                textoResultado = 'No hay más productos por mostrar.';
            } else {
                textoResultado = 'Desliza hacia abajo para cargar más.';
            }
        },
        error => {
            mostrarAlerta(error, 'danger');
            textoResultado = 'No se pudo completar la carga.';
        },
        () => {
            establecerEstadoCarga(false, textoResultado);

            // Si aún caben más elementos en pantalla sin scroll, carga otra página
            if (huboExito && hayMasPaginas && document.documentElement.scrollHeight <= window.innerHeight + 20) {
                cargarSiguientePagina();
            }
        }
    );
}

// Reinicia la paginación y aplica el filtro actual
function reiniciarYBuscar() {
    if (estaCargando) return;

    filtroActual = txtFiltro.value.trim();
    paginaActual = 0;
    hayMasPaginas = true;
    totalMostrados = 0;
    mapaProductos.clear();
    catalogoProductos.innerHTML = '';
    contadorProductos.textContent = '';

    btnLimpiarFiltro.classList.toggle('d-none', !filtroActual);
    cargarSiguientePagina();
}

// Consulta el detalle de un producto con fetch async/await para el modal
async function verDetalleProducto(id) {
    const contenido = document.getElementById('modalDetalleContenido');
    const titulo = document.getElementById('modalDetalleTitulo');
    const resumen = mapaProductos.get(id);

    titulo.textContent = resumen ? resumen.productName : 'Detalle del producto';
    contenido.innerHTML = `
        <div class="text-center py-3 text-secondary">
            <div class="spinner-border spinner-border-sm text-primary me-2" role="status"></div>
            Cargando detalles...
        </div>
    `;
    modalDetalleInstance.show();

    try {
        const respuesta = await fetch(`${getApiBaseUrl()}/api/Products/${id}`, {
            credentials: 'include'
        });

        if (respuesta.status === 401 || respuesta.status === 403) {
            window.location.href = 'login.html';
            return;
        }

        if (!respuesta.ok) {
            throw new Error(`HTTP ${respuesta.status}`);
        }

        const producto = await respuesta.json();
        const precio = producto.unitPrice != null ? `$${parseFloat(producto.unitPrice).toFixed(2)}` : '$0.00';

        // unitsOnOrder y reorderLevel solo se muestran a personal interno (Empleado/Administrador)
        const filasInternas = esStaff(rolUsuarioActual)
            ? `
                <li class="list-group-item d-flex justify-content-between">
                    <span class="text-secondary">Unidades en pedido</span>
                    <strong>${escapeHtml(producto.unitsOnOrder ?? 0)}</strong>
                </li>
                <li class="list-group-item d-flex justify-content-between">
                    <span class="text-secondary">Nivel de reorden</span>
                    <strong>${escapeHtml(producto.reorderLevel ?? 0)}</strong>
                </li>
              `
            : '';

        contenido.innerHTML = `
            <ul class="list-group list-group-flush">
                <li class="list-group-item d-flex justify-content-between">
                    <span class="text-secondary">Categoría</span>
                    <strong>${escapeHtml(resumen?.category || 'Sin categoría')}</strong>
                </li>
                <li class="list-group-item d-flex justify-content-between">
                    <span class="text-secondary">Proveedor</span>
                    <strong>${escapeHtml(resumen?.supplier || 'Sin proveedor')}</strong>
                </li>
                <li class="list-group-item d-flex justify-content-between">
                    <span class="text-secondary">Presentación</span>
                    <strong>${escapeHtml(producto.quantityPerUnit || 'N/A')}</strong>
                </li>
                <li class="list-group-item d-flex justify-content-between">
                    <span class="text-secondary">Precio unitario</span>
                    <strong class="precio-producto">${precio}</strong>
                </li>
                <li class="list-group-item d-flex justify-content-between">
                    <span class="text-secondary">Unidades en stock</span>
                    <strong>${escapeHtml(producto.unitsInStock ?? 0)}</strong>
                </li>
                ${filasInternas}
                <li class="list-group-item d-flex justify-content-between">
                    <span class="text-secondary">Estado</span>
                    <strong>${producto.discontinued ? 'Descontinuado' : 'Activo'}</strong>
                </li>
            </ul>
        `;
    } catch (error) {
        console.error('Error al cargar detalle:', error);
        contenido.innerHTML = '<p class="text-danger mb-0">No se pudo cargar la información del producto.</p>';
    }
}

// Detecta cuando el usuario llega al final del scroll para cargar más productos
window.addEventListener('scroll', () => {
    const cercaDelFinal = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 100;
    if (cercaDelFinal && hayMasPaginas && !estaCargando) {
        cargarSiguientePagina();
    }
});

if (frmBusqueda) {
    frmBusqueda.addEventListener('submit', event => {
        event.preventDefault();
        reiniciarYBuscar();
    });
}

if (btnLimpiarFiltro) {
    btnLimpiarFiltro.addEventListener('click', () => {
        txtFiltro.value = '';
        reiniciarYBuscar();
    });
}

document.getElementById('btnVaciarCarrito')?.addEventListener('click', () => {
    carritoItems.clear();
    actualizarContadorCarrito();
    renderizarCarritoModal();
});

document.getElementById('formCompraCarrito')?.addEventListener('submit', confirmarCompraCarrito);

// Inicializa sesión, modales y carga la primera página del catálogo
document.addEventListener('DOMContentLoaded', async () => {
    modalDetalleInstance = new bootstrap.Modal(document.getElementById('modalDetalle'));
    const elCarrito = document.getElementById('modalCarrito');
    if (elCarrito) {
        modalCarritoInstance = new bootstrap.Modal(elCarrito);
    }

    if (typeof inicializarLogout === 'function') {
        inicializarLogout();
    }

    const sesionValida = typeof verificarSesion === 'function' ? await verificarSesion() : true;
    if (sesionValida) {
        if (typeof cargarNombreUsuario === 'function') {
            cargarNombreUsuario();
        }
        await detectarRolYConfigurarNav();
        await cargarClientesActivosParaCarrito();
        cargarSiguientePagina();
    }
});