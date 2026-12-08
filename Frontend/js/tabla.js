// Estilos comunes para las tablas con DataTables en el sistema
function inyectarEstilosTabla() {
    if (document.getElementById('estilosTablaNorthwind')) {
        return;
    }

    const style = document.createElement('style');
    style.id = 'estilosTablaNorthwind';
    style.textContent = `
        table.dataTable thead th {
            background-color: #eaf1fb;
            color: #1e3a5f;
            border-bottom: 2px solid #cbdcf7;
        }
        table.dataTable thead tr.fila-filtros th {
            background-color: #f8fbff;
            padding: 0.35rem 0.5rem;
            font-weight: normal;
        }
        .page-item.active .page-link {
            background-color: #2563eb;
            border-color: #2563eb;
        }
        .page-link {
            color: #2563eb;
        }
        div.dt-container div.dt-search label i.bi-search {
            color: #475569;
        }
    `;
    document.head.appendChild(style);
}

// Agrega una fila de filtros por columna dentro del encabezado de la tabla
function agregarFiltrosEncabezado(api, columnasConfig) {
    const tableNode = api.table().node();
    const thead = tableNode ? tableNode.querySelector('thead') : null;
    if (!thead || thead.querySelector('tr.fila-filtros')) {
        return;
    }

    const filaFiltros = document.createElement('tr');
    filaFiltros.className = 'fila-filtros';

    api.columns().every(function (idx) {
        const columna = this;
        if (!columna.visible()) {
            return;
        }

        const colDef = (Array.isArray(columnasConfig) && columnasConfig[idx]) || {};
        const th = document.createElement('th');

        if (colDef.filtro === false || colDef.searchable === false) {
            filaFiltros.appendChild(th);
            return;
        }

        const etiqueta = `Filtrar ${colDef.title || 'columna'}`;

        if (Array.isArray(colDef.filtroOpciones)) {
            const select = document.createElement('select');
            select.className = 'form-select form-select-sm';
            select.setAttribute('aria-label', etiqueta);

            const optTodos = document.createElement('option');
            optTodos.value = '';
            optTodos.textContent = 'Todos';
            select.appendChild(optTodos);

            colDef.filtroOpciones.forEach(op => {
                const opt = document.createElement('option');
                opt.value = typeof op === 'object' ? op.value : op;
                opt.textContent = typeof op === 'object' ? op.label : op;
                select.appendChild(opt);
            });

            select.addEventListener('change', () => {
                const val = select.value;
                columna.search(val, { exact: Boolean(val) }).draw();
            });
            select.addEventListener('click', e => e.stopPropagation());
            th.appendChild(select);
        } else {
            const input = document.createElement('input');
            input.type = 'search';
            input.className = 'form-control form-control-sm';
            input.placeholder = colDef.filtroPlaceholder || 'Filtrar...';
            input.setAttribute('aria-label', etiqueta);

            input.addEventListener('input', () => {
                if (columna.search() !== input.value) {
                    columna.search(input.value).draw();
                }
            });
            input.addEventListener('click', e => e.stopPropagation());
            input.addEventListener('keydown', e => e.stopPropagation());
            th.appendChild(input);
        }

        filaFiltros.appendChild(th);
    });

    thead.appendChild(filaFiltros);
}

// Crea o actualiza una instancia reutilizable de DataTable con íconos y filtros en encabezado
function actualizarOCrearDataTable(instanciaActual, selector, opciones) {
    const datos = Array.isArray(opciones?.data) ? opciones.data : [];

    if (instanciaActual) {
        instanciaActual.clear();
        instanciaActual.rows.add(datos);
        instanciaActual.draw(false);
        return instanciaActual;
    }

    inyectarEstilosTabla();

    const entidad = opciones?.entidad || 'registros';
    const config = {
        data: datos,
        columns: opciones.columns,
        order: opciones?.order || [[0, 'asc']],
        orderCellsTop: true,
        pagingType: 'full_numbers',
        language: {
            search: '<i class="bi bi-search" title="Buscar" aria-label="Buscar"></i>',
            searchPlaceholder: 'Buscar...',
            lengthMenu: `Mostrar _MENU_ ${entidad}`,
            info: `Mostrando _START_ a _END_ de _TOTAL_ ${entidad}`,
            infoEmpty: `No hay ${entidad} disponibles`,
            infoFiltered: '(filtrado de _MAX_ registros totales)',
            zeroRecords: `No se encontraron ${entidad} coincidentes`,
            emptyTable: opciones?.emptyTable || `No hay ${entidad} disponibles`,
            paginate: {
                first: '<i class="bi bi-chevron-double-left" aria-hidden="true"></i>',
                previous: '<i class="bi bi-chevron-left" aria-hidden="true"></i>',
                next: '<i class="bi bi-chevron-right" aria-hidden="true"></i>',
                last: '<i class="bi bi-chevron-double-right" aria-hidden="true"></i>'
            },
            aria: {
                paginate: {
                    first: 'Primero',
                    previous: 'Anterior',
                    next: 'Siguiente',
                    last: 'Último'
                }
            }
        },
        initComplete: function () {
            agregarFiltrosEncabezado(this.api(), opciones.columns);
        }
    };

    if (typeof opciones?.createdRow === 'function') {
        config.createdRow = opciones.createdRow;
    }

    return new DataTable(selector, config);
}
