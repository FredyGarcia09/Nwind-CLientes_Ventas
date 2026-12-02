let paginaActual = 0;
let filtroActual = '';
let hayMasPaginas = true;
let estaCargando = false;
let totalMostrados = 0;
let modalDetalleInstance = null;

const mapaProductos = new Map();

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

// Escapa caracteres HTML para evitar problemas al renderizar texto
function escapeHtml(texto) {
    if (!texto) return '';
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/'/g, '&#39;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// Muestra alertas temporales de error o aviso
function mostrarAlerta(mensaje, tipo = 'danger') {
    const contenedor = document.getElementById('contenedorAlertas');
    if (!contenedor) return;

    contenedor.innerHTML = `
        <div class="alert alert-${tipo} alert-dismissible fade show shadow-sm" role="alert">
            ${mensaje}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        </div>
    `;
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
    const params = new URLSearchParams({ p: pagina });
    if (filtro) {
        params.append('filtro', filtro);
    }

    const xhr = new XMLHttpRequest();
    xhr.open('GET', `${API_BASE_URL}/api/Products/paginados?${params.toString()}`);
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

// Renderiza las tarjetas recibidas dentro de la cuadrícula
function renderizarTarjetas(productos) {
    const fragmento = document.createDocumentFragment();

    productos.forEach(producto => {
        mapaProductos.set(producto.productId, producto);

        const col = document.createElement('div');
        col.className = 'col';

        const precio = producto.unitPrice != null ? `$${parseFloat(producto.unitPrice).toFixed(2)}` : '$0.00';
        const estadoBadge = producto.discontinued
            ? '<span class="badge badge-descontinuado">Descontinuado</span>'
            : '';

        col.innerHTML = `
            <div class="card h-100 card-producto shadow-sm">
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
                        <i class="bi bi-archive me-1"></i>Existencia: ${producto.unitsInStock ?? 0}
                    </p>
                    <div class="mt-auto d-flex justify-content-between align-items-center pt-2 border-top">
                        <span class="fs-5 fw-bold precio-producto">${precio}</span>
                        <button type="button" class="btn btn-outline-primary btn-sm" onclick="verDetalleProducto(${producto.productId})">
                            <i class="bi bi-eye me-1"></i>Ver detalles
                        </button>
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
        const respuesta = await fetch(`${API_BASE_URL}/api/Products/${id}`, {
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
                    <strong>${producto.unitsInStock ?? 0}</strong>
                </li>
                <li class="list-group-item d-flex justify-content-between">
                    <span class="text-secondary">Unidades en pedido</span>
                    <strong>${producto.unitsOnOrder ?? 0}</strong>
                </li>
                <li class="list-group-item d-flex justify-content-between">
                    <span class="text-secondary">Nivel de reorden</span>
                    <strong>${producto.reorderLevel ?? 0}</strong>
                </li>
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

// Inicializa sesión, modal y carga la primera página del catálogo
document.addEventListener('DOMContentLoaded', async () => {
    modalDetalleInstance = new bootstrap.Modal(document.getElementById('modalDetalle'));
    inicializarLogout();

    const sesionValida = await verificarSesion();
    if (sesionValida) {
        cargarNombreUsuario();
        cargarSiguientePagina();
    }
});
