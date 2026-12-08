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
        min: 0,
        max: 100,
        patron: PATRONES_VALIDACION.email,
        mensajeRequerido: 'El correo electrónico es obligatorio.',
        mensajeLongitud: 'Ingresa un correo electrónico válido.',
        mensajePatron: 'Ingresa un correo electrónico válido.'
    },
    {
        id: 'Password',
        etiqueta: 'Contraseña',
        requerido: true,
        sinTrim: true,
        sinXss: true,
        min: 0,
        max: 100,
        mensajeRequerido: 'La contraseña es obligatoria.',
        mensajeLongitud: 'La contraseña excede la longitud permitida.'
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

async function verificarSesionPrevia() {
    const resultado = await obtenerSesionActual();
    if (resultado.autenticado && resultado.usuario) {
        redirigirSegunRol(resultado.usuario.rol, resultado.usuario.perfilCompleto);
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

const enlaceRegistro = document.querySelector('a[href="registro.html"]');
if (enlaceRegistro) {
    enlaceRegistro.addEventListener('mousedown', (event) => {
        event.preventDefault();
        if (typeof limpiarEstilosValidacion === 'function') {
            limpiarEstilosValidacion(frmLogin);
        }
    });
}

if (btnGoogleLogin) {
    btnGoogleLogin.addEventListener('mousedown', (event) => {
        event.preventDefault();
        if (typeof limpiarEstilosValidacion === 'function') {
            limpiarEstilosValidacion(frmLogin);
        }
    });

    btnGoogleLogin.addEventListener('click', () => {
        if (typeof limpiarEstilosValidacion === 'function') {
            limpiarEstilosValidacion(frmLogin);
        }

        const captchaToken = obtenerTokenRecaptcha();
        if (!captchaToken) {
            mostrarAlertaSegura(
                'contenedorAlertas',
                'Por favor completa la casilla de verificación "No soy un robot" antes de continuar con Google.',
                'warning'
            );
            const captchaEl = document.getElementById('captchaContainer');
            if (captchaEl) {
                captchaEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            return;
        }

        const returnUrl = new URL('login.html', window.location.href).href;
        window.location.href = `${API_BASE_URL}/auth/GoogleOAuth/google?returnUrl=${encodeURIComponent(returnUrl)}&captchaToken=${encodeURIComponent(captchaToken)}`;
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
                const usuario = data?.usuario;
                redirigirSegunRol(usuario?.rol, usuario?.perfilCompleto);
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
