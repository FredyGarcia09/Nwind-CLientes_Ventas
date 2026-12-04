const frmLogin = document.getElementById('frmLogin');
const inputEmail = document.getElementById('Email');
const inputPassword = document.getElementById('Password');
const btnLogin = document.getElementById('btnLogin');
const btnTogglePassword = document.getElementById('btnTogglePassword');
const btnGoogleLogin = document.getElementById('btnGoogleLogin');

const REGLAS_LOGIN = [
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
        id: 'Password',
        etiqueta: 'Contraseña',
        requerido: true,
        sinTrim: true,
        sinXss: true,
        min: 8,
        max: 100,
        patron: PATRONES_VALIDACION.contrasena,
        mensajeRequerido: 'La contraseña es obligatoria.',
        mensajeLongitud: 'La contraseña debe tener al menos 8 caracteres, incluyendo una letra mayúscula, una minúscula y un número.',
        mensajePatron: 'La contraseña debe tener al menos 8 caracteres, incluyendo una letra mayúscula, una minúscula y un número.'
    }
];

function limpiarFormularioLogin() {
    limpiarValidacionFormulario(frmLogin);
    if (inputEmail) {
        inputEmail.value = '';
    }
    if (inputPassword) {
        inputPassword.value = '';
        inputPassword.type = 'password';
    }
    const icono = btnTogglePassword ? btnTogglePassword.querySelector('i') : null;
    if (icono) {
        icono.className = 'bi bi-eye';
    }
    reiniciarRecaptcha();
}

// Muestra mensajes recibidos por redirección (ej. cuenta desactivada o registro exitoso)
function mostrarMensajesUrl() {
    const params = new URLSearchParams(window.location.search);
    const errorMsg = params.get('error');
    const registroOk = params.get('registro');

    if (errorMsg) {
        mostrarAlertaSegura('contenedorAlertas', errorMsg, 'danger');
    } else if (registroOk === 'ok') {
        mostrarAlertaSegura(
            'contenedorAlertas',
            'Tu cuenta fue registrada correctamente. Inicia sesión con tu correo y contraseña.',
            'success'
        );
    }
}

// Redirige al inicio correspondiente según rol si ya hay sesión activa
async function verificarSesionPrevia() {
    const resultado = await obtenerSesionActual();
    if (resultado.autenticado && resultado.usuario) {
        redirigirSegunRol(resultado.usuario.rol);
    }
}

if (btnTogglePassword && inputPassword) {
    btnTogglePassword.addEventListener('click', () => {
        const esPassword = inputPassword.type === 'password';
        inputPassword.type = esPassword ? 'text' : 'password';
        const icono = btnTogglePassword.querySelector('i');
        if (icono) {
            icono.className = esPassword ? 'bi bi-eye-slash' : 'bi bi-eye';
        }
    });
}

if (btnGoogleLogin) {
    btnGoogleLogin.addEventListener('click', () => {
        const returnUrl = new URL('login.html', window.location.href).href;
        window.location.href = `${API_BASE_URL}/auth/GoogleOAuth/google?returnUrl=${encodeURIComponent(returnUrl)}`;
    });
}

if (frmLogin) {
    inicializarValidacionEnTiempoReal(REGLAS_LOGIN);

    frmLogin.addEventListener('submit', async (event) => {
        event.preventDefault();

        const errorValidacion = validarCamposTexto(REGLAS_LOGIN);
        if (errorValidacion) {
            mostrarAlertaSegura('contenedorAlertas', errorValidacion, 'warning');
            const primerInvalido = frmLogin.querySelector('.is-invalid');
            if (primerInvalido) primerInvalido.focus();
            return;
        }

        const captchaToken = obtenerTokenRecaptcha();
        if (!captchaToken) {
            mostrarAlertaSegura('contenedorAlertas', 'Por favor completa la casilla de verificación "No soy un robot".', 'warning');
            return;
        }

        const email = inputEmail.value.trim();
        const password = inputPassword.value;

        const textoOriginal = btnLogin.innerHTML;
        btnLogin.disabled = true;
        btnLogin.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Verificando...';

        try {
            const respuesta = await fetch(`${API_BASE_URL}/api/Auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify({
                    email,
                    password,
                    captchaToken
                })
            });

            if (respuesta.ok) {
                const data = await respuesta.json();
                const rol = data?.usuario?.rol;
                redirigirSegunRol(rol);
                return;
            }

            const mensaje = await leerMensajeError(respuesta, 'No se pudo iniciar sesión.');
            const tipoAlerta = respuesta.status === 423 || respuesta.status === 429 ? 'warning' : 'danger';
            limpiarFormularioLogin();
            mostrarAlertaSegura('contenedorAlertas', mensaje, tipoAlerta);
        } catch (error) {
            console.error('Error al iniciar sesión:', error);
            limpiarFormularioLogin();
            mostrarAlertaSegura('contenedorAlertas', 'Error de conexión con el servidor.', 'danger');
        } finally {
            btnLogin.disabled = false;
            btnLogin.innerHTML = textoOriginal;
        }
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    mostrarMensajesUrl();
    inicializarRecaptcha('captchaContainer');
    await verificarSesionPrevia();
});
