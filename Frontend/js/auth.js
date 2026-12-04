// Clave pública del sitio para Google reCAPTCHA v2 (Northwind PW2)
const RECAPTCHA_SITE_KEY = '6LcLvT4uAAAAAAWm3_8KF6UA8V64o7gwOKsyS2NE';

const PATRONES_VALIDACION = {
    contrasena: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/,
    email: /^[a-zA-Z0-9._-]{3,64}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10}$/,
    nombrePersona: /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s'’-]*$/,
    empresaComercial: /^(?=.*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s&.,'’/#()-]+$/,
    cargoPuesto: /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s.,/-]*$/,
    telefono10Digitos: /^\d{10}$/,
    extension: /^\d{1,4}$/,
    direccion: /^(?=.*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s.,/-]+(?:\s*#\s*\d+)?$/,
    codigoPostal: /^(?=.*\d)[A-Za-z0-9\s-]{5,10}$/,
    ubicacionSinNumeros: /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s.-]*$/
};

const PATRON_EMOJIS = /[\p{Extended_Pictographic}\u{1F000}-\u{1FAFF}]/u;

const PATRON_CONTRASENA_SEGURA = PATRONES_VALIDACION.contrasena;
const PATRON_CORREO = PATRONES_VALIDACION.email;

let usuarioSesionActual = null;

// Escapa caracteres HTML para evitar XSS si se inserta texto en plantillas HTML
function escapeHtml(texto) {
    if (texto === null || texto === undefined) return '';
    return String(texto)
        .replace(/&/g, '&amp;')
        .replace(/'/g, '&#39;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// Detecta emojis pictográficos Unicode para bloquearlos en cualquier campo
function contieneEmojis(texto) {
    if (!texto) return false;
    return PATRON_EMOJIS.test(String(texto));
}

// Detecta etiquetas HTML o patrones XSS en cadenas ingresadas por el usuario
function contieneHtmlOPeligro(texto) {
    if (!texto) return false;
    const str = String(texto);
    if (str.includes('<') || str.includes('>')) return true;
    return /\b(javascript|vbscript)\s*:|data\s*:\s*text\/html|\bon[a-z]+\s*=/i.test(str);
}

// Muestra alertas seguras usando textContent (sin innerHTML con mensajes sin escapar)
function mostrarAlertaSegura(contenedorId, mensaje, tipo = 'danger', autoCerrarMs = 0) {
    const contenedor = document.getElementById(contenedorId)
        || document.getElementById('contenedorAlertas')
        || document.getElementById('alertaContenedor');
    if (!contenedor) return;

    const tiposPermitidos = ['primary', 'secondary', 'success', 'danger', 'warning', 'info', 'light', 'dark'];
    const tipoSeguro = tiposPermitidos.includes(tipo) ? tipo : 'danger';

    contenedor.textContent = '';

    const alerta = document.createElement('div');
    alerta.className = `alert alert-${tipoSeguro} alert-dismissible fade show shadow-sm`;
    alerta.setAttribute('role', 'alert');

    const spanMensaje = document.createElement('span');
    spanMensaje.textContent = mensaje ? String(mensaje) : 'Ocurrió un error inesperado.';

    const botonCerrar = document.createElement('button');
    botonCerrar.type = 'button';
    botonCerrar.className = 'btn-close';
    botonCerrar.setAttribute('data-bs-dismiss', 'alert');
    botonCerrar.setAttribute('aria-label', 'Cerrar');

    alerta.appendChild(spanMensaje);
    alerta.appendChild(botonCerrar);
    contenedor.appendChild(alerta);

    if (autoCerrarMs > 0 && typeof bootstrap !== 'undefined') {
        setTimeout(() => {
            if (alerta.isConnected) {
                const bsAlert = bootstrap.Alert.getOrCreateInstance(alerta);
                bsAlert.close();
            }
        }, autoCerrarMs);
    }
}

// Lee de forma segura el JSON { mensaje } devuelto por la API
async function leerMensajeError(respuesta, mensajePorDefecto = 'Ocurrió un error al procesar la solicitud.') {
    try {
        const data = await respuesta.json();
        if (data && typeof data.mensaje === 'string' && data.mensaje.trim()) {
            return data.mensaje;
        }
        if (data && typeof data.message === 'string' && data.message.trim()) {
            return data.message;
        }
    } catch {
        // Ignorar si el cuerpo no es JSON válido
    }
    return mensajePorDefecto;
}

// Devuelve la página de inicio permitida según el rol real devuelto por el servidor
function obtenerRutaInicioPorRol(rol) {
    if (rol === 'Cliente') return 'catalogo.html';
    if (rol === 'Empleado' || rol === 'Administrador') return 'index.html';
    return 'login.html';
}

function redirigirSegunRol(rol) {
    window.location.href = obtenerRutaInicioPorRol(rol);
}

// Consulta la sesión real al backend (nunca confía en localStorage/sessionStorage)
async function obtenerSesionActual() {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/api/Auth/me`, {
            credentials: 'include'
        });

        if (respuesta.status === 401 || respuesta.status === 403) {
            const mensaje = respuesta.status === 403
                ? await leerMensajeError(respuesta, 'Tu cuenta se encuentra desactivada.')
                : null;
            return { autenticado: false, status: respuesta.status, mensaje, usuario: null };
        }

        if (!respuesta.ok) {
            return { autenticado: false, status: respuesta.status, mensaje: null, usuario: null };
        }

        const usuario = await respuesta.json();
        usuarioSesionActual = usuario;
        return { autenticado: true, status: 200, mensaje: null, usuario };
    } catch (error) {
        console.error('Error al consultar la sesión actual:', error);
        return { autenticado: false, status: 0, mensaje: null, usuario: null };
    }
}

// Actualiza la barra superior y oculta/muestra enlaces de menú según el rol real
function aplicarMenuPorRol(rol) {
    const elementosConRoles = document.querySelectorAll('[data-roles]');
    elementosConRoles.forEach(el => {
        const permitidos = (el.getAttribute('data-roles') || '')
            .split(',')
            .map(r => r.trim())
            .filter(Boolean);

        if (permitidos.length > 0 && !permitidos.includes(rol)) {
            el.classList.add('d-none');
        } else {
            el.classList.remove('d-none');
        }
    });

    const navLista = document.querySelector('#navbarContenido .navbar-nav');
    if (!navLista) return;

    if (rol === 'Cliente') {
        const enlaceProductos = navLista.querySelector('a[href="index.html"]');
        const itemProductos = enlaceProductos ? enlaceProductos.closest('.nav-item') : null;
        if (itemProductos) itemProductos.classList.add('d-none');

        const enlaceClientes = navLista.querySelector('a[href="clientes.html"]');
        const itemClientes = enlaceClientes ? enlaceClientes.closest('.nav-item') : null;
        if (itemClientes) itemClientes.classList.add('d-none');
    }

    if (rol === 'Administrador' && !navLista.querySelector('a[href="usuarios.html"]')) {
        const li = document.createElement('li');
        li.className = 'nav-item';

        const a = document.createElement('a');
        a.className = 'nav-link';
        a.href = 'usuarios.html';

        const icon = document.createElement('i');
        icon.className = 'bi bi-people me-1';

        a.appendChild(icon);
        a.appendChild(document.createTextNode('Usuarios'));
        li.appendChild(a);
        navLista.appendChild(li);
    }
}

function actualizarBarraUsuario(usuario) {
    if (!usuario) return;
    const usuarioInfo = document.getElementById('usuarioInfo');
    const usuarioNombre = document.getElementById('usuarioNombre');

    if (usuarioNombre) {
        usuarioNombre.textContent = usuario.nombre || usuario.email || '';
    }
    if (usuarioInfo) {
        usuarioInfo.classList.remove('d-none');
    }

    aplicarMenuPorRol(usuario.rol);
}

// Guarda de acceso por URL: verifica sesión real y valida si el rol tiene permiso
async function verificarAccesoPorRol(rolesPermitidos = null) {
    const resultado = await obtenerSesionActual();

    if (!resultado.autenticado || !resultado.usuario) {
        const destino = resultado.mensaje
            ? `login.html?error=${encodeURIComponent(resultado.mensaje)}`
            : 'login.html';
        window.location.href = destino;
        return null;
    }

    const usuario = resultado.usuario;
    actualizarBarraUsuario(usuario);

    if (Array.isArray(rolesPermitidos) && rolesPermitidos.length > 0 && !rolesPermitidos.includes(usuario.rol)) {
        mostrarAlertaSegura(
            'contenedorAlertas',
            'Acceso denegado: no tienes permisos para ver esta página.',
            'danger'
        );
        setTimeout(() => {
            redirigirSegunRol(usuario.rol);
        }, 900);
        return null;
    }

    return usuario;
}

// Alias compatible con las vistas existentes (productos.js y catalogo.js)
async function verificarSesion(rolesPermitidos = null) {
    return verificarAccesoPorRol(rolesPermitidos);
}

// Muestra el nombre del usuario en la barra superior usando la sesión validada
async function cargarNombreUsuario() {
    if (usuarioSesionActual) {
        actualizarBarraUsuario(usuarioSesionActual);
        return;
    }

    const resultado = await obtenerSesionActual();
    if (resultado.autenticado && resultado.usuario) {
        actualizarBarraUsuario(resultado.usuario);
    }
}

// Configura el botón de cerrar sesión (funciona para login local y Google OAuth)
function inicializarLogout() {
    const botones = [
        document.getElementById('btnCerrarSesion'),
        document.getElementById('btnLogout')
    ].filter(Boolean);

    botones.forEach(btnCerrar => {
        if (btnCerrar.dataset.logoutBound === '1') return;
        btnCerrar.dataset.logoutBound = '1';
        btnCerrar.addEventListener('click', async () => {
            btnCerrar.disabled = true;
            try {
                await fetch(`${API_BASE_URL}/api/Auth/logout`, {
                    method: 'POST',
                    credentials: 'include'
                });
            } catch (error) {
                console.error('Error al cerrar sesión:', error);
            } finally {
                usuarioSesionActual = null;
                window.location.href = 'login.html';
            }
        });
    });
}

let recaptchaWidgetId = null;

// Renderiza el widget de Google reCAPTCHA v2 de forma segura usando la Site Key central
function inicializarRecaptcha(containerId) {
    const intentarRender = () => {
        const contenedor = document.getElementById(containerId);
        if (!contenedor || typeof grecaptcha === 'undefined' || typeof grecaptcha.render !== 'function') {
            return false;
        }
        if (recaptchaWidgetId === null) {
            recaptchaWidgetId = grecaptcha.render(contenedor, { sitekey: RECAPTCHA_SITE_KEY });
        }
        return true;
    };

    window.onRecaptchaApiLoad = () => {
        intentarRender();
    };

    if (!intentarRender()) {
        const intervalo = setInterval(() => {
            if (intentarRender()) {
                clearInterval(intervalo);
            }
        }, 150);
        setTimeout(() => clearInterval(intervalo), 15000);
    }
}

function obtenerTokenRecaptcha() {
    if (typeof grecaptcha === 'undefined' || recaptchaWidgetId === null) return '';
    return grecaptcha.getResponse(recaptchaWidgetId) || '';
}

function reiniciarRecaptcha() {
    if (typeof grecaptcha !== 'undefined' && recaptchaWidgetId !== null) {
        grecaptcha.reset(recaptchaWidgetId);
    }
}

function obtenerElementoFeedback(input) {
    if (!input) return null;
    if (input.parentElement) {
        const directo = input.parentElement.querySelector('.invalid-feedback');
        if (directo) return directo;
    }
    const grupo = input.closest('.mb-3, .mb-2');
    return grupo ? grupo.querySelector('.invalid-feedback') : null;
}

// Marca visualmente un campo como válido, inválido o neutral (opcional vacío)
function establecerEstadoCampo(input, errorMensaje, permitirNeutralSiVacio = false) {
    if (!input) return errorMensaje;

    const feedback = obtenerElementoFeedback(input);

    if (errorMensaje) {
        input.classList.remove('is-valid');
        input.classList.add('is-invalid');
        input.setCustomValidity(errorMensaje);
        if (feedback) feedback.textContent = errorMensaje;
        return errorMensaje;
    }

    input.classList.remove('is-invalid');
    input.setCustomValidity('');

    if (permitirNeutralSiVacio && input.value.trim() === '') {
        input.classList.remove('is-valid');
    } else {
        input.classList.add('is-valid');
    }

    return null;
}

// Evalúa un campo individual contra longitudes, XSS, regex y validación extra
function evaluarReglaCampo(regla) {
    const input = document.getElementById(regla.id);
    if (!input) return null;

    const valor = regla.sinTrim ? input.value : input.value.trim();

    if (!valor) {
        if (regla.requerido) {
            return establecerEstadoCampo(input, regla.mensajeRequerido || `El campo ${regla.etiqueta} es obligatorio.`);
        }
        return establecerEstadoCampo(input, null, true);
    }

    if (contieneEmojis(valor)) {
        return establecerEstadoCampo(input, regla.mensajeEmoji || 'No se permiten emojis ni símbolos especiales en este campo.');
    }

    if (!regla.sinXss && contieneHtmlOPeligro(valor)) {
        return establecerEstadoCampo(input, regla.mensajeHtml || 'No se permiten emojis ni símbolos especiales en este campo.');
    }

    if (regla.min && valor.length < regla.min) {
        return establecerEstadoCampo(
            input,
            regla.mensajeLongitud || `El campo ${regla.etiqueta} debe tener al menos ${regla.min} caracteres.`
        );
    }

    if (regla.max && valor.length > regla.max) {
        return establecerEstadoCampo(
            input,
            regla.mensajeLongitud || `El campo ${regla.etiqueta} no puede exceder ${regla.max} caracteres.`
        );
    }

    if (regla.patron && !regla.patron.test(valor)) {
        return establecerEstadoCampo(input, regla.mensajePatron || `El formato de ${regla.etiqueta} no es válido.`);
    }

    if (typeof regla.validadorExtra === 'function') {
        const errorExtra = regla.validadorExtra(valor, input);
        if (errorExtra) {
            return establecerEstadoCampo(input, errorExtra);
        }
    }

    return establecerEstadoCampo(input, null, !regla.requerido);
}

// Valida todos los campos definidos y retorna el primer mensaje de error (o null si todo es válido)
function validarCamposTexto(reglas) {
    let primerError = null;
    for (const regla of reglas) {
        const err = evaluarReglaCampo(regla);
        if (err && !primerError) {
            primerError = err;
        }
    }
    return primerError;
}

// Conecta validación en tiempo real (input y blur) para un conjunto de reglas
function inicializarValidacionEnTiempoReal(reglas) {
    reglas.forEach(regla => {
        const input = document.getElementById(regla.id);
        if (!input) return;

        const manejarEvento = () => {
            evaluarReglaCampo(regla);
        };

        input.addEventListener('input', manejarEvento);
        input.addEventListener('change', manejarEvento);
        input.addEventListener('blur', manejarEvento);
    });
}

// Configura validación sincronizada en tiempo real de Contraseña y Confirmar contraseña
function configurarParContrasena(passwordId, confirmId) {
    const passInput = document.getElementById(passwordId);
    const confInput = document.getElementById(confirmId);

    const evaluarPassword = () => {
        if (!passInput) return 'La contraseña es obligatoria.';
        const val = passInput.value;

        if (!val) {
            return establecerEstadoCampo(passInput, 'La contraseña es obligatoria.');
        }
        if (contieneEmojis(val)) {
            return establecerEstadoCampo(passInput, 'No se permiten emojis ni símbolos especiales en este campo.');
        }
        if (val.length < 8 || val.length > 100 || !PATRONES_VALIDACION.contrasena.test(val)) {
            return establecerEstadoCampo(
                passInput,
                'La contraseña debe tener al menos 8 caracteres, incluyendo una letra mayúscula, una minúscula y un número.'
            );
        }
        return establecerEstadoCampo(passInput, null);
    };

    const evaluarConfirmacion = (forzarEvaluacion = false) => {
        if (!confInput) return null;
        const passVal = passInput ? passInput.value : '';
        const confVal = confInput.value;
        const passEsValida = Boolean(
            passVal &&
            !contieneEmojis(passVal) &&
            passVal.length >= 8 &&
            passVal.length <= 100 &&
            PATRONES_VALIDACION.contrasena.test(passVal)
        );

        if (!forzarEvaluacion && confVal === '' && confInput.dataset.tocado !== '1') {
            confInput.classList.remove('is-valid', 'is-invalid');
            confInput.setCustomValidity('');
            return null;
        }

        if (contieneEmojis(confVal)) {
            return establecerEstadoCampo(confInput, 'No se permiten emojis ni símbolos especiales en este campo.');
        }

        // Nunca marcar verde si la contraseña principal está vacía o es inválida
        if (!passEsValida) {
            return establecerEstadoCampo(
                confInput,
                confVal && confVal !== passVal
                    ? 'Las contraseñas no coinciden. Escribe exactamente la misma contraseña.'
                    : 'La contraseña debe tener al menos 8 caracteres, incluyendo una letra mayúscula, una minúscula y un número.'
            );
        }

        if (!confVal || confVal !== passVal) {
            return establecerEstadoCampo(confInput, 'Las contraseñas no coinciden. Escribe exactamente la misma contraseña.');
        }

        return establecerEstadoCampo(confInput, null);
    };

    if (passInput) {
        const alCambiarPass = () => {
            evaluarPassword();
            if (confInput && (confInput.value.length > 0 || confInput.dataset.tocado === '1')) {
                evaluarConfirmacion(true);
            }
        };
        passInput.addEventListener('input', alCambiarPass);
        passInput.addEventListener('blur', alCambiarPass);
    }

    if (confInput) {
        const alCambiarConf = () => {
            confInput.dataset.tocado = '1';
            evaluarConfirmacion(true);
        };
        confInput.addEventListener('input', alCambiarConf);
        confInput.addEventListener('blur', alCambiarConf);
    }

    return {
        validar: () => {
            const errPass = evaluarPassword();
            const errConf = evaluarConfirmacion(true);
            return errPass || errConf;
        }
    };
}

// Limpia estilos e indicadores de validación de un formulario o modal
function limpiarValidacionFormulario(form) {
    if (!form) return;
    form.reset();
    form.classList.remove('was-validated');
    form.querySelectorAll('input, textarea, select').forEach(el => {
        el.classList.remove('is-valid', 'is-invalid');
        if (typeof el.setCustomValidity === 'function') {
            el.setCustomValidity('');
        }
        delete el.dataset.tocado;
    });
}

// Limpia solo los campos de contraseña y su validación tras un error
function limpiarCamposContrasena(...ids) {
    ids.forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        el.value = '';
        el.classList.remove('is-valid', 'is-invalid');
        if (typeof el.setCustomValidity === 'function') {
            el.setCustomValidity('');
        }
        delete el.dataset.tocado;
    });
}
