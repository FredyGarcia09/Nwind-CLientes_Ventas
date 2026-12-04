let usuarioActual = null;
let clienteActual = null;

const frmPerfil = document.getElementById('frmPerfil');
const btnGuardarPerfil = document.getElementById('btnGuardarPerfil');
const contenidoPerfil = document.getElementById('contenidoPerfil');
const avisoCompletarPerfil = document.getElementById('avisoCompletarPerfil');

const REGLAS_PERFIL = [
    {
        id: 'CompanyName',
        etiqueta: 'Empresa',
        requerido: true,
        min: 2,
        max: 40,
        patron: PATRONES_VALIDACION.empresaComercial,
        mensajeRequerido: 'El nombre de la empresa es obligatorio.',
        mensajeLongitud: 'Ingresa el nombre de la empresa (debe incluir al menos una letra; no puede contener solo números).',
        mensajePatron: 'Ingresa el nombre de la empresa (debe incluir al menos una letra; no puede contener solo números).'
    },
    {
        id: 'Phone',
        etiqueta: 'Teléfono',
        requerido: true,
        min: 10,
        max: 10,
        patron: PATRONES_VALIDACION.telefono10Digitos,
        mensajeRequerido: 'El teléfono es obligatorio.',
        mensajeLongitud: 'El teléfono debe tener exactamente 10 números, sin espacios ni letras (ejemplo: 4151234567).',
        mensajePatron: 'El teléfono debe tener exactamente 10 números, sin espacios ni letras (ejemplo: 4151234567).'
    },
    {
        id: 'ContactName',
        etiqueta: 'Nombre de contacto',
        requerido: false,
        min: 0,
        max: 30,
        patron: PATRONES_VALIDACION.nombrePersona,
        mensajeLongitud: 'El nombre de contacto no puede tener más de 30 caracteres.',
        mensajePatron: 'Ingresa un nombre válido que empiece con una letra (no puede iniciar con números ni tener emojis).'
    },
    {
        id: 'ContactTitle',
        etiqueta: 'Puesto',
        requerido: false,
        min: 0,
        max: 30,
        patron: PATRONES_VALIDACION.cargoPuesto,
        mensajeLongitud: 'El puesto no puede tener más de 30 caracteres.',
        mensajePatron: 'Ingresa un texto válido que empiece con una letra (por ejemplo: Compras o Gerente).'
    },
    {
        id: 'Address',
        etiqueta: 'Dirección',
        requerido: false,
        min: 0,
        max: 60,
        patron: PATRONES_VALIDACION.direccion,
        mensajeLongitud: 'La dirección no puede tener más de 60 caracteres.',
        mensajePatron: 'Ingresa una dirección válida con el nombre de la calle y, si agregas #, escribe solo números después.'
    },
    {
        id: 'PostalCode',
        etiqueta: 'Código postal',
        requerido: false,
        min: 5,
        max: 10,
        patron: PATRONES_VALIDACION.codigoPostal,
        mensajeLongitud: 'Ingresa un código postal válido de 5 a 10 caracteres que incluya al menos un número.',
        mensajePatron: 'Ingresa un código postal válido de 5 a 10 caracteres que incluya al menos un número.'
    },
    {
        id: 'City',
        etiqueta: 'Ciudad',
        requerido: false,
        min: 0,
        max: 15,
        patron: PATRONES_VALIDACION.ubicacionSinNumeros,
        mensajeLongitud: 'La ciudad no puede tener más de 15 caracteres.',
        mensajePatron: 'Ingresa una ciudad válida usando solo letras, espacios o puntos.'
    },
    {
        id: 'Region',
        etiqueta: 'Estado / Región',
        requerido: false,
        min: 0,
        max: 15,
        patron: PATRONES_VALIDACION.ubicacionSinNumeros,
        mensajeLongitud: 'El estado o región no puede tener más de 15 caracteres.',
        mensajePatron: 'Ingresa un nombre válido usando solo letras, espacios o puntos.'
    },
    {
        id: 'Country',
        etiqueta: 'País',
        requerido: false,
        min: 0,
        max: 15,
        patron: PATRONES_VALIDACION.ubicacionSinNumeros,
        mensajeLongitud: 'El país no puede tener más de 15 caracteres.',
        mensajePatron: 'Ingresa un país válido usando solo letras, espacios o puntos.'
    }
];

function leerCampo(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : '';
}

function leerCampoOpcional(id) {
    const valor = leerCampo(id);
    return valor.length > 0 ? valor : null;
}

function asignarValorCampo(id, valor) {
    const el = document.getElementById(id);
    if (el) {
        el.value = valor || '';
    }
}

function pintarResumenCuenta(usuario) {
    const nombreEl = document.getElementById('perfilNombre');
    const emailEl = document.getElementById('perfilEmail');
    const rolEl = document.getElementById('perfilRol');
    const idEl = document.getElementById('perfilCustomerId');

    if (nombreEl) nombreEl.textContent = usuario.nombre || '-';
    if (emailEl) emailEl.textContent = usuario.email || '-';
    if (rolEl) rolEl.textContent = usuario.rol || 'Cliente';
    if (idEl) idEl.textContent = usuario.customerId || '-';
}

async function cargarDatosPerfil() {
    if (!usuarioActual?.customerId) {
        mostrarAlertaSegura(
            'contenedorAlertas',
            'Tu cuenta aún no tiene una ficha de cliente vinculada. Cierra sesión e inicia sesión nuevamente.',
            'warning'
        );
        if (btnGuardarPerfil) btnGuardarPerfil.disabled = true;
        return;
    }

    try {
        const res = await fetch(`${API_BASE_URL}/api/Customers/${encodeURIComponent(usuarioActual.customerId)}`, {
            credentials: 'include'
        });

        if (!res.ok) {
            const msg = await leerMensajeError(res, 'No se pudo cargar tu información de perfil.');
            mostrarAlertaSegura('contenedorAlertas', msg, 'danger');
            return;
        }

        clienteActual = await res.json();
        const empresaCargada = (clienteActual.companyName || '').trim();
        const contactoCargado = (clienteActual.contactName || usuarioActual.nombre || '').trim();
        const esEmpresaAutogeneradaPorGoogle =
            usuarioActual.perfilCompleto === false &&
            !clienteActual.phone &&
            empresaCargada.toLowerCase() === contactoCargado.toLowerCase();

        asignarValorCampo('CompanyName', esEmpresaAutogeneradaPorGoogle ? '' : clienteActual.companyName);
        asignarValorCampo('Phone', clienteActual.phone);
        asignarValorCampo('ContactName', clienteActual.contactName);
        asignarValorCampo('ContactTitle', clienteActual.contactTitle);
        asignarValorCampo('Address', clienteActual.address);
        asignarValorCampo('PostalCode', clienteActual.postalCode);
        asignarValorCampo('City', clienteActual.city);
        asignarValorCampo('Region', clienteActual.region);
        asignarValorCampo('Country', clienteActual.country);
    } catch (error) {
        console.error('Error al cargar perfil:', error);
        mostrarAlertaSegura('contenedorAlertas', 'Error de conexión al cargar tu perfil.', 'danger');
    }
}

if (frmPerfil) {
    inicializarValidacionEnTiempoReal(REGLAS_PERFIL);

    frmPerfil.addEventListener('submit', async (event) => {
        event.preventDefault();

        if (!usuarioActual?.customerId) return;

        const errorValidacion = validarCamposTexto(REGLAS_PERFIL);
        if (errorValidacion) {
            mostrarAlertaSegura('contenedorAlertas', errorValidacion, 'warning');
            const primero = frmPerfil.querySelector('.is-invalid');
            if (primero) primero.focus();
            return;
        }

        const payload = {
            companyName: leerCampo('CompanyName'),
            contactName: leerCampoOpcional('ContactName'),
            contactTitle: leerCampoOpcional('ContactTitle'),
            address: leerCampoOpcional('Address'),
            city: leerCampoOpcional('City'),
            region: leerCampoOpcional('Region'),
            postalCode: leerCampoOpcional('PostalCode'),
            country: leerCampoOpcional('Country'),
            phone: leerCampo('Phone'),
            fax: clienteActual?.fax ?? null
        };

        const textoOriginal = btnGuardarPerfil.innerHTML;
        btnGuardarPerfil.disabled = true;
        btnGuardarPerfil.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Guardando...';

        try {
            const res = await fetch(`${API_BASE_URL}/api/Customers/${encodeURIComponent(usuarioActual.customerId)}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload)
            });

            if (!res.ok) {
                const msg = await leerMensajeError(res, 'No se pudo actualizar tu perfil.');
                mostrarAlertaSegura('contenedorAlertas', msg, 'danger');
                return;
            }

            clienteActual = await res.json();
            if (avisoCompletarPerfil) {
                avisoCompletarPerfil.classList.add('d-none');
            }

            await obtenerSesionActual();
            const veniaDeOnboarding = new URLSearchParams(window.location.search).get('completar') === '1';

            if (veniaDeOnboarding) {
                mostrarAlertaSegura('contenedorAlertas', 'Perfil completado correctamente. Redirigiendo al catálogo...', 'success');
                setTimeout(() => {
                    window.location.href = 'catalogo.html';
                }, 1100);
            } else {
                mostrarAlertaSegura('contenedorAlertas', 'Tus datos se actualizaron correctamente.', 'success', 4000);
            }
        } catch (error) {
            console.error('Error al actualizar perfil:', error);
            mostrarAlertaSegura('contenedorAlertas', 'Error de conexión al guardar tus cambios.', 'danger');
        } finally {
            btnGuardarPerfil.disabled = false;
            btnGuardarPerfil.innerHTML = textoOriginal;
        }
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    inicializarLogout();
    usuarioActual = await verificarAccesoPorRol(['Cliente']);
    if (!usuarioActual) return;

    if (contenidoPerfil) {
        contenidoPerfil.classList.remove('d-none');
    }

    const params = new URLSearchParams(window.location.search);
    if (avisoCompletarPerfil && (params.get('completar') === '1' || usuarioActual.perfilCompleto === false)) {
        avisoCompletarPerfil.classList.remove('d-none');
    }

    pintarResumenCuenta(usuarioActual);
    await cargarDatosPerfil();
});
