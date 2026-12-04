let tablaProductos = null;
let modalProductoInstance = null;
let modalEstadoInstance = null;

const mapaProductos = new Map();
const ROLES_GESTION = ['Empleado', 'Administrador'];

const contenidoPrincipal = document.getElementById('contenidoPrincipal');
const avisoAcceso = document.getElementById('avisoAcceso');
const textoAvisoAcceso = document.getElementById('textoAvisoAcceso');
const formProducto = document.querySelector('#frmProducto');
const modalProductoElement = document.getElementById('modalProducto');
const modalEstadoElement = document.getElementById('modalEstadoProducto');
const tablaElement = document.getElementById('listaProductos');

// Construye la alerta con textContent para evitar XSS si el mensaje trae HTML
function mostrarAlerta(mensaje, tipo = 'success') {
    const contenedor = document.getElementById('contenedorAlertas');
    if (!contenedor) return;

    contenedor.innerHTML = '';

    const alerta = document.createElement('div');
    alerta.className = `alert alert-${tipo} alert-dismissible fade show shadow-sm`;
    alerta.setAttribute('role', 'alert');

    const texto = document.createElement('span');
    texto.textContent = mensaje;

    const btnCerrar = document.createElement('button');
    btnCerrar.type = 'button';
    btnCerrar.className = 'btn-close';
    btnCerrar.setAttribute('data-bs-dismiss', 'alert');
    btnCerrar.setAttribute('aria-label', 'Close');

    alerta.appendChild(texto);
    alerta.appendChild(btnCerrar);
    contenedor.appendChild(alerta);

    setTimeout(() => {
        if (alerta.isConnected) {
            const bsAlert = bootstrap.Alert.getOrCreateInstance(alerta);
            bsAlert.close();
        }
    }, 5000);
}

// Escapa caracteres HTML al renderizar celdas en DataTables
function escapeHtml(texto) {
    if (texto === null || texto === undefined) return '';
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/'/g, '&#39;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function manejarRespuestaSinAcceso(status) {
    if (status === 401) {
        window.location.href = 'login.html';
        return true;
    }

    if (status === 403) {
        redirigirSinPermiso('No tienes permisos para acceder a la gestión de productos.');
        return true;
    }

    return false;
}

function redirigirSinPermiso(mensaje) {
    if (contenidoPrincipal) contenidoPrincipal.classList.add('d-none');
    if (avisoAcceso) avisoAcceso.classList.remove('d-none');
    if (textoAvisoAcceso) textoAvisoAcceso.textContent = mensaje;

    setTimeout(() => {
        window.location.href = 'catalogo.html';
    }, 1200);
}

async function extraerMensajeError(respuesta, fallback) {
    try {
        const texto = await respuesta.text();
        if (!texto) return fallback;

        const data = JSON.parse(texto);
        if (data.mensaje) return data.mensaje;
        if (data.message) return data.message;

        if (data.errors && typeof data.errors === 'object') {
            const primerCampo = Object.values(data.errors).find(v => Array.isArray(v) && v.length > 0);
            if (primerCampo) return primerCampo[0];
        }
    } catch {
        // Si la respuesta no es JSON válido, se usa el mensaje genérico
    }

    return fallback;
}

function extraerMensajeErrorXhr(xhr, fallback) {
    try {
        if (!xhr.responseText) return fallback;
        const data = JSON.parse(xhr.responseText);
        return data.mensaje || data.message || fallback;
    } catch {
        return fallback;
    }
}

// Verifica sesión y rol antes de mostrar la pantalla para proteger el acceso por URL
async function verificarAccesoGestion() {
    if (typeof verificarAccesoPorRol === 'function') {
        return await verificarAccesoPorRol(ROLES_GESTION, 'catalogo.html');
    }

    try {
        const respuesta = await fetch(`${API_BASE_URL}/auth/GoogleOAuth/response`, {
            credentials: 'include'
        });

        if (manejarRespuestaSinAcceso(respuesta.status)) {
            return false;
        }

        if (!respuesta.ok) {
            window.location.href = 'login.html';
            return false;
        }

        const data = await respuesta.json();
        const rol = data.rol || data.role;

        if (rol && !ROLES_GESTION.includes(rol)) {
            redirigirSinPermiso('Esta sección es exclusiva para empleados y administradores.');
            return false;
        }

        return true;
    } catch (error) {
        console.error('Error al verificar acceso:', error);
        window.location.href = 'login.html';
        return false;
    }
}

function cargarCategorias(callback) {
    return fetch(`${API_BASE_URL}/api/Categories`, {
        credentials: 'include'
    })
        .then(respuesta => {
            if (manejarRespuestaSinAcceso(respuesta.status)) return null;
            if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
            return respuesta.json();
        })
        .then(categorias => {
            if (!categorias) return;
            const selectCategoria = document.getElementById('CategoryId');
            selectCategoria.innerHTML = '<option value="" selected>Selecciona una categoría...</option>';

            categorias.forEach(cat => {
                const option = document.createElement('option');
                option.value = cat.categoryId;
                option.textContent = cat.categoryName;
                selectCategoria.appendChild(option);
            });

            if (typeof callback === 'function') callback();
        })
        .catch(error => {
            console.error('Error al cargar las categorías:', error);
            mostrarAlerta('No se pudieron cargar las categorías.', 'danger');
        });
}

function cargarProveedores(callback) {
    fetch(`${API_BASE_URL}/api/Suppliers`, {
        credentials: 'include'
    })
        .then(respuesta => {
            if (manejarRespuestaSinAcceso(respuesta.status)) return null;
            if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
            return respuesta.json();
        })
        .then(proveedores => {
            if (!proveedores) return;
            const selectProveedor = document.getElementById('SupplierId');
            selectProveedor.innerHTML = '<option value="" selected>Selecciona un proveedor...</option>';

            proveedores.forEach(prov => {
                const option = document.createElement('option');
                option.value = prov.supplierId;
                option.textContent = prov.companyName;
                selectProveedor.appendChild(option);
            });

            if (typeof callback === 'function') callback();
        })
        .catch(error => {
            console.error('Error al cargar los proveedores:', error);
            mostrarAlerta('No se pudieron cargar los proveedores.', 'danger');
        });
}

async function cargarProductos() {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/api/Products`, {
            credentials: 'include'
        });

        if (manejarRespuestaSinAcceso(respuesta.status)) {
            return;
        }

        if (!respuesta.ok) {
            const mensaje = await extraerMensajeError(respuesta, 'No se pudieron cargar los productos.');
            mostrarAlerta(mensaje, 'danger');
            return;
        }

        const data = await respuesta.json();
        mapaProductos.clear();
        data.forEach(item => mapaProductos.set(item.productId, item));

        if (contenidoPrincipal) {
            contenidoPrincipal.classList.remove('d-none');
        }

        if (tablaProductos) {
            tablaProductos.clear();
            tablaProductos.rows.add(data);
            tablaProductos.draw();
            return;
        }

        tablaProductos = new DataTable('#listaProductos', {
            data: data,
            language: {
                search: "Buscar:",
                lengthMenu: "Mostrar _MENU_ productos",
                info: "Mostrando _START_ a _END_ de _TOTAL_ productos",
                infoEmpty: "No hay productos disponibles",
                infoFiltered: "(filtrado de _MAX_ registros totales)",
                zeroRecords: "No se encontraron productos coincidentes",
                paginate: {
                    first: "Primero",
                    last: "Último",
                    next: "Siguiente",
                    previous: "Anterior"
                }
            },
            columns: [
                {
                    title: 'ID',
                    data: 'productId',
                    width: '5%',
                    render: valor => Number(valor) || 0
                },
                {
                    title: 'Producto',
                    data: 'productName',
                    render: valor => escapeHtml(valor)
                },
                {
                    title: 'Proveedor',
                    data: 'supplier',
                    render: valor => escapeHtml(valor)
                },
                {
                    title: 'Categoría',
                    data: 'category',
                    render: valor => escapeHtml(valor)
                },
                {
                    title: 'Precio',
                    data: 'unitPrice',
                    render: valor => valor != null ? `$${parseFloat(valor).toFixed(2)}` : '$0.00'
                },
                {
                    title: 'Existencia',
                    data: 'unitsInStock',
                    render: valor => Number(valor ?? 0)
                },
                {
                    title: 'Estado',
                    data: 'discontinued',
                    render: valor => valor
                        ? '<span class="badge badge-descontinuado">Descontinuado</span>'
                        : '<span class="badge badge-activo">Activo</span>'
                },
                {
                    title: 'Acciones',
                    data: null,
                    orderable: false,
                    render: (data, type, row) => {
                        const id = Number(row.productId);
                        const botonEstado = row.discontinued
                            ? `<button type="button" class="btn btn-outline-success btn-estado-producto" data-id="${id}" title="Reactivar">
                                   <i class="bi bi-arrow-counterclockwise"></i>
                               </button>`
                            : `<button type="button" class="btn btn-outline-danger btn-estado-producto" data-id="${id}" title="Descontinuar">
                                   <i class="bi bi-slash-circle"></i>
                               </button>`;

                        return `
                            <div class="btn-group btn-group-sm" role="group">
                                <button type="button" class="btn btn-outline-primary btn-editar-producto" data-id="${id}" title="Editar">
                                    <i class="bi bi-pencil-square"></i>
                                </button>
                                ${botonEstado}
                            </div>
                        `;
                    }
                }
            ]
        });
    } catch (error) {
        console.error('Error al cargar productos:', error);
        mostrarAlerta('No se pudieron cargar los productos.', 'danger');
    }
}

function abrirModalNuevo() {
    formProducto.reset();
    formProducto.classList.remove('was-validated');
    document.getElementById('ProductId').value = '';
    document.getElementById('SupplierId').value = '';
    document.getElementById('CategoryId').value = '';
    document.getElementById('Discontinued').checked = false;
    document.getElementById('modalProductoTitulo').textContent = 'Registrar Producto';
    modalProductoInstance.show();
}

async function abrirModalEditar(id) {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/api/Products/${id}`, {
            credentials: 'include'
        });

        if (manejarRespuestaSinAcceso(respuesta.status)) {
            return;
        }

        if (!respuesta.ok) {
            const mensaje = await extraerMensajeError(respuesta, 'No se encontró el producto a editar.');
            mostrarAlerta(mensaje, 'danger');
            return;
        }

        const producto = await respuesta.json();
        formProducto.reset();
        formProducto.classList.remove('was-validated');

        document.getElementById('ProductId').value = producto.productId;
        document.getElementById('ProductName').value = producto.productName ?? '';
        document.getElementById('SupplierId').value = producto.supplierId ?? '';
        document.getElementById('CategoryId').value = producto.categoryId ?? '';
        document.getElementById('QuantityPerUnit').value = producto.quantityPerUnit ?? '';
        document.getElementById('UnitPrice').value = producto.unitPrice ?? '';
        document.getElementById('UnitsInStock').value = producto.unitsInStock ?? '';
        document.getElementById('UnitsOnOrder').value = producto.unitsOnOrder ?? '';
        document.getElementById('ReorderLevel').value = producto.reorderLevel ?? '';
        document.getElementById('Discontinued').checked = Boolean(producto.discontinued);

        document.getElementById('modalProductoTitulo').textContent = 'Editar Producto';
        modalProductoInstance.show();
    } catch (error) {
        console.error('Error al obtener el producto:', error);
        mostrarAlerta('Error al cargar la información del producto.', 'danger');
    }
}

function textoTieneContenidoPeligroso(texto) {
    if (!texto) return false;
    if (/[<>]/.test(texto)) return true;
    if (/\bon\w+\s*=|javascript\s*:/i.test(texto)) return true;
    if (/[\uD800-\uDFFF]/.test(texto)) return true;
    return false;
}

function validarDatosProducto(datos) {
    if (!datos.productName || datos.productName.length < 3 || datos.productName.length > 40) {
        return 'El nombre del producto debe tener entre 3 y 40 caracteres.';
    }

    if (textoTieneContenidoPeligroso(datos.productName)) {
        return 'El nombre del producto contiene caracteres o símbolos no permitidos.';
    }

    if (datos.quantityPerUnit) {
        if (datos.quantityPerUnit.length > 20) {
            return 'La cantidad por unidad no puede superar los 20 caracteres.';
        }
        if (textoTieneContenidoPeligroso(datos.quantityPerUnit)) {
            return 'La cantidad por unidad contiene caracteres o símbolos no permitidos.';
        }
    }

    if (datos.unitPrice !== null && (!Number.isFinite(datos.unitPrice) || datos.unitPrice < 0)) {
        return 'El precio unitario debe ser mayor o igual a 0.';
    }

    if (datos.unitsInStock !== null && (!Number.isInteger(datos.unitsInStock) || datos.unitsInStock < 0)) {
        return 'Las unidades en stock deben ser un número entero mayor o igual a 0.';
    }

    if (datos.unitsOnOrder !== null && (!Number.isInteger(datos.unitsOnOrder) || datos.unitsOnOrder < 0)) {
        return 'Las unidades en pedido deben ser un número entero mayor o igual a 0.';
    }

    if (datos.reorderLevel !== null && (!Number.isInteger(datos.reorderLevel) || datos.reorderLevel < 0)) {
        return 'El nivel de reorden debe ser un número entero mayor o igual a 0.';
    }

    return null;
}

function leerEnteroOpcional(id) {
    const valor = document.getElementById(id).value.trim();
    if (valor === '') return null;
    const numero = Number(valor);
    return Number.isInteger(numero) ? numero : NaN;
}

function leerDecimalOpcional(id) {
    const valor = document.getElementById(id).value.trim();
    if (valor === '') return null;
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : NaN;
}

if (formProducto) {
    formProducto.addEventListener('submit', async (event) => {
        event.preventDefault();

        const nombreInput = document.getElementById('ProductName');
        nombreInput.value = nombreInput.value.trim();

        if (!formProducto.checkValidity()) {
            event.stopPropagation();
            formProducto.classList.add('was-validated');
            return;
        }

        const datosProducto = {
            productName: nombreInput.value,
            supplierId: leerEnteroOpcional('SupplierId'),
            categoryId: leerEnteroOpcional('CategoryId'),
            quantityPerUnit: document.getElementById('QuantityPerUnit').value.trim() || null,
            unitPrice: leerDecimalOpcional('UnitPrice'),
            unitsInStock: leerEnteroOpcional('UnitsInStock'),
            unitsOnOrder: leerEnteroOpcional('UnitsOnOrder'),
            reorderLevel: leerEnteroOpcional('ReorderLevel'),
            discontinued: document.getElementById('Discontinued').checked
        };

        const errorValidacion = validarDatosProducto(datosProducto);
        if (errorValidacion) {
            mostrarAlerta(errorValidacion, 'warning');
            return;
        }

        const btnGuardar = document.getElementById('btnGuardar');
        const textoOriginal = btnGuardar.innerHTML;
        btnGuardar.disabled = true;
        btnGuardar.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';

        const idValor = document.getElementById('ProductId').value;
        const esEdicion = Boolean(idValor);
        const url = esEdicion
            ? `${API_BASE_URL}/api/Products/${idValor}`
            : `${API_BASE_URL}/api/Products`;

        try {
            const respuesta = await fetch(url, {
                method: esEdicion ? 'PUT' : 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify(datosProducto)
            });

            if (manejarRespuestaSinAcceso(respuesta.status)) {
                return;
            }

            if (respuesta.ok) {
                modalProductoInstance.hide();
                const mensajeOk = await extraerMensajeError(
                    respuesta,
                    esEdicion ? 'Producto actualizado exitosamente.' : 'Producto registrado exitosamente.'
                );
                mostrarAlerta(mensajeOk, 'success');
                cargarProductos();
            } else {
                const mensajeError = await extraerMensajeError(respuesta, 'Ocurrió un error al procesar la solicitud.');
                mostrarAlerta(mensajeError, respuesta.status === 409 ? 'warning' : 'danger');
            }
        } catch (error) {
            console.error('Error al guardar el producto:', error);
            mostrarAlerta('Error de conexión con el servidor.', 'danger');
        } finally {
            btnGuardar.disabled = false;
            btnGuardar.innerHTML = textoOriginal;
        }
    });
}

const btnLimpiar = document.getElementById('btnLimpiar');
if (btnLimpiar) {
    btnLimpiar.addEventListener('click', () => {
        const idActual = document.getElementById('ProductId').value;
        formProducto.reset();
        formProducto.classList.remove('was-validated');
        document.getElementById('ProductId').value = idActual;
        document.getElementById('SupplierId').value = '';
        document.getElementById('CategoryId').value = '';
        document.getElementById('Discontinued').checked = false;
    });
}

function abrirModalCambioEstado(producto) {
    const descontinuar = !producto.discontinued;
    document.getElementById('estadoProductId').value = producto.productId;
    document.getElementById('estadoDescontinuar').value = String(descontinuar);

    const titulo = document.getElementById('modalEstadoTitulo');
    const pregunta = document.getElementById('estadoPregunta');
    const btnConfirmar = document.getElementById('btnConfirmarEstado');

    titulo.className = descontinuar ? 'modal-title text-danger' : 'modal-title text-success';
    titulo.textContent = descontinuar ? 'Descontinuar producto' : 'Reactivar producto';

    pregunta.textContent = '';
    pregunta.append(
        descontinuar
            ? '¿Deseas descontinuar el producto '
            : '¿Deseas reactivar el producto '
    );
    const negrita = document.createElement('strong');
    negrita.textContent = producto.productName;
    pregunta.appendChild(negrita);
    pregunta.append('?');

    btnConfirmar.className = descontinuar ? 'btn btn-danger' : 'btn btn-success';
    btnConfirmar.textContent = descontinuar ? 'Descontinuar' : 'Reactivar';

    modalEstadoInstance.show();
}

// Delegación de eventos en la tabla para evitar inyección en atributos onclick
if (tablaElement) {
    tablaElement.addEventListener('click', (event) => {
        const btnEditar = event.target.closest('.btn-editar-producto');
        if (btnEditar) {
            const id = Number(btnEditar.dataset.id);
            if (id > 0) abrirModalEditar(id);
            return;
        }

        const btnEstado = event.target.closest('.btn-estado-producto');
        if (btnEstado) {
            const id = Number(btnEstado.dataset.id);
            const producto = mapaProductos.get(id);
            if (producto) abrirModalCambioEstado(producto);
        }
    });
}

const btnConfirmarEstado = document.getElementById('btnConfirmarEstado');
if (btnConfirmarEstado) {
    btnConfirmarEstado.addEventListener('click', () => {
        const id = document.getElementById('estadoProductId').value;
        const descontinuar = document.getElementById('estadoDescontinuar').value === 'true';
        if (!id) return;

        const textoOriginal = btnConfirmarEstado.textContent;
        btnConfirmarEstado.disabled = true;
        btnConfirmarEstado.textContent = 'Procesando...';

        const xhr = new XMLHttpRequest();
        const metodo = descontinuar ? 'DELETE' : 'PATCH';
        const url = descontinuar
            ? `${API_BASE_URL}/api/Products/${id}`
            : `${API_BASE_URL}/api/Products/${id}/reactivar`;

        xhr.open(metodo, url);
        xhr.withCredentials = true;

        xhr.onload = function () {
            modalEstadoInstance.hide();

            if (manejarRespuestaSinAcceso(xhr.status)) {
                return;
            }

            if (xhr.status >= 200 && xhr.status < 300) {
                const msg = extraerMensajeErrorXhr(
                    xhr,
                    descontinuar ? 'Producto descontinuado correctamente.' : 'Producto reactivado correctamente.'
                );
                mostrarAlerta(msg, 'success');
                cargarProductos();
            } else {
                const msgError = extraerMensajeErrorXhr(xhr, 'No se pudo actualizar el estado del producto.');
                mostrarAlerta(msgError, xhr.status === 400 ? 'warning' : 'danger');
            }
        };

        xhr.onerror = function () {
            modalEstadoInstance.hide();
            mostrarAlerta('Error de conexión al actualizar el estado del producto.', 'danger');
        };

        xhr.onloadend = function () {
            btnConfirmarEstado.disabled = false;
            btnConfirmarEstado.textContent = textoOriginal;
        };

        xhr.send();
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    modalProductoInstance = new bootstrap.Modal(modalProductoElement);
    modalEstadoInstance = new bootstrap.Modal(modalEstadoElement);

    const btnNuevo = document.getElementById('btnNuevoProducto');
    if (btnNuevo) {
        btnNuevo.addEventListener('click', abrirModalNuevo);
    }

    inicializarLogout();

    const autorizado = await verificarAccesoGestion();
    if (autorizado) {
        cargarNombreUsuario();
        cargarProveedores(() => cargarCategorias(() => cargarProductos()));
    }
});
