(() => {
    const API_BASE = (window.APP_CONFIG && window.APP_CONFIG.apiBaseUrl)
    ? String(window.APP_CONFIG.apiBaseUrl).replace(/\/+$/, "")
    : ((typeof API_BASE_URL === "string" && API_BASE_URL.trim())
        ? API_BASE_URL.trim().replace(/\/+$/, "")
        : "https://localhost:7192");

    const ROLES_PERMITIDOS = ["Empleado", "Administrador"];

    let clientesCache = [];
    let modalInstancia = null;

    function escaparHtmlFallback(valor) {
        return String(valor ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function escapeTexto(valor) {
        if (typeof window.escapeHtml === "function") {
            return window.escapeHtml(valor);
        }
        return escaparHtmlFallback(valor);
    }

    function mostrarAlerta(mensaje, tipo = "danger") {
        if (typeof window.mostrarAlertaSegura === "function") {
            window.mostrarAlertaSegura("alertaContenedor", mensaje, tipo);
            return;
        }

        const contenedor = document.getElementById("alertaContenedor");
        if (!contenedor) {
            return;
        }

        contenedor.innerHTML = "";

        const alerta = document.createElement("div");
        alerta.className = `alert alert-${tipo} alert-dismissible fade show`;
        alerta.setAttribute("role", "alert");

        const texto = document.createElement("span");
        texto.textContent = String(mensaje ?? "");

        const btnCerrar = document.createElement("button");
        btnCerrar.type = "button";
        btnCerrar.className = "btn-close";
        btnCerrar.setAttribute("data-bs-dismiss", "alert");
        btnCerrar.setAttribute("aria-label", "Cerrar");

        alerta.appendChild(texto);
        alerta.appendChild(btnCerrar);
        contenedor.appendChild(alerta);
    }

    async function leerMensajeError(response, fallback) {
        try {
            const data = await response.json();
            if (data && typeof data.mensaje === "string" && data.mensaje.trim().length > 0) {
                return data.mensaje;
            }
            if (data && typeof data.message === "string" && data.message.trim().length > 0) {
                return data.message;
            }
            if (data && data.errors && typeof data.errors === "object") {
                const primero = Object.values(data.errors).flat().find(m => typeof m === "string" && m.trim().length > 0);
                if (primero) return primero;
            }
            if (data && typeof data.title === "string" && data.title.trim().length > 0) {
                return data.title;
            }
        } catch {
            // Si la respuesta no es JSON válido, se usa el mensaje por defecto
        }
        return fallback;
    }

    async function verificarAccesoPagina() {
        const fnGuarda = window.verificarAccesoPorRol
            || window.requerirRoles
            || window.protegerRuta;

        if (typeof fnGuarda === "function") {
            const autorizado = await fnGuarda(ROLES_PERMITIDOS);
            if (!autorizado) {
                return null;
            }

            const rolAuth = autorizado?.rol ?? autorizado?.role ?? autorizado?.Rol ?? "";
            const nombreSpan = document.getElementById("usuarioNombre");
            if (!nombreSpan) {
                const infoSpan = document.getElementById("usuarioInfo");
                if (infoSpan) {
                    const nombre = autorizado?.nombre ?? autorizado?.email ?? "Usuario";
                    infoSpan.textContent = rolAuth ? `${nombre} (${rolAuth})` : nombre;
                }
            }
            return { ...autorizado, rol: rolAuth };
        }

        try {
            const resp = await fetch(`${API_BASE}/api/Auth/me`, {
                method: "GET",
                credentials: "include"
            });

            if (resp.status === 401) {
                window.location.href = "login.html";
                return null;
            }

            if (resp.status === 403) {
                window.location.href = "catalogo.html";
                return null;
            }

            if (!resp.ok) {
                window.location.href = "login.html";
                return null;
            }

            const usuario = await resp.json();
            const rol = usuario?.rol ?? usuario?.role ?? usuario?.Rol;
            if (!ROLES_PERMITIDOS.includes(rol)) {
                window.location.href = "catalogo.html";
                return null;
            }

            const infoSpan = document.getElementById("usuarioInfo");
            if (infoSpan) {
                const nombre = usuario?.nombre ?? usuario?.email ?? "Usuario";
                infoSpan.textContent = `${nombre} (${rol})`;
            }

            return { ...usuario, rol };
        } catch {
            window.location.href = "login.html";
            return null;
        }
    }

    function obtenerDatosFormulario() {
        const modo = document.getElementById("modoEdicion")?.value || "crear";
        const customerId = (document.getElementById("customerId")?.value || "").trim().toUpperCase();
        const companyName = (document.getElementById("companyName")?.value || "").trim();
        const contactName = (document.getElementById("contactName")?.value || "").trim();
        const contactTitle = (document.getElementById("contactTitle")?.value || "").trim();
        const address = (document.getElementById("address")?.value || "").trim();
        const city = (document.getElementById("city")?.value || "").trim();
        const region = (document.getElementById("region")?.value || "").trim();
        const postalCode = (document.getElementById("postalCode")?.value || "").trim();
        const country = (document.getElementById("country")?.value || "").trim();
        const phone = (document.getElementById("phone")?.value || "").trim();
        const fax = (document.getElementById("fax")?.value || "").trim();

        if (modo === "crear") {
            if (!/^[A-Z]{5}$/.test(customerId)) {
                return { error: "El Customer ID debe tener exactamente 5 letras (A-Z)." };
            }
        }

        if (!companyName || companyName.length > 40) {
            return { error: "El nombre de la empresa es obligatorio y máximo de 40 caracteres." };
        }

        const limites = [
            { valor: contactName, max: 30, nombre: "Contacto" },
            { valor: contactTitle, max: 30, nombre: "Cargo de contacto" },
            { valor: address, max: 60, nombre: "Dirección" },
            { valor: city, max: 15, nombre: "Ciudad" },
            { valor: region, max: 15, nombre: "Región" },
            { valor: postalCode, max: 10, nombre: "Código postal" },
            { valor: country, max: 15, nombre: "País" },
            { valor: phone, max: 24, nombre: "Teléfono" },
            { valor: fax, max: 24, nombre: "Fax" }
        ];

        for (const campo of limites) {
            if (campo.valor.length > campo.max) {
                return { error: `${campo.nombre} excede el máximo de ${campo.max} caracteres.` };
            }
        }

        const payload = {
            companyName,
            contactName: contactName || null,
            contactTitle: contactTitle || null,
            address: address || null,
            city: city || null,
            region: region || null,
            postalCode: postalCode || null,
            country: country || null,
            phone: phone || null,
            fax: fax || null
        };

        if (modo === "crear") {
            payload.customerId = customerId;
        }

        return { modo, customerId, payload };
    }

    function renderizarTabla() {
        const tbody = document.getElementById("tablaClientesBody");
        if (!tbody) {
            return;
        }

        const textoBusqueda = (document.getElementById("inputBuscar")?.value || "").trim().toLowerCase();
        const filtroEstado = document.getElementById("selectEstado")?.value || "todos";

        const filtrados = clientesCache.filter((c) => {
            const activo = Boolean(c.activo ?? c.Activo ?? true);
            if (filtroEstado === "activos" && !activo) {
                return false;
            }
            if (filtroEstado === "baja" && activo) {
                return false;
            }

            if (!textoBusqueda) {
                return true;
            }

            const id = String(c.customerId ?? c.CustomerId ?? "").toLowerCase();
            const empresa = String(c.companyName ?? c.CompanyName ?? "").toLowerCase();
            const contacto = String(c.contactName ?? c.ContactName ?? "").toLowerCase();
            const ciudad = String(c.city ?? c.City ?? "").toLowerCase();
            const pais = String(c.country ?? c.Country ?? "").toLowerCase();

            return id.includes(textoBusqueda)
                || empresa.includes(textoBusqueda)
                || contacto.includes(textoBusqueda)
                || ciudad.includes(textoBusqueda)
                || pais.includes(textoBusqueda);
        });

        tbody.innerHTML = "";

        if (filtrados.length === 0) {
            const tr = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 7;
            td.className = "text-center text-muted py-4";
            td.textContent = "No se encontraron clientes con los filtros seleccionados.";
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }

        for (const c of filtrados) {
            const id = String(c.customerId ?? c.CustomerId ?? "");
            const empresa = String(c.companyName ?? c.CompanyName ?? "");
            const contacto = String(c.contactName ?? c.ContactName ?? "—");
            const ciudad = String(c.city ?? c.City ?? "");
            const pais = String(c.country ?? c.Country ?? "");
            const ubicacion = [ciudad, pais].filter(Boolean).join(", ") || "—";
            const telefono = String(c.phone ?? c.Phone ?? "—");
            const activo = Boolean(c.activo ?? c.Activo ?? true);

            const tr = document.createElement("tr");
            if (!activo) {
                tr.classList.add("table-secondary");
            }

            const tdId = document.createElement("td");
            tdId.className = "fw-semibold";
            tdId.textContent = id;

            const tdEmpresa = document.createElement("td");
            tdEmpresa.textContent = empresa;

            const tdContacto = document.createElement("td");
            tdContacto.textContent = contacto;

            const tdUbicacion = document.createElement("td");
            tdUbicacion.textContent = ubicacion;

            const tdTelefono = document.createElement("td");
            tdTelefono.textContent = telefono;

            const tdEstado = document.createElement("td");
            const badge = document.createElement("span");
            badge.className = activo ? "badge bg-success" : "badge bg-danger";
            badge.textContent = activo ? "Activo" : "Dado de baja";
            tdEstado.appendChild(badge);

            const tdAcciones = document.createElement("td");
            tdAcciones.className = "text-end";

            const btnEditar = document.createElement("button");
            btnEditar.type = "button";
            btnEditar.className = "btn btn-sm btn-outline-primary me-1";
            btnEditar.textContent = "Editar";
            btnEditar.addEventListener("click", () => abrirModalEditar(c));

            const btnEstado = document.createElement("button");
            btnEstado.type = "button";
            btnEstado.className = activo ? "btn btn-sm btn-outline-danger" : "btn btn-sm btn-outline-success";
            btnEstado.textContent = activo ? "Dar de baja" : "Reactivar";
            btnEstado.addEventListener("click", () => cambiarEstadoCliente(id, activo));

            tdAcciones.appendChild(btnEditar);
            tdAcciones.appendChild(btnEstado);

            tr.appendChild(tdId);
            tr.appendChild(tdEmpresa);
            tr.appendChild(tdContacto);
            tr.appendChild(tdUbicacion);
            tr.appendChild(tdTelefono);
            tr.appendChild(tdEstado);
            tr.appendChild(tdAcciones);

            tbody.appendChild(tr);
        }
    }

    async function cargarClientes() {
        try {
            const resp = await fetch(`${API_BASE}/api/Customers`, {
                method: "GET",
                credentials: "include"
            });

            if (!resp.ok) {
                const msg = await leerMensajeError(resp, "No se pudo cargar el listado de clientes.");
                mostrarAlerta(msg, "danger");
                return;
            }

            clientesCache = await resp.json();
            renderizarTabla();
        } catch {
            mostrarAlerta("Error de conexión al consultar los clientes.", "danger");
        }
    }

    function prepararModalNuevo() {
        document.getElementById("modoEdicion").value = "crear";
        document.getElementById("modalClienteTitulo").textContent = "Nuevo Cliente";

        const inputId = document.getElementById("customerId");
        inputId.value = "";
        inputId.disabled = false;

        document.getElementById("companyName").value = "";
        document.getElementById("contactName").value = "";
        document.getElementById("contactTitle").value = "";
        document.getElementById("address").value = "";
        document.getElementById("city").value = "";
        document.getElementById("region").value = "";
        document.getElementById("postalCode").value = "";
        document.getElementById("country").value = "";
        document.getElementById("phone").value = "";
        document.getElementById("fax").value = "";
    }

    function abrirModalEditar(cliente) {
        document.getElementById("modoEdicion").value = "editar";
        document.getElementById("modalClienteTitulo").textContent = "Editar Cliente";

        const inputId = document.getElementById("customerId");
        inputId.value = cliente.customerId ?? cliente.CustomerId ?? "";
        inputId.disabled = true;

        document.getElementById("companyName").value = cliente.companyName ?? cliente.CompanyName ?? "";
        document.getElementById("contactName").value = cliente.contactName ?? cliente.ContactName ?? "";
        document.getElementById("contactTitle").value = cliente.contactTitle ?? cliente.ContactTitle ?? "";
        document.getElementById("address").value = cliente.address ?? cliente.Address ?? "";
        document.getElementById("city").value = cliente.city ?? cliente.City ?? "";
        document.getElementById("region").value = cliente.region ?? cliente.Region ?? "";
        document.getElementById("postalCode").value = cliente.postalCode ?? cliente.PostalCode ?? "";
        document.getElementById("country").value = cliente.country ?? cliente.Country ?? "";
        document.getElementById("phone").value = cliente.phone ?? cliente.Phone ?? "";
        document.getElementById("fax").value = cliente.fax ?? cliente.Fax ?? "";

        if (modalInstancia) {
            modalInstancia.show();
        }
    }

    async function guardarCliente(event) {
        event.preventDefault();

        const validacion = obtenerDatosFormulario();
        if (validacion.error) {
            mostrarAlerta(validacion.error, "warning");
            return;
        }

        const { modo, customerId, payload } = validacion;
        const url = modo === "crear"
            ? `${API_BASE}/api/Customers`
            : `${API_BASE}/api/Customers/${encodeURIComponent(customerId)}`;
        const metodo = modo === "crear" ? "POST" : "PUT";

        try {
            const resp = await fetch(url, {
                method: metodo,
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify(payload)
            });

            if (!resp.ok) {
                const msg = await leerMensajeError(resp, "No se pudo guardar el cliente.");
                mostrarAlerta(msg, "danger");
                return;
            }

            if (modalInstancia) {
                modalInstancia.hide();
            }

            mostrarAlerta(
                modo === "crear" ? "Cliente registrado correctamente." : "Cliente actualizado correctamente.",
                "success"
            );
            await cargarClientes();
        } catch {
            mostrarAlerta("Error de conexión al guardar el cliente.", "danger");
        }
    }

    async function cambiarEstadoCliente(customerId, estaActivo) {
        const accion = estaActivo ? "baja" : "reactivar";
        const textoConfirmacion = estaActivo
            ? `¿Confirmas dar de baja lógica al cliente ${customerId}?`
            : `¿Confirmas reactivar al cliente ${customerId}?`;

        if (!window.confirm(textoConfirmacion)) {
            return;
        }

        try {
            const resp = await fetch(
                `${API_BASE}/api/Customers/${encodeURIComponent(customerId)}/${accion}`,
                {
                    method: "PATCH",
                    credentials: "include"
                }
            );

            if (!resp.ok) {
                const msg = await leerMensajeError(resp, "No se pudo actualizar el estado del cliente.");
                mostrarAlerta(msg, "danger");
                return;
            }

            mostrarAlerta(
                estaActivo ? "Cliente dado de baja lógica." : "Cliente reactivado.",
                "success"
            );
            await cargarClientes();
        } catch {
            mostrarAlerta("Error de conexión al cambiar el estado del cliente.", "danger");
        }
    }

    async function cerrarSesion() {
        try {
            await fetch(`${API_BASE}/api/Auth/logout`, {
                method: "POST",
                credentials: "include"
            });
        } catch {
            // Ignora error de red al cerrar sesión
        } finally {
            window.location.href = "login.html";
        }
    }

    document.addEventListener("DOMContentLoaded", async () => {
        const modalEl = document.getElementById("modalCliente");
        if (modalEl && window.bootstrap) {
            modalInstancia = new window.bootstrap.Modal(modalEl);
        }

        document.getElementById("btnNuevoCliente")?.addEventListener("click", prepararModalNuevo);
        document.getElementById("formCliente")?.addEventListener("submit", guardarCliente);
        document.getElementById("inputBuscar")?.addEventListener("input", renderizarTabla);
        document.getElementById("selectEstado")?.addEventListener("change", renderizarTabla);

        if (typeof window.inicializarLogout === "function") {
            window.inicializarLogout();
        } else {
            document.getElementById("btnCerrarSesion")?.addEventListener("click", cerrarSesion);
            document.getElementById("btnLogout")?.addEventListener("click", cerrarSesion);
        }

        const sesion = await verificarAccesoPagina();
        if (sesion) {
            document.getElementById("contenidoPrincipal")?.classList.remove("d-none");
            await cargarClientes();
        }
    });
})();