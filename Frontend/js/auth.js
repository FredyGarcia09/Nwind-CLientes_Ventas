// Verifica si hay sesión activa; si no, redirige al login
async function verificarSesion() {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/auth/GoogleOAuth/response`, {
            credentials: 'include'
        });

        if (respuesta.status === 401 || respuesta.status === 403) {
            window.location.href = 'login.html';
            return false;
        }

        if (!respuesta.ok) {
            throw new Error(`HTTP ${respuesta.status}`);
        }

        return true;
    } catch (error) {
        console.error('Error al verificar la sesión:', error);
        window.location.href = 'login.html';
        return false;
    }
}

// Muestra el nombre del usuario en la barra superior
async function cargarNombreUsuario() {
    try {
        const respuesta = await fetch(`${API_BASE_URL}/auth/GoogleOAuth/usuario`, {
            credentials: 'include'
        });

        if (respuesta.ok) {
            const data = await respuesta.json();
            if (data.nombre) {
                const usuarioInfo = document.getElementById('usuarioInfo');
                const usuarioNombre = document.getElementById('usuarioNombre');

                if (usuarioNombre) usuarioNombre.textContent = data.nombre;
                if (usuarioInfo) usuarioInfo.classList.remove('d-none');
            }
        }
    } catch (error) {
        console.error('Error al obtener el nombre del usuario:', error);
    }
}

// Configura el botón de cerrar sesión
function inicializarLogout() {
    const btnCerrar = document.getElementById('btnCerrarSesion');
    if (btnCerrar) {
        btnCerrar.addEventListener('click', () => {
            const returnUrl = new URL('login.html', window.location.href).href;
            window.location.href = `${API_BASE_URL}/auth/GoogleOAuth/logout?returnUrl=${encodeURIComponent(returnUrl)}`;
        });
    }
}
