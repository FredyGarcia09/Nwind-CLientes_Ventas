(() => {
    const API_BASE = (window.APP_CONFIG && window.APP_CONFIG.apiBaseUrl)
    ? String(window.APP_CONFIG.apiBaseUrl).replace(/\/+$/, "")
    : ((typeof API_BASE_URL === "string" && API_BASE_URL.trim())
        ? API_BASE_URL.trim().replace(/\/+$/, "")
        : "https://localhost:7192");

    const ROLES_PERMITIDOS = ["Cliente", "Empleado", "Administrador"];

    let usuarioActual = null;
    let tablaVentas = null;
    let productosDisponibles = [];
    let clientesActivosMap = new Map();
    let itemsVentaActual = [];
    let modalDetalleInstancia = null;
    let modalNuevaVentaInstancia = null;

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

    function mostrarAlerta(mensaje, tipo = "danger", contenedorId = "alertaContenedor") {
        if (typeof window.mostrarAlertaSegura === "function") {
            window.mostrarAlertaSegura(contenedorId, mensaje, tipo);
            return;
        }

        const contenedor = document.getElementById(contenedorId) || document.getElementById("alertaContenedor");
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
            // Si no es JSON válido, se usa el mensaje por defecto
        }
        return fallback;
    }

    function esStaff(rol) {
        return rol === "Empleado" || rol === "Administrador";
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

    function configurarVistaPorRol(rol) {
        const navClientes = document.getElementById("navClientesItem");
        const btnNuevaVenta = document.getElementById("btnNuevaVenta");
        const titulo = document.getElementById("tituloVentas");

        if (esStaff(rol)) {
            if (navClientes) navClientes.classList.remove("d-none");
            if (btnNuevaVenta) btnNuevaVenta.classList.remove("d-none");
            if (titulo) titulo.textContent = "Historial y Registro de Ventas";
        } else {
            if (navClientes) navClientes.classList.add("d-none");
            if (btnNuevaVenta) btnNuevaVenta.classList.add("d-none");
            if (titulo) titulo.textContent = "Mis compras";
            document.title = "Mis compras - Northwind";
        }
    }

    function formatearMoneda(valor) {
        const num = Number(valor ?? 0);
        return num.toLocaleString("es-MX", { style: "currency", currency: "MXN" });
    }

    function formatearFecha(fechaIso) {
        if (!fechaIso) return "—";
        const fecha = new Date(fechaIso);
        if (Number.isNaN(fecha.getTime())) return String(fechaIso);
        return fecha.toLocaleDateString("es-MX");
    }

    function obtenerColumnasVentas(staff) {
        const columnas = [
            {
                title: "Pedido #",
                data: v => Number(v.orderId ?? v.OrderId ?? 0),
                render: (valor, type) => {
                    if (type === "display") return `<span class="fw-semibold">#${valor}</span>`;
                    if (type === "filter") return `#${valor}`;
                    return valor;
                }
            },
            {
                title: "Fecha",
                data: v => v.orderDate ?? v.OrderDate ?? "",
                render: (valor, type) => (type === "display" || type === "filter")
                    ? formatearFecha(valor)
                    : (valor || "")
            }
        ];

        if (staff) {
            columnas.push({
                title: "Cliente",
                data: v => v.customerCompanyName
                    ? `${v.customerCompanyName} (${v.customerId ?? ""})`
                    : (v.customerId ?? "—"),
                render: (valor, type) => type === "display" ? escapeTexto(valor) : valor
            });
        }

        columnas.push(
            {
                title: "Paquetería",
                data: v => v.shipperName ?? v.ShipperName ?? "—",
                render: (valor, type) => type === "display" ? escapeTexto(valor) : valor
            },
            {
                title: "Total",
                data: v => Number(v.total ?? v.Total ?? 0),
                className: "text-end",
                render: (valor, type) => {
                    if (type === "display") return `<span class="fw-semibold">${formatearMoneda(valor)}</span>`;
                    if (type === "filter") return formatearMoneda(valor);
                    return valor;
                }
            },
            {
                title: "Detalle",
                data: null,
                orderable: false,
                searchable: false,
                className: "text-end",
                render: (data, type, row) => {
                    const id = Number(row.orderId ?? row.OrderId ?? 0);
                    return `
                        <button type="button" class="btn btn-sm btn-outline-primary btn-ver-detalle" data-id="${id}" title="Ver detalle">
                            <i class="bi bi-eye me-1"></i>Ver detalle
                        </button>
                    `;
                }
            }
        );

        return columnas;
    }

    function renderizarTablaVentas(ventas) {
        const staff = esStaff(usuarioActual?.rol);
        const datos = Array.isArray(ventas) ? ventas : [];

        tablaVentas = actualizarOCrearDataTable(tablaVentas, "#tablaVentas", {
            entidad: staff ? "ventas" : "compras",
            emptyTable: staff
                ? "No hay ventas registradas para mostrar."
                : "Aún no has realizado ninguna compra.",
            order: [[1, "desc"], [0, "desc"]],
            data: datos,
            columns: obtenerColumnasVentas(staff)
        });
    }

    async function cargarVentas() {
        try {
            const resp = await fetch(`${API_BASE}/api/Orders`, {
                method: "GET",
                credentials: "include"
            });

            if (!resp.ok) {
                const msg = await leerMensajeError(resp, "No se pudieron cargar las ventas.");
                mostrarAlerta(msg, "danger");
                return;
            }

            const ventas = await resp.json();
            renderizarTablaVentas(ventas);
        } catch {
            mostrarAlerta("Error de conexión al consultar las ventas.", "danger");
        }
    }

    async function abrirDetalleVenta(orderId) {
        try {
            const resp = await fetch(`${API_BASE}/api/Orders/${encodeURIComponent(orderId)}`, {
                method: "GET",
                credentials: "include"
            });

            if (!resp.ok) {
                const msg = await leerMensajeError(resp, "No se pudo obtener el detalle del pedido.");
                mostrarAlerta(msg, "danger");
                return;
            }

            const pedido = await resp.json();
            document.getElementById("modalDetalleTitulo").textContent = `Detalle del Pedido #${pedido.orderId}`;

            const infoEnvio = document.getElementById("infoEnvioDetalle");
            if (infoEnvio) {
                const destino = [
                    pedido.shipName,
                    pedido.shipAddress,
                    pedido.shipCity,
                    pedido.shipRegion,
                    pedido.shipPostalCode,
                    pedido.shipCountry
                ].filter(Boolean).join(", ");
                const paqueteria = pedido.shipperName || "Sin especificar";
                const resumen = [
                    `Destino: ${destino || "—"}`,
                    `Paquetería: ${paqueteria}`,
                    `Total: ${formatearMoneda(pedido.total)}`
                ];
                if (esStaff(usuarioActual?.rol) && pedido.employeeName) {
                    resumen.push(`Atendió: ${pedido.employeeName}`);
                }
                infoEnvio.textContent = resumen.join(" | ");
            }

            const tbodyDetalle = document.getElementById("tablaDetalleBody");
            tbodyDetalle.innerHTML = "";

            const detalles = Array.isArray(pedido.detalles) ? pedido.detalles : [];
            for (const d of detalles) {
                const tr = document.createElement("tr");

                const tdProd = document.createElement("td");
                tdProd.textContent = d.productName ?? "Producto no disponible";

                const tdPrecio = document.createElement("td");
                tdPrecio.className = "text-end";
                tdPrecio.textContent = formatearMoneda(d.unitPrice);

                const tdCant = document.createElement("td");
                tdCant.className = "text-end";
                tdCant.textContent = String(d.quantity);

                const tdSub = document.createElement("td");
                tdSub.className = "text-end";
                tdSub.textContent = formatearMoneda(d.subtotal);

                tr.appendChild(tdProd);
                tr.appendChild(tdPrecio);
                tr.appendChild(tdCant);
                tr.appendChild(tdSub);
                tbodyDetalle.appendChild(tr);
            }

            if (modalDetalleInstancia) {
                modalDetalleInstancia.show();
            }
        } catch {
            mostrarAlerta("Error de conexión al consultar el detalle del pedido.", "danger");
        }
    }

    async function cargarCatalogoParaVenta() {
        const selectCliente = document.getElementById("selectClienteVenta");
        const selectShipper = document.getElementById("selectShipperVenta");
        const selectProducto = document.getElementById("selectProductoVenta");

        try {
            const [respClientes, respShippers, respProductos] = await Promise.all([
                fetch(`${API_BASE}/api/Customers`, { credentials: "include" }),
                fetch(`${API_BASE}/api/Shippers`, { credentials: "include" }),
                fetch(`${API_BASE}/api/Products`, { credentials: "include" })
            ]);

            if (respClientes.ok && selectCliente) {
                const clientes = await respClientes.json();
                clientesActivosMap.clear();
                selectCliente.innerHTML = '<option value="">Selecciona un cliente activo...</option>';
                for (const c of clientes) {
                    const activo = Boolean(c.activo ?? c.Activo ?? true);
                    if (!activo) continue;
                    const id = c.customerId ?? c.CustomerId;
                    const empresa = String(c.companyName ?? c.CompanyName ?? "").trim();
                    clientesActivosMap.set(id, c);
                    const opt = document.createElement("option");
                    opt.value = id;
                    opt.textContent = `${empresa || c.contactName || id} (${id})`;
                    selectCliente.appendChild(opt);
                }
            }

            if (respShippers.ok && selectShipper) {
                const shippers = await respShippers.json();
                selectShipper.innerHTML = '<option value="">Sin especificar</option>';
                for (const s of shippers) {
                    const opt = document.createElement("option");
                    opt.value = String(s.shipperId ?? s.ShipperId);
                    opt.textContent = s.companyName ?? s.CompanyName;
                    selectShipper.appendChild(opt);
                }
            }

            if (respProductos.ok && selectProducto) {
                const prods = await respProductos.json();
                productosDisponibles = Array.isArray(prods)
                    ? prods.filter(p => !(p.discontinued ?? p.Discontinued) && Number(p.unitsInStock ?? p.UnitsInStock ?? 0) > 0)
                    : [];

                selectProducto.innerHTML = '<option value="">Selecciona un producto...</option>';
                for (const p of productosDisponibles) {
                    const id = p.productId ?? p.ProductId;
                    const nombre = p.productName ?? p.ProductName;
                    const stock = p.unitsInStock ?? p.UnitsInStock ?? 0;
                    const precio = p.unitPrice ?? p.UnitPrice ?? 0;
                    const opt = document.createElement("option");
                    opt.value = String(id);
                    opt.textContent = `${nombre} — ${formatearMoneda(precio)} (Stock: ${stock})`;
                    selectProducto.appendChild(opt);
                }
            }
        } catch {
            mostrarAlerta("No se pudieron cargar los datos auxiliares para registrar la venta.", "warning");
        }
    }

    function renderizarItemsVenta() {
        const tbody = document.getElementById("tablaItemsVentaBody");
        if (!tbody) return;

        tbody.innerHTML = "";

        if (itemsVentaActual.length === 0) {
            const tr = document.createElement("tr");
            const td = document.createElement("td");
            td.colSpan = 4;
            td.className = "text-center text-muted py-2";
            td.textContent = "Sin productos agregados.";
            tr.appendChild(td);
            tbody.appendChild(tr);
            return;
        }

        itemsVentaActual.forEach((item, idx) => {
            const tr = document.createElement("tr");

            const tdNombre = document.createElement("td");
            tdNombre.textContent = item.productName;

            const tdPrecio = document.createElement("td");
            tdPrecio.className = "text-end";
            tdPrecio.textContent = formatearMoneda(item.unitPrice);

            const tdCant = document.createElement("td");
            tdCant.className = "text-end";
            tdCant.textContent = String(item.quantity);

            const tdQuitar = document.createElement("td");
            tdQuitar.className = "text-end";
            const btnQuitar = document.createElement("button");
            btnQuitar.type = "button";
            btnQuitar.className = "btn btn-sm btn-outline-danger";
            btnQuitar.textContent = "Quitar";
            btnQuitar.addEventListener("click", () => {
                itemsVentaActual.splice(idx, 1);
                renderizarItemsVenta();
            });
            tdQuitar.appendChild(btnQuitar);

            tr.appendChild(tdNombre);
            tr.appendChild(tdPrecio);
            tr.appendChild(tdCant);
            tr.appendChild(tdQuitar);
            tbody.appendChild(tr);
        });
    }

    function agregarItemVenta() {
        const selectProducto = document.getElementById("selectProductoVenta");
        const inputCantidad = document.getElementById("cantidadProductoVenta");

        const productId = Number.parseInt(selectProducto?.value || "", 10);
        const cantidad = Number.parseInt(inputCantidad?.value || "", 10);

        if (!Number.isInteger(productId) || productId <= 0) {
            mostrarAlerta("Selecciona un producto válido.", "warning", "alertaModalNuevaVenta");
            return;
        }

        if (!Number.isInteger(cantidad) || cantidad <= 0) {
            mostrarAlerta("La cantidad debe ser un número entero mayor a 0.", "warning", "alertaModalNuevaVenta");
            return;
        }

        const prodInfo = productosDisponibles.find(p => (p.productId ?? p.ProductId) === productId);
        if (!prodInfo) {
            mostrarAlerta("El producto seleccionado no está disponible.", "warning", "alertaModalNuevaVenta");
            return;
        }

        const stockMax = Number(prodInfo.unitsInStock ?? prodInfo.UnitsInStock ?? 0);
        const existente = itemsVentaActual.find(x => x.productId === productId);
        const cantidadTotal = (existente ? existente.quantity : 0) + cantidad;

        if (cantidadTotal > stockMax) {
            mostrarAlerta(`La cantidad (${cantidadTotal}) supera el stock disponible (${stockMax}).`, "warning", "alertaModalNuevaVenta");
            return;
        }

        if (existente) {
            existente.quantity = cantidadTotal;
        } else {
            itemsVentaActual.push({
                productId,
                productName: prodInfo.productName ?? prodInfo.ProductName,
                unitPrice: prodInfo.unitPrice ?? prodInfo.UnitPrice ?? 0,
                quantity: cantidad
            });
        }

        renderizarItemsVenta();
    }

    async function enviarNuevaVenta(event) {
        event.preventDefault();

        const customerId = (document.getElementById("selectClienteVenta")?.value || "").trim().toUpperCase();
        const shipViaRaw = (document.getElementById("selectShipperVenta")?.value || "").trim();
        const shipName = (document.getElementById("shipNameVenta")?.value || "").trim();
        const shipAddress = (document.getElementById("shipAddressVenta")?.value || "").trim();
        const shipCity = (document.getElementById("shipCityVenta")?.value || "").trim();
        const shipRegion = (document.getElementById("shipRegionVenta")?.value || "").trim();
        const shipPostalCode = (document.getElementById("shipPostalCodeVenta")?.value || "").trim();
        const shipCountry = (document.getElementById("shipCountryVenta")?.value || "").trim();

        if (!/^[A-Z]{5}$/.test(customerId)) {
            mostrarAlerta("Debes seleccionar un cliente válido de 5 caracteres.", "warning", "alertaModalNuevaVenta");
            return;
        }

        if (itemsVentaActual.length === 0) {
            mostrarAlerta("Agrega al menos un producto a la venta.", "warning", "alertaModalNuevaVenta");
            return;
        }

        if (shipName.length > 40 || shipAddress.length > 60 || shipCity.length > 15 ||
            shipRegion.length > 15 || shipPostalCode.length > 10 || shipCountry.length > 15) {
            mostrarAlerta("Revisa la longitud máxima de los campos de envío.", "warning", "alertaModalNuevaVenta");
            return;
        }

        if (typeof window.contieneEmojis === "function" && typeof window.contieneHtmlOPeligro === "function") {
            const camposEnvio = [shipName, shipAddress, shipCity, shipRegion, shipPostalCode, shipCountry];
            if (camposEnvio.some(val => window.contieneEmojis(val) || window.contieneHtmlOPeligro(val))) {
                mostrarAlerta("Los campos de envío contienen caracteres o símbolos no permitidos.", "warning", "alertaModalNuevaVenta");
                return;
            }
        }

        const payload = {
            customerId,
            shipVia: shipViaRaw ? Number.parseInt(shipViaRaw, 10) : null,
            shipName: shipName || null,
            shipAddress: shipAddress || null,
            shipCity: shipCity || null,
            shipRegion: shipRegion || null,
            shipPostalCode: shipPostalCode || null,
            shipCountry: shipCountry || null,
            detalles: itemsVentaActual.map(i => ({
                productId: i.productId,
                quantity: i.quantity
            }))
        };

        try {
            const resp = await fetch(`${API_BASE}/api/Orders`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify(payload)
            });

            if (!resp.ok) {
                const msg = await leerMensajeError(resp, "No se pudo registrar la venta.");
                mostrarAlerta(msg, "danger", "alertaModalNuevaVenta");
                return;
            }

            if (modalNuevaVentaInstancia) {
                modalNuevaVentaInstancia.hide();
            }

            itemsVentaActual = [];
            renderizarItemsVenta();
            document.getElementById("formNuevaVenta")?.reset();

            mostrarAlerta("Venta registrada correctamente.", "success");
            await Promise.all([cargarVentas(), cargarCatalogoParaVenta()]);
        } catch {
            mostrarAlerta("Error de conexión al registrar la venta.", "danger", "alertaModalNuevaVenta");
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
        const detEl = document.getElementById("modalDetalleVenta");
        if (detEl && window.bootstrap) {
            modalDetalleInstancia = new window.bootstrap.Modal(detEl);
        }

        const ventaEl = document.getElementById("modalNuevaVenta");
        if (ventaEl && window.bootstrap) {
            modalNuevaVentaInstancia = new window.bootstrap.Modal(ventaEl);
        }

        document.getElementById("btnNuevaVenta")?.addEventListener("click", () => {
            const alertaModal = document.getElementById("alertaModalNuevaVenta");
            if (alertaModal) alertaModal.textContent = "";
        });
        document.getElementById("btnAgregarItemVenta")?.addEventListener("click", agregarItemVenta);
        document.getElementById("tablaVentas")?.addEventListener("click", event => {
            const btnDetalle = event.target.closest(".btn-ver-detalle");
            if (btnDetalle) {
                const orderId = Number(btnDetalle.dataset.id);
                if (orderId > 0) abrirDetalleVenta(orderId);
            }
        });
        document.getElementById("selectClienteVenta")?.addEventListener("change", event => {
            const cliente = clientesActivosMap.get(event.target.value);
            if (!cliente) return;
            const asignar = (id, val) => {
                const el = document.getElementById(id);
                if (el) el.value = val || "";
            };
            asignar("shipNameVenta", cliente.companyName ?? cliente.CompanyName);
            asignar("shipAddressVenta", cliente.address ?? cliente.Address);
            asignar("shipCityVenta", cliente.city ?? cliente.City);
            asignar("shipRegionVenta", cliente.region ?? cliente.Region);
            asignar("shipPostalCodeVenta", cliente.postalCode ?? cliente.PostalCode);
            asignar("shipCountryVenta", cliente.country ?? cliente.Country);
        });
        document.getElementById("formNuevaVenta")?.addEventListener("submit", enviarNuevaVenta);

        if (typeof window.inicializarLogout === "function") {
            window.inicializarLogout();
        } else {
            document.getElementById("btnCerrarSesion")?.addEventListener("click", cerrarSesion);
            document.getElementById("btnLogout")?.addEventListener("click", cerrarSesion);
        }

        usuarioActual = await verificarAccesoPagina();
        if (usuarioActual) {
            document.getElementById("contenidoPrincipal")?.classList.remove("d-none");
            configurarVistaPorRol(usuarioActual.rol);
            await cargarVentas();
            if (esStaff(usuarioActual.rol)) {
                await cargarCatalogoParaVenta();
            }
        }
    });
})();