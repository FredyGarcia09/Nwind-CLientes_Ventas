let tablaProductos = null;
let modalProductoInstance = null;
let modalEliminarInstance = null;

const formProducto = document.querySelector('#frmProducto');
const modalProductoElement = document.getElementById('modalProducto');
const modalEliminarElement = document.getElementById('modalEliminar');

// Muestra una alerta temporal en la parte superior
function mostrarAlerta(mensaje, tipo = 'success') {
    const contenedor = document.getElementById('contenedorAlertas');
    if (!contenedor) return;

    contenedor.innerHTML = '';

    const alerta = document.createElement('div');
    alerta.className = `alert alert-${tipo} alert-dismissible fade show shadow-sm`;
    alerta.setAttribute('role', 'alert');

    const texto = document.createElement('span');
    texto.textContent = String(mensaje ?? '');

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

// Escapa caracteres HTML para usar texto de forma segura en atributos
function escapeHtml(texto) {
    if (!texto) return '';
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/'/g, '&#39;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// Carga las categorías usando promesas encadenadas
function cargarCategorias(callback) {
    return fetch(`${API_BASE_URL}/api/Categories`, {
        credentials: 'include'
    })
        .then(respuesta => {
            if (respuesta.status === 401 || respuesta.status === 403) {
                window.location.href = 'login.html';
                return null;
            }
            if (!respuesta.ok) {
                throw new Error(`HTTP ${respuesta.status}`);
            }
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

            if (typeof callback === 'function') {
                callback();
            }
        })
        .catch(error => {
            console.error('Error al cargar las categorías:', error);
            if (typeof callback === 'function') {
                callback();
            }
        });
}

// Carga los proveedores y ejecuta un callback al finalizar
function cargarProveedores(callback) {
    fetch(`${API_BASE_URL}/api/Suppliers`, {
        credentials: 'include'
    })
        .then(respuesta => {
            if (respuesta.status === 401 || respuesta.status === 403) {
                window.location.href = 'login.html';
                return null;
            }
            if (!respuesta.ok) {
                throw new Error(`HTTP ${respuesta.status}`);
            }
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

            if (typeof callback === 'function') {
                callback();
            }
        })
        .catch(error => {
            console.error('Error al cargar los proveedores:', error);
            if (typeof callback === 'function') {
                callback();
            }
        });
}

// Carga la lista de productos en la tabla
async function cargarProductos() {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/api/Products`, {
            credentials: 'include'
        });

        if (respuesta.status === 401 || respuesta.status === 403) {
            window.location.href = 'login.html';
            return;
        }

        if (!respuesta.ok) {
            throw new Error(`HTTP ${respuesta.status}`);
        }

        const data = await respuesta.json();

        if (tablaProductos) {
            tablaProductos.clear();
            tablaProductos.rows.add(data);
            tablaProductos.draw();
        } else {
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
                    { title: 'ID', data: 'productId', width: '5%' },
                    { title: 'Producto', data: 'productName' },
                    { title: 'Proveedor', data: 'supplier' },
                    { title: 'Categoría', data: 'category' },
                    {
                        title: 'Precio',
                        data: 'unitPrice',
                        render: function (data) {
                            return data != null ? `$${parseFloat(data).toFixed(2)}` : '$0.00';
                        }
                    },
                    {
                        title: 'Existencia',
                        data: 'unitsInStock',
                        render: function (data) {
                            return data ?? 0;
                        }
                    },
                    {
                        title: 'Estado',
                        data: 'discontinued',
                        render: function (data) {
                            return data
                                ? '<span class="badge badge-descontinuado">Descontinuado</span>'
                                : '<span class="badge badge-activo">Activo</span>';
                        }
                    },
                    {
                        title: 'Acciones',
                        data: null,
                        orderable: false,
                        render: function (data, type, row) {
                            return `
                                <div class="btn-group btn-group-sm" role="group">
                                    <button type="button" class="btn btn-outline-primary" onclick="abrirModalEditar(${row.productId})" title="Editar">
                                        <i class="bi bi-pencil-square"></i>
                                    </button>
                                    <button type="button" class="btn btn-outline-danger" onclick="abrirModalEliminar(${row.productId}, ${escapeHtml(JSON.stringify(row.productName ?? ''))})" title="Eliminar">
                                        <i class="bi bi-trash"></i>
                                    </button>
                                </div>
                            `;
                        }
                    }
                ]
            });
        }
    } catch (error) {
        console.error('Error al cargar productos:', error);
        mostrarAlerta('No se pudieron cargar los productos.', 'danger');
    }
}

// Abre el modal vacío para registrar un producto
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

// Obtiene un producto por ID devolviendo una promesa explícita
function obtenerProductoPromesa(id) {
    return new Promise((resolve, reject) => {
        fetch(`${API_BASE_URL}/api/Products/${id}`, {
            credentials: 'include'
        })
            .then(respuesta => {
                if (respuesta.status === 401 || respuesta.status === 403) {
                    window.location.href = 'login.html';
                    reject(new Error('Sesión no válida'));
                    return null;
                }
                if (!respuesta.ok) {
                    reject(new Error('No se encontró el producto a editar.'));
                    return null;
                }
                return respuesta.json();
            })
            .then(producto => {
                if (producto) resolve(producto);
            })
            .catch(error => reject(error));
    });
}

// Carga un producto por ID y abre el modal para editarlo
function abrirModalEditar(id) {
    obtenerProductoPromesa(id)
        .then(producto => {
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
        })
        .catch(error => {
            console.error('Error al obtener el producto:', error);
            mostrarAlerta(error.message || 'Error al cargar la información del producto.', 'danger');
        });
}

// Guarda un producto nuevo o actualiza el existente con fetch async/await
if (formProducto) {
    formProducto.addEventListener('submit', async (event) => {
        event.preventDefault();

        if (!formProducto.checkValidity()) {
            event.stopPropagation();
            formProducto.classList.add('was-validated');
            return;
        }

        const btnGuardar = document.getElementById('btnGuardar');
        const textoOriginal = btnGuardar.innerHTML;
        btnGuardar.disabled = true;
        btnGuardar.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Guardando...';

        const idValor = document.getElementById('ProductId').value;
        const esEdicion = Boolean(idValor);

        const datosProducto = {
            productName: document.getElementById('ProductName').value.trim(),
            supplierId: document.getElementById('SupplierId').value ? parseInt(document.getElementById('SupplierId').value, 10) : null,
            categoryId: document.getElementById('CategoryId').value ? parseInt(document.getElementById('CategoryId').value, 10) : null,
            quantityPerUnit: document.getElementById('QuantityPerUnit').value.trim() || null,
            unitPrice: document.getElementById('UnitPrice').value !== '' ? parseFloat(document.getElementById('UnitPrice').value) : null,
            unitsInStock: document.getElementById('UnitsInStock').value !== '' ? parseInt(document.getElementById('UnitsInStock').value, 10) : null,
            unitsOnOrder: document.getElementById('UnitsOnOrder').value !== '' ? parseInt(document.getElementById('UnitsOnOrder').value, 10) : null,
            reorderLevel: document.getElementById('ReorderLevel').value !== '' ? parseInt(document.getElementById('ReorderLevel').value, 10) : null,
            discontinued: document.getElementById('Discontinued').checked
        };

        const url = esEdicion
            ? `${API_BASE_URL}/api/Products/${idValor}`
            : `${API_BASE_URL}/api/Products`;

        if (esEdicion) {
            datosProducto.productId = parseInt(idValor, 10);
        }

        try {
            const respuesta = await fetch(url, {
                method: esEdicion ? 'PUT' : 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify(datosProducto)
            });

            if (respuesta.status === 401 || respuesta.status === 403) {
                window.location.href = 'login.html';
                return;
            }

            if (respuesta.ok) {
                modalProductoInstance.hide();
                mostrarAlerta(esEdicion ? 'Producto actualizado exitosamente.' : 'Producto registrado exitosamente.', 'success');
                cargarProductos();
            } else {
                mostrarAlerta('Ocurrió un error al procesar la solicitud.', 'danger');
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

// Limpia el formulario manteniendo el ID en caso de edición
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

// Abre el modal de confirmación para eliminar
function abrirModalEliminar(id, nombre) {
    document.getElementById('eliminarProductId').value = id;
    document.getElementById('eliminarProductName').textContent = nombre;
    modalEliminarInstance.show();
}

// Elimina el producto seleccionado mediante AJAX (XMLHttpRequest)
const btnConfirmarEliminar = document.getElementById('btnConfirmarEliminar');
if (btnConfirmarEliminar) {
    btnConfirmarEliminar.addEventListener('click', () => {
        const id = document.getElementById('eliminarProductId').value;
        if (!id) return;

        const textoOriginal = btnConfirmarEliminar.innerHTML;
        btnConfirmarEliminar.disabled = true;
        btnConfirmarEliminar.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Eliminando...';

        const xhr = new XMLHttpRequest();
        xhr.open('DELETE', `${API_BASE_URL}/api/Products/${id}`);
        xhr.withCredentials = true;

        xhr.onload = function () {
            modalEliminarInstance.hide();

            if (xhr.status === 401 || xhr.status === 403) {
                window.location.href = 'login.html';
                return;
            }

            if (xhr.status >= 200 && xhr.status < 300) {
                mostrarAlerta('Producto eliminado correctamente.', 'success');
                cargarProductos();
            } else if (xhr.status === 400) {
                let errorData = {};
                try {
                    errorData = JSON.parse(xhr.responseText || '{}');
                } catch {
                    errorData = {};
                }
                mostrarAlerta(errorData.message || errorData.mensaje || 'No se puede eliminar el producto.', 'warning');
            } else {
                mostrarAlerta('Error al eliminar el producto.', 'danger');
            }
        };

        xhr.onerror = function () {
            modalEliminarInstance.hide();
            mostrarAlerta('Error de conexión al eliminar el producto.', 'danger');
        };

        xhr.onloadend = function () {
            btnConfirmarEliminar.disabled = false;
            btnConfirmarEliminar.innerHTML = textoOriginal;
        };

        xhr.send();
    });
}

// Inicializa modales, eventos y carga inicial en cadena con callbacks
document.addEventListener('DOMContentLoaded', async () => {
    modalProductoInstance = new bootstrap.Modal(modalProductoElement);
    modalEliminarInstance = new bootstrap.Modal(modalEliminarElement);

    const btnNuevo = document.getElementById('btnNuevoProducto');
    if (btnNuevo) {
        btnNuevo.addEventListener('click', abrirModalNuevo);
    }

    inicializarLogout();

    const sesionValida = await verificarSesion();
    if (sesionValida) {
        cargarNombreUsuario();
        cargarProveedores(() => cargarCategorias(() => cargarProductos()));
    }
});
