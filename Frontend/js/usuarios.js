let listaUsuarios = [];
const mapaUsuarios = new Map();
let tablaUsuarios = null;
let adminEnSesionId = null;

let modalEmpleadoInstance = null;
let modalEstadoInstance = null;

let parContrasenaEmpleado = null;

const contenidoProtegido = document.getElementById('contenidoProtegido');

const frmEmpleado = document.getElementById('frmEmpleado');
const selectEmpRol = document.getElementById('EmpRol');

function obtenerFechaHoyLocal() {
    const ahora = new Date();
    return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
}

function formatearFechaIso(fecha) {
    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, '0');
    const d = String(fecha.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function parsearFechaLocal(valor) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return null;
    const [anio, mes, dia] = valor.split('-').map(Number);
    const fecha = new Date(anio, mes - 1, dia);
    if (fecha.getFullYear() !== anio || fecha.getMonth() !== mes - 1 || fecha.getDate() !== dia) {
        return null;
    }
    return fecha;
}

const REGLAS_EMPLEADO = [
    {
        id: 'EmpFirstName',
        etiqueta: 'Nombre',
        requerido: true,
        min: 2,
        max: 10,
        patron: PATRONES_VALIDACION.nombrePersona,
        mensajeRequerido: 'El nombre es obligatorio.',
        mensajeLongitud: 'Ingresa un nombre válido que empiece con una letra (máx. 10 caracteres, sin emojis).',
        mensajePatron: 'Ingresa un nombre válido que empiece con una letra (máx. 10 caracteres, sin emojis).'
    },
    {
        id: 'EmpLastName',
        etiqueta: 'Apellido',
        requerido: true,
        min: 2,
        max: 20,
        patron: PATRONES_VALIDACION.nombrePersona,
        mensajeRequerido: 'El apellido es obligatorio.',
        mensajeLongitud: 'Ingresa un apellido válido que empiece con una letra (máx. 20 caracteres, sin emojis).',
        mensajePatron: 'Ingresa un apellido válido que empiece con una letra (máx. 20 caracteres, sin emojis).'
    },
    {
        id: 'EmpEmail',
        etiqueta: 'Correo electrónico',
        requerido: true,
        min: 6,
        max: 100,
        patron: PATRONES_VALIDACION.email,
        mensajeRequerido: 'El correo electrónico es obligatorio.',
        mensajeLongitud: 'Ingresa un correo electrónico válido, por ejemplo: nombre@correo.com (entre 6 y 100 caracteres, sin espacios ni acentos).',
        mensajePatron: 'Ingresa un correo electrónico válido, por ejemplo: nombre@correo.com (entre 6 y 100 caracteres, sin espacios ni acentos).'
    },
    {
        id: 'EmpTitle',
        etiqueta: 'Puesto',
        requerido: false,
        min: 0,
        max: 30,
        patron: PATRONES_VALIDACION.cargoPuesto,
        mensajeLongitud: 'El puesto no puede tener más de 30 caracteres.',
        mensajePatron: 'Ingresa un texto válido que empiece con una letra (por ejemplo: Gerente de Ventas o Lic.).'
    },
    {
        id: 'EmpTitleOfCourtesy',
        etiqueta: 'Cortesía',
        requerido: false,
        min: 0,
        max: 25,
        patron: PATRONES_VALIDACION.cargoPuesto,
        mensajeLongitud: 'El tratamiento de cortesía no puede tener más de 25 caracteres.',
        mensajePatron: 'Ingresa un texto válido que empiece con una letra (por ejemplo: Gerente de Ventas o Lic.).'
    },
    {
        id: 'EmpBirthDate',
        etiqueta: 'Fecha de nacimiento',
        requerido: false,
        validadorExtra: valor => {
            const fecha = parsearFechaLocal(valor);
            if (!fecha || fecha.getFullYear() < 1900) {
                return 'Selecciona una fecha de nacimiento válida (el empleado debe ser mayor de 18 años).';
            }
            const hoy = obtenerFechaHoyLocal();
            if (fecha >= hoy) {
                return 'Selecciona una fecha de nacimiento válida (el empleado debe ser mayor de 18 años).';
            }
            const limite18 = new Date(hoy.getFullYear() - 18, hoy.getMonth(), hoy.getDate());
            if (fecha > limite18) {
                return 'Selecciona una fecha de nacimiento válida (el empleado debe ser mayor de 18 años).';
            }
            return null;
        }
    },
    {
        id: 'EmpHireDate',
        etiqueta: 'Fecha de contratación',
        requerido: false,
        validadorExtra: valor => {
            const fecha = parsearFechaLocal(valor);
            if (!fecha || fecha.getFullYear() < 1900) {
                return 'Selecciona una fecha de contratación válida (debe ser posterior a la fecha de nacimiento).';
            }
            const hoy = obtenerFechaHoyLocal();
            const limiteFuturo = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 30);
            if (fecha > limiteFuturo) {
                return 'Selecciona una fecha de contratación válida (debe ser posterior a la fecha de nacimiento).';
            }
            const birthVal = document.getElementById('EmpBirthDate').value;
            if (birthVal) {
                const fechaNac = parsearFechaLocal(birthVal);
                if (fechaNac && fecha <= fechaNac) {
                    return 'Selecciona una fecha de contratación válida (debe ser posterior a la fecha de nacimiento).';
                }
            }
            return null;
        }
    },
    {
        id: 'EmpHomePhone',
        etiqueta: 'Teléfono',
        requerido: false,
        min: 10,
        max: 10,
        patron: PATRONES_VALIDACION.telefono10Digitos,
        mensajeLongitud: 'El teléfono debe tener exactamente 10 números, sin espacios ni letras (ejemplo: 4151234567).',
        mensajePatron: 'El teléfono debe tener exactamente 10 números, sin espacios ni letras (ejemplo: 4151234567).'
    },
    {
        id: 'EmpAddress',
        etiqueta: 'Dirección',
        requerido: false,
        min: 0,
        max: 60,
        patron: PATRONES_VALIDACION.direccion,
        mensajeLongitud: 'La dirección no puede tener más de 60 caracteres.',
        mensajePatron: 'Ingresa una dirección válida con el nombre de la calle y, si agregas #, escribe solo números después (ejemplo: Av. Hidalgo #120).'
    },
    {
        id: 'EmpCity',
        etiqueta: 'Ciudad',
        requerido: false,
        min: 0,
        max: 15,
        patron: PATRONES_VALIDACION.ubicacionSinNumeros,
        mensajeLongitud: 'La ciudad no puede tener más de 15 caracteres.',
        mensajePatron: 'Ingresa un nombre válido usando solo letras, espacios o puntos, sin números (ejemplo: San Miguel).'
    },
    {
        id: 'EmpRegion',
        etiqueta: 'Región',
        requerido: false,
        min: 0,
        max: 15,
        patron: PATRONES_VALIDACION.ubicacionSinNumeros,
        mensajeLongitud: 'La región o estado no puede tener más de 15 caracteres.',
        mensajePatron: 'Ingresa un nombre válido usando solo letras, espacios o puntos, sin números (ejemplo: San Miguel).'
    },
    {
        id: 'EmpPostalCode',
        etiqueta: 'Código postal',
        requerido: false,
        min: 5,
        max: 10,
        patron: PATRONES_VALIDACION.codigoPostal,
        mensajeLongitud: 'Ingresa un código postal válido de 5 a 10 caracteres que incluya al menos un número (ejemplo: 37700).',
        mensajePatron: 'Ingresa un código postal válido de 5 a 10 caracteres que incluya al menos un número (ejemplo: 37700).'
    },
    {
        id: 'EmpCountry',
        etiqueta: 'País',
        requerido: false,
        min: 0,
        max: 15,
        patron: PATRONES_VALIDACION.ubicacionSinNumeros,
        mensajeLongitud: 'El país no puede tener más de 15 caracteres.',
        mensajePatron: 'Ingresa un nombre válido usando solo letras, espacios o puntos, sin números (ejemplo: San Miguel).'
    },
    {
        id: 'EmpNotes',
        etiqueta: 'Notas',
        requerido: false,
        min: 0,
        max: 500,
        mensajeLongitud: 'Las notas no pueden superar los 500 caracteres ni contener emojis o etiquetas HTML.',
        mensajeEmoji: 'Las notas no pueden superar los 500 caracteres ni contener emojis o etiquetas HTML.',
        mensajeHtml: 'Las notas no pueden superar los 500 caracteres ni contener emojis o etiquetas HTML.'
    }
];

function leerValorTrim(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : '';
}

function leerValorOpcional(id) {
    const v = leerValorTrim(id);
    return v.length > 0 ? v : null;
}

function obtenerClaseRol(rol) {
    if (rol === 'Administrador') return 'badge-admin';
    if (rol === 'Empleado') return 'badge-empleado';
    return 'badge-cliente';
}

function describirVinculo(usuario) {
    if (usuario.empleado) {
        const emp = usuario.empleado;
        const partes = [`#${emp.employeeId} - ${emp.firstName} ${emp.lastName}`];
        if (emp.title) partes.push(emp.title);
        if (emp.city || emp.country) {
            partes.push([emp.city, emp.country].filter(Boolean).join(', '));
        }
        return partes.join(' · ');
    }
    if (usuario.customerId) {
        return `Cliente: ${usuario.customerId}`;
    }
    return '—';
}

function actualizarLimitesFechasModal() {
    const hoy = obtenerFechaHoyLocal();
    const limite18 = new Date(hoy.getFullYear() - 18, hoy.getMonth(), hoy.getDate());
    const limiteContratacion = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 30);

    const birthInput = document.getElementById('EmpBirthDate');
    const hireInput = document.getElementById('EmpHireDate');
    if (birthInput) birthInput.max = formatearFechaIso(limite18);
    if (hireInput) hireInput.max = formatearFechaIso(limiteContratacion);
}

function renderizarTablaUsuarios() {
    tablaUsuarios = actualizarOCrearDataTable(tablaUsuarios, '#tablaUsuarios', {
        entidad: 'usuarios',
        data: listaUsuarios,
        columns: [
            {
                title: 'ID',
                data: 'id',
                render: (valor, type) => (type === 'sort' || type === 'type') ? Number(valor) : String(valor ?? '')
            },
            {
                title: 'Nombre',
                data: 'nombre',
                className: 'fw-medium',
                render: (valor, type) => type === 'display' ? escapeHtml(valor || '') : (valor || '')
            },
            {
                title: 'Correo',
                data: 'email',
                render: (valor, type) => type === 'display' ? escapeHtml(valor || '') : (valor || '')
            },
            {
                title: 'Rol',
                data: 'rol',
                filtroOpciones: ['Administrador', 'Empleado', 'Cliente'],
                render: (valor, type) => type === 'display'
                    ? `<span class="badge ${obtenerClaseRol(valor)}">${escapeHtml(valor || '')}</span>`
                    : (valor || '')
            },
            {
                title: 'Vínculo / Puesto',
                data: u => describirVinculo(u),
                className: 'small text-secondary',
                render: (valor, type) => type === 'display' ? escapeHtml(valor) : valor
            },
            {
                title: 'Estado',
                data: u => (u.activo ? 'Activo' : 'Inactivo'),
                filtroOpciones: ['Activo', 'Inactivo'],
                render: (valor, type) => {
                    if (type !== 'display') return valor;
                    const clase = valor === 'Activo' ? 'badge-activo' : 'badge-inactivo';
                    return `<span class="badge ${clase}">${valor}</span>`;
                }
            },
            {
                title: 'Acciones',
                data: null,
                orderable: false,
                searchable: false,
                className: 'text-end',
                render: (data, type, usuario) => {
                    if (usuario.id === adminEnSesionId && usuario.activo) {
                        return '<span class="text-secondary small">Sesión actual</span>';
                    }
                    const id = Number(usuario.id);
                    const clase = usuario.activo ? 'btn-outline-danger' : 'btn-outline-success';
                    const icono = usuario.activo ? 'bi-slash-circle' : 'bi-arrow-counterclockwise';
                    const texto = usuario.activo ? 'Desactivar' : 'Reactivar';
                    return `
                        <button type="button" class="btn ${clase} btn-sm btn-estado-usuario" data-id="${id}">
                            <i class="bi ${icono} me-1"></i>${texto}
                        </button>
                    `;
                }
            }
        ]
    });
}

async function cargarUsuarios() {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/api/Users`, {
            credentials: 'include'
        });

        if (respuesta.status === 401) {
            window.location.href = 'login.html';
            return;
        }
        if (respuesta.status === 403) {
            const msg = await leerMensajeError(respuesta, 'Acceso denegado.');
            mostrarAlertaSegura('contenedorAlertas', msg, 'danger');
            return;
        }
        if (!respuesta.ok) {
            const msg = await leerMensajeError(respuesta, 'No se pudo cargar la lista de usuarios.');
            mostrarAlertaSegura('contenedorAlertas', msg, 'danger');
            return;
        }

        listaUsuarios = await respuesta.json();
        mapaUsuarios.clear();
        listaUsuarios.forEach(u => mapaUsuarios.set(u.id, u));
        renderizarTablaUsuarios();
    } catch (error) {
        console.error('Error al cargar usuarios:', error);
        mostrarAlertaSegura('contenedorAlertas', 'Error de conexión al consultar usuarios.', 'danger');
    }
}

if (frmEmpleado) {
    inicializarValidacionEnTiempoReal(REGLAS_EMPLEADO);
    parContrasenaEmpleado = configurarParContrasena('EmpPassword', 'EmpConfirmPassword');

    const birthInput = document.getElementById('EmpBirthDate');
    const hireInput = document.getElementById('EmpHireDate');
    const reglaHire = REGLAS_EMPLEADO.find(r => r.id === 'EmpHireDate');

    if (birthInput && hireInput && reglaHire) {
        const reevaluarContratacion = () => {
            if (hireInput.value) {
                evaluarReglaCampo(reglaHire);
            }
        };
        birthInput.addEventListener('input', reevaluarContratacion);
        birthInput.addEventListener('change', reevaluarContratacion);
        birthInput.addEventListener('blur', reevaluarContratacion);
    }

    frmEmpleado.addEventListener('submit', async (event) => {
        event.preventDefault();

        const errorTexto = validarCamposTexto(REGLAS_EMPLEADO);
        const errorPassword = parContrasenaEmpleado.validar();
        const primerError = errorTexto || errorPassword;

        if (primerError) {
            mostrarAlertaSegura('alertasModalEmpleado', primerError, 'warning');
            const primerInvalido = frmEmpleado.querySelector('.is-invalid');
            if (primerInvalido) primerInvalido.focus();
            return;
        }

        const payload = {
            firstName: leerValorTrim('EmpFirstName'),
            lastName: leerValorTrim('EmpLastName'),
            email: leerValorTrim('EmpEmail'),
            password: document.getElementById('EmpPassword').value,
            confirmPassword: document.getElementById('EmpConfirmPassword').value,
            title: leerValorOpcional('EmpTitle'),
            titleOfCourtesy: leerValorOpcional('EmpTitleOfCourtesy'),
            birthDate: document.getElementById('EmpBirthDate').value || null,
            hireDate: document.getElementById('EmpHireDate').value || null,
            address: leerValorOpcional('EmpAddress'),
            city: leerValorOpcional('EmpCity'),
            region: leerValorOpcional('EmpRegion'),
            postalCode: leerValorOpcional('EmpPostalCode'),
            country: leerValorOpcional('EmpCountry'),
            homePhone: leerValorOpcional('EmpHomePhone'),
            notes: leerValorOpcional('EmpNotes')
        };

        const rolSeleccionado = selectEmpRol && selectEmpRol.value === 'Administrador'
            ? 'Administrador'
            : 'Empleado';
        const esAdmin = rolSeleccionado === 'Administrador';
        const endpoint = esAdmin
            ? `${API_BASE_URL}/api/Users/administradores`
            : `${API_BASE_URL}/api/Users/empleados`;

        const btnGuardar = document.getElementById('btnGuardarEmpleado');
        const textoOriginal = esAdmin ? 'Guardar Administrador' : 'Guardar Empleado';
        btnGuardar.disabled = true;
        btnGuardar.textContent = 'Guardando...';

        try {
            const respuesta = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload)
            });

            if (respuesta.status === 401) {
                window.location.href = 'login.html';
                return;
            }

            if (respuesta.ok) {
                const data = await respuesta.json();
                modalEmpleadoInstance.hide();
                mostrarAlertaSegura(
                    'contenedorAlertas',
                    data.mensaje || (esAdmin ? 'Administrador registrado exitosamente.' : 'Empleado registrado exitosamente.'),
                    'success',
                    5000
                );
                await cargarUsuarios();
            } else {
                limpiarCamposContrasena('EmpPassword', 'EmpConfirmPassword');
                const msg = await leerMensajeError(
                    respuesta,
                    esAdmin ? 'No se pudo registrar el administrador.' : 'No se pudo registrar el empleado.'
                );
                mostrarAlertaSegura('alertasModalEmpleado', msg, 'danger');
            }
        } catch (error) {
            console.error('Error al registrar personal:', error);
            limpiarCamposContrasena('EmpPassword', 'EmpConfirmPassword');
            mostrarAlertaSegura('alertasModalEmpleado', 'Error de conexión con el servidor.', 'danger');
        } finally {
            btnGuardar.disabled = false;
            btnGuardar.textContent = textoOriginal;
        }
    });
}

function actualizarEncabezadoModalPersonal() {
    const esAdmin = selectEmpRol && selectEmpRol.value === 'Administrador';
    const titulo = document.getElementById('modalEmpleadoTitulo');
    const btnGuardar = document.getElementById('btnGuardarEmpleado');
    if (titulo) {
        titulo.textContent = esAdmin ? 'Registrar Nuevo Administrador' : 'Registrar Nuevo Empleado';
    }
    if (btnGuardar && !btnGuardar.disabled) {
        btnGuardar.textContent = esAdmin ? 'Guardar Administrador' : 'Guardar Empleado';
    }
}

function abrirModalPersonal(rolInicial) {
    limpiarValidacionFormulario(frmEmpleado);
    if (selectEmpRol) {
        selectEmpRol.value = rolInicial === 'Administrador' ? 'Administrador' : 'Empleado';
    }
    document.getElementById('alertasModalEmpleado').textContent = '';
    actualizarEncabezadoModalPersonal();
    actualizarLimitesFechasModal();
    modalEmpleadoInstance.show();
}

function abrirModalEstado(usuario) {
    const nuevoActivo = !usuario.activo;
    document.getElementById('estadoUsuarioId').value = String(usuario.id);
    document.getElementById('estadoUsuarioNuevoActivo').value = nuevoActivo ? 'true' : 'false';

    const accion = nuevoActivo ? 'reactivar' : 'desactivar';
    const textoEl = document.getElementById('textoConfirmarEstado');
    textoEl.textContent = `¿Deseas ${accion} la cuenta de ${usuario.nombre} (${usuario.email})?`;

    const btnConfirmar = document.getElementById('btnConfirmarEstado');
    btnConfirmar.className = nuevoActivo ? 'btn btn-success' : 'btn btn-danger';
    btnConfirmar.textContent = nuevoActivo ? 'Reactivar' : 'Desactivar';

    modalEstadoInstance.show();
}

const btnConfirmarEstado = document.getElementById('btnConfirmarEstado');
if (btnConfirmarEstado) {
    btnConfirmarEstado.addEventListener('click', async () => {
        const id = document.getElementById('estadoUsuarioId').value;
        const nuevoActivo = document.getElementById('estadoUsuarioNuevoActivo').value === 'true';
        if (!id) return;

        const textoOriginal = btnConfirmarEstado.textContent;
        btnConfirmarEstado.disabled = true;
        btnConfirmarEstado.textContent = 'Procesando...';

        try {
            const respuesta = await fetch(`${API_BASE_URL}/api/Users/${id}/estado`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ activo: nuevoActivo })
            });

            modalEstadoInstance.hide();

            if (respuesta.status === 401) {
                window.location.href = 'login.html';
                return;
            }

            if (respuesta.ok) {
                const data = await respuesta.json();
                mostrarAlertaSegura('contenedorAlertas', data.mensaje || 'Estado actualizado.', 'success', 5000);
                await cargarUsuarios();
            } else {
                const msg = await leerMensajeError(respuesta, 'No se pudo actualizar el estado del usuario.');
                mostrarAlertaSegura('contenedorAlertas', msg, 'danger');
            }
        } catch (error) {
            modalEstadoInstance.hide();
            console.error('Error al cambiar estado:', error);
            mostrarAlertaSegura('contenedorAlertas', 'Error de conexión al actualizar el estado.', 'danger');
        } finally {
            btnConfirmarEstado.disabled = false;
            btnConfirmarEstado.textContent = textoOriginal;
        }
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    modalEmpleadoInstance = new bootstrap.Modal(document.getElementById('modalEmpleado'));
    modalEstadoInstance = new bootstrap.Modal(document.getElementById('modalEstadoUsuario'));

    inicializarLogout();

    const usuarioActual = await verificarAccesoPorRol(['Administrador']);
    if (!usuarioActual) return;

    adminEnSesionId = usuarioActual.id;
    contenidoProtegido.classList.remove('d-none');
    actualizarLimitesFechasModal();

    if (selectEmpRol) {
        selectEmpRol.addEventListener('change', actualizarEncabezadoModalPersonal);
    }

    document.getElementById('btnNuevoEmpleado').addEventListener('click', () => abrirModalPersonal('Empleado'));
    document.getElementById('btnNuevoAdmin').addEventListener('click', () => abrirModalPersonal('Administrador'));

    document.getElementById('tablaUsuarios').addEventListener('click', event => {
        const btnEstado = event.target.closest('.btn-estado-usuario');
        if (!btnEstado) return;
        const usuario = mapaUsuarios.get(Number(btnEstado.dataset.id));
        if (usuario) abrirModalEstado(usuario);
    });

    await cargarUsuarios();
});
