const frmRegistro = document.getElementById('frmRegistro');
const btnRegistro = document.getElementById('btnRegistro');

const REGLAS_REGISTRO = [
    {
        id: 'Nombre',
        etiqueta: 'Nombre completo',
        requerido: true,
        min: 3,
        max: 150,
        patron: PATRONES_VALIDACION.nombrePersona,
        mensajeRequerido: 'El nombre completo es obligatorio.',
        mensajeLongitud: 'Ingresa un nombre válido que empiece con una letra (no puede iniciar con números ni tener emojis).',
        mensajePatron: 'Ingresa un nombre válido que empiece con una letra (no puede iniciar con números ni tener emojis).'
    },
    {
        id: 'Email',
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
        etiqueta: 'Cargo',
        requerido: false,
        min: 0,
        max: 30,
        patron: PATRONES_VALIDACION.cargoPuesto,
        mensajeLongitud: 'El cargo no puede tener más de 30 caracteres.',
        mensajePatron: 'Ingresa un texto válido que empiece con una letra (por ejemplo: Gerente de Ventas o Lic.).'
    },
    {
        id: 'Address',
        etiqueta: 'Dirección',
        requerido: false,
        min: 0,
        max: 60,
        patron: PATRONES_VALIDACION.direccion,
        mensajeLongitud: 'La dirección no puede tener más de 60 caracteres.',
        mensajePatron: 'Ingresa una dirección válida con el nombre de la calle y, si agregas #, escribe solo números después (ejemplo: Av. Hidalgo #120).'
    },
    {
        id: 'PostalCode',
        etiqueta: 'Código postal',
        requerido: false,
        min: 5,
        max: 10,
        patron: PATRONES_VALIDACION.codigoPostal,
        mensajeLongitud: 'Ingresa un código postal válido de 5 a 10 caracteres que incluya al menos un número (ejemplo: 37700).',
        mensajePatron: 'Ingresa un código postal válido de 5 a 10 caracteres que incluya al menos un número (ejemplo: 37700).'
    },
    {
        id: 'City',
        etiqueta: 'Ciudad',
        requerido: false,
        min: 0,
        max: 15,
        patron: PATRONES_VALIDACION.ubicacionSinNumeros,
        mensajeLongitud: 'La ciudad no puede tener más de 15 caracteres.',
        mensajePatron: 'Ingresa un nombre válido usando solo letras, espacios o puntos, sin números (ejemplo: San Miguel).'
    },
    {
        id: 'Region',
        etiqueta: 'Estado / Región',
        requerido: false,
        min: 0,
        max: 15,
        patron: PATRONES_VALIDACION.ubicacionSinNumeros,
        mensajeLongitud: 'La región o estado no puede tener más de 15 caracteres.',
        mensajePatron: 'Ingresa un nombre válido usando solo letras, espacios o puntos, sin números (ejemplo: San Miguel).'
    },
    {
        id: 'Country',
        etiqueta: 'País',
        requerido: false,
        min: 0,
        max: 15,
        patron: PATRONES_VALIDACION.ubicacionSinNumeros,
        mensajeLongitud: 'El país no puede tener más de 15 caracteres.',
        mensajePatron: 'Ingresa un nombre válido usando solo letras, espacios o puntos, sin números (ejemplo: San Miguel).'
    }
];

let parContrasenaRegistro = null;

function leerCampo(id) {
    const el = document.getElementById(id);
    return el ? el.value.trim() : '';
}

function leerCampoOpcional(id) {
    const valor = leerCampo(id);
    return valor.length > 0 ? valor : null;
}

if (frmRegistro) {
    inicializarValidacionEnTiempoReal(REGLAS_REGISTRO);
    parContrasenaRegistro = configurarParContrasena('Password', 'ConfirmPassword');

    frmRegistro.addEventListener('submit', async (event) => {
        event.preventDefault();

        const errorTexto = validarCamposTexto(REGLAS_REGISTRO);
        const errorPassword = parContrasenaRegistro.validar();
        const primerError = errorTexto || errorPassword;

        if (primerError) {
            mostrarAlertaSegura('contenedorAlertas', primerError, 'warning');
            const primerInvalido = frmRegistro.querySelector('.is-invalid');
            if (primerInvalido) primerInvalido.focus();
            return;
        }

        const captchaToken = obtenerTokenRecaptcha();
        if (!captchaToken) {
            mostrarAlertaSegura('contenedorAlertas', 'Por favor completa la casilla de verificación "No soy un robot".', 'warning');
            return;
        }

        const payload = {
            nombre: leerCampo('Nombre'),
            email: leerCampo('Email'),
            password: document.getElementById('Password').value,
            confirmPassword: document.getElementById('ConfirmPassword').value,
            companyName: leerCampo('CompanyName'),
            phone: leerCampo('Phone'),
            contactName: leerCampoOpcional('ContactName'),
            contactTitle: leerCampoOpcional('ContactTitle'),
            address: leerCampoOpcional('Address'),
            city: leerCampoOpcional('City'),
            region: leerCampoOpcional('Region'),
            postalCode: leerCampoOpcional('PostalCode'),
            country: leerCampoOpcional('Country'),
            captchaToken
        };

        const textoOriginal = btnRegistro.innerHTML;
        btnRegistro.disabled = true;
        btnRegistro.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Registrando...';

        try {
            const respuesta = await fetch(`${API_BASE_URL}/api/Auth/register`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify(payload)
            });

            if (respuesta.ok) {
                window.location.href = 'login.html?registro=ok';
                return;
            }

            reiniciarRecaptcha();
            limpiarCamposContrasena('Password', 'ConfirmPassword');
            const mensaje = await leerMensajeError(respuesta, 'No se pudo completar el registro.');
            mostrarAlertaSegura('contenedorAlertas', mensaje, 'danger');
        } catch (error) {
            console.error('Error al registrar cliente:', error);
            reiniciarRecaptcha();
            limpiarCamposContrasena('Password', 'ConfirmPassword');
            mostrarAlertaSegura('contenedorAlertas', 'Error de conexión con el servidor.', 'danger');
        } finally {
            btnRegistro.disabled = false;
            btnRegistro.innerHTML = textoOriginal;
        }
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    inicializarRecaptcha('captchaContainer');
    const resultado = await obtenerSesionActual();
    if (resultado.autenticado && resultado.usuario) {
        redirigirSegunRol(resultado.usuario.rol, resultado.usuario.perfilCompleto);
    }
});
