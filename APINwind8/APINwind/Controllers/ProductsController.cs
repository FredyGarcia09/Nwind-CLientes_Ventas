using APINwind.Data;
using APINwind.DTOs.Catalogo;
using APINwind.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace APINwind.Controllers
{
    [Authorize(Policy = "loggedIn")]
    [Route("api/[controller]")]
    [ApiController]
    public class ProductsController : ControllerBase
    {
        private readonly ContextoBD _context;

        public ProductsController(ContextoBD context)
        {
            _context = context;
        }

        // GET: api/Products (solo para gestión interna)
        [Authorize(Policy = "loggedIn", Roles = "Empleado,Administrador")]
        [HttpGet]
        public async Task<ActionResult<IEnumerable<ProductoListadoDto>>> GetProducts()
        {
            return await _context.Products
                .AsNoTracking()
                .OrderBy(p => p.ProductId)
                .Select(p => new ProductoListadoDto
                {
                    ProductId = p.ProductId,
                    ProductName = p.ProductName,
                    SupplierId = p.SupplierId,
                    Supplier = p.Supplier != null ? p.Supplier.CompanyName : "Sin proveedor",
                    CategoryId = p.CategoryId,
                    Category = p.Category != null ? p.Category.CategoryName : "Sin categoría",
                    QuantityPerUnit = p.QuantityPerUnit,
                    UnitPrice = p.UnitPrice,
                    UnitsInStock = p.UnitsInStock,
                    UnitsOnOrder = p.UnitsOnOrder,
                    ReorderLevel = p.ReorderLevel,
                    Discontinued = p.Discontinued ?? false
                })
                .ToListAsync();
        }

        // GET: api/Products/paginados?p=1&filtro=chai
        [HttpGet]
        [Route("paginados")]
        public async Task<ActionResult<object>> GetProductsPaginados([FromQuery] int p = 1, [FromQuery] string? filtro = null)
        {
            if (p < 1)
            {
                p = 1;
            }

            const int tamanioPagina = 18;
            var consulta = _context.Products.AsNoTracking();
            string? termino = ValidacionCatalogoHelper.LimpiarFiltro(filtro);

            if (!string.IsNullOrEmpty(termino))
            {
                consulta = consulta.Where(prod =>
                    prod.ProductName.Contains(termino) ||
                    (prod.Category != null && prod.Category.CategoryName.Contains(termino)) ||
                    (prod.Supplier != null && prod.Supplier.CompanyName.Contains(termino)));
            }

            int totalRegistros = await consulta.CountAsync();

            var productos = await consulta
                .OrderBy(prod => prod.ProductId)
                .Skip((p - 1) * tamanioPagina)
                .Take(tamanioPagina)
                .Select(prod => new ProductoCatalogoDto
                {
                    ProductId = prod.ProductId,
                    ProductName = prod.ProductName,
                    Supplier = prod.Supplier != null ? prod.Supplier.CompanyName : "Sin proveedor",
                    Category = prod.Category != null ? prod.Category.CategoryName : "Sin categoría",
                    QuantityPerUnit = prod.QuantityPerUnit,
                    UnitPrice = prod.UnitPrice,
                    UnitsInStock = prod.UnitsInStock,
                    Discontinued = prod.Discontinued ?? false
                })
                .ToListAsync();

            return Ok(new
            {
                pagina = p,
                tamanioPagina,
                totalRegistros,
                hayMas = (p * tamanioPagina) < totalRegistros,
                productos
            });
        }

        // GET: api/Products/catalogo/5
        [HttpGet("catalogo/{id}")]
        public async Task<ActionResult<ProductoCatalogoDto>> GetProductoCatalogo(int id)
        {
            if (id <= 0)
            {
                return BadRequest(new { mensaje = "El identificador del producto no es válido." });
            }

            var producto = await ObtenerCatalogoPorIdAsync(id);
            if (producto == null)
            {
                return NotFound(new { mensaje = "No se encontró el producto solicitado." });
            }

            return Ok(producto);
        }

        // GET: api/Products/5
        [HttpGet("{id}")]
        public async Task<IActionResult> GetProduct(int id)
        {
            if (id <= 0)
            {
                return BadRequest(new { mensaje = "El identificador del producto no es válido." });
            }

            // Si quien consulta es cliente, se omiten campos internos de inventario y reorden
            if (!EsPersonalAutorizado())
            {
                var productoPublico = await ObtenerCatalogoPorIdAsync(id);
                if (productoPublico == null)
                {
                    return NotFound(new { mensaje = "No se encontró el producto solicitado." });
                }

                return Ok(productoPublico);
            }

            var producto = await _context.Products
                .AsNoTracking()
                .Where(p => p.ProductId == id)
                .Select(p => new ProductoDetalleDto
                {
                    ProductId = p.ProductId,
                    ProductName = p.ProductName,
                    SupplierId = p.SupplierId,
                    CategoryId = p.CategoryId,
                    QuantityPerUnit = p.QuantityPerUnit,
                    UnitPrice = p.UnitPrice,
                    UnitsInStock = p.UnitsInStock,
                    UnitsOnOrder = p.UnitsOnOrder,
                    ReorderLevel = p.ReorderLevel,
                    Discontinued = p.Discontinued ?? false
                })
                .FirstOrDefaultAsync();

            if (producto == null)
            {
                return NotFound(new { mensaje = "No se encontró el producto solicitado." });
            }

            return Ok(producto);
        }

        // POST: api/Products
        [Authorize(Policy = "loggedIn", Roles = "Empleado,Administrador")]
        [HttpPost]
        public async Task<IActionResult> PostProduct([FromBody] ProductoGuardarDto dto)
        {
            var validacion = await ValidarYPrepararDatosAsync(dto);
            if (validacion.Error != null)
            {
                return validacion.Error;
            }

            var product = new Product
            {
                ProductName = validacion.NombreLimpio!,
                SupplierId = dto.SupplierId,
                CategoryId = dto.CategoryId,
                QuantityPerUnit = validacion.CantidadPorUnidadLimpia,
                UnitPrice = dto.UnitPrice ?? 0m,
                UnitsInStock = dto.UnitsInStock ?? 0,
                UnitsOnOrder = dto.UnitsOnOrder ?? 0,
                ReorderLevel = dto.ReorderLevel ?? 0,
                Discontinued = dto.Discontinued
            };

            _context.Products.Add(product);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(GetProduct), new { id = product.ProductId }, MapearDetalleDto(product));
        }

        // PUT: api/Products/5
        [Authorize(Policy = "loggedIn", Roles = "Empleado,Administrador")]
        [HttpPut("{id}")]
        public async Task<IActionResult> PutProduct(int id, [FromBody] ProductoGuardarDto dto)
        {
            if (id <= 0)
            {
                return BadRequest(new { mensaje = "El identificador del producto no es válido." });
            }

            var product = await _context.Products.FindAsync(id);
            if (product == null)
            {
                return NotFound(new { mensaje = "No se encontró el producto solicitado." });
            }

            var validacion = await ValidarYPrepararDatosAsync(dto, id);
            if (validacion.Error != null)
            {
                return validacion.Error;
            }

            product.ProductName = validacion.NombreLimpio!;
            product.SupplierId = dto.SupplierId;
            product.CategoryId = dto.CategoryId;
            product.QuantityPerUnit = validacion.CantidadPorUnidadLimpia;
            product.UnitPrice = dto.UnitPrice ?? 0m;
            product.UnitsInStock = dto.UnitsInStock ?? 0;
            product.UnitsOnOrder = dto.UnitsOnOrder ?? 0;
            product.ReorderLevel = dto.ReorderLevel ?? 0;
            product.Discontinued = dto.Discontinued;

            await _context.SaveChangesAsync();
            return Ok(new { mensaje = "Producto actualizado correctamente." });
        }

        // DELETE: api/Products/5 (baja lógica para no romper pedidos históricos)
        [Authorize(Policy = "loggedIn", Roles = "Empleado,Administrador")]
        [HttpDelete("{id}")]
        public Task<IActionResult> DeleteProduct(int id)
        {
            return CambiarEstadoProductoAsync(id, descontinuar: true);
        }

        // PATCH: api/Products/5/descontinuar
        [Authorize(Policy = "loggedIn", Roles = "Empleado,Administrador")]
        [HttpPatch("{id}/descontinuar")]
        public Task<IActionResult> DescontinuarProduct(int id)
        {
            return CambiarEstadoProductoAsync(id, descontinuar: true);
        }

        // PATCH: api/Products/5/reactivar
        [Authorize(Policy = "loggedIn", Roles = "Empleado,Administrador")]
        [HttpPatch("{id}/reactivar")]
        public Task<IActionResult> ReactivarProduct(int id)
        {
            return CambiarEstadoProductoAsync(id, descontinuar: false);
        }

        private bool EsPersonalAutorizado()
        {
            return User.IsInRole("Empleado") || User.IsInRole("Administrador");
        }

        private async Task<ProductoCatalogoDto?> ObtenerCatalogoPorIdAsync(int id)
        {
            return await _context.Products
                .AsNoTracking()
                .Where(p => p.ProductId == id)
                .Select(p => new ProductoCatalogoDto
                {
                    ProductId = p.ProductId,
                    ProductName = p.ProductName,
                    Supplier = p.Supplier != null ? p.Supplier.CompanyName : "Sin proveedor",
                    Category = p.Category != null ? p.Category.CategoryName : "Sin categoría",
                    QuantityPerUnit = p.QuantityPerUnit,
                    UnitPrice = p.UnitPrice,
                    UnitsInStock = p.UnitsInStock,
                    Discontinued = p.Discontinued ?? false
                })
                .FirstOrDefaultAsync();
        }

        private async Task<IActionResult> CambiarEstadoProductoAsync(int id, bool descontinuar)
        {
            if (id <= 0)
            {
                return BadRequest(new { mensaje = "El identificador del producto no es válido." });
            }

            var product = await _context.Products.FindAsync(id);
            if (product == null)
            {
                return NotFound(new { mensaje = "No se encontró el producto solicitado." });
            }

            bool estadoActual = product.Discontinued ?? false;
            if (estadoActual == descontinuar)
            {
                string estadoTexto = descontinuar ? "descontinuado" : "activo";
                return BadRequest(new { mensaje = $"El producto ya se encuentra {estadoTexto}." });
            }

            product.Discontinued = descontinuar;
            await _context.SaveChangesAsync();

            return Ok(new
            {
                mensaje = descontinuar
                    ? "Producto descontinuado correctamente."
                    : "Producto reactivado correctamente."
            });
        }

        // Valida texto contra XSS/utf8mb3, duplicados, decimales y llaves foráneas antes de guardar
        private async Task<(IActionResult? Error, string? NombreLimpio, string? CantidadPorUnidadLimpia)> ValidarYPrepararDatosAsync(
            ProductoGuardarDto dto,
            int? idActual = null)
        {
            if (!ValidacionCatalogoHelper.TryLimpiarTexto(
                    dto.ProductName,
                    "nombre del producto",
                    obligatorio: true,
                    longitudMinima: 3,
                    longitudMaxima: 40,
                    out string? nombreLimpio,
                    out string? errorNombre))
            {
                return (BadRequest(new { mensaje = errorNombre }), null, null);
            }

            if (!ValidacionCatalogoHelper.TryLimpiarTexto(
                    dto.QuantityPerUnit,
                    "cantidad por unidad",
                    obligatorio: false,
                    longitudMinima: 0,
                    longitudMaxima: 20,
                    out string? cantidadLimpia,
                    out string? errorCantidad))
            {
                return (BadRequest(new { mensaje = errorCantidad }), null, null);
            }

            if (dto.UnitPrice.HasValue && decimal.Round(dto.UnitPrice.Value, 4) != dto.UnitPrice.Value)
            {
                return (BadRequest(new { mensaje = "El precio unitario no puede tener más de 4 decimales." }), null, null);
            }

            string nombreComparar = nombreLimpio!.ToLower();
            bool existeDuplicado = await _context.Products
                .AsNoTracking()
                .AnyAsync(p => (!idActual.HasValue || p.ProductId != idActual.Value) &&
                               p.ProductName.ToLower() == nombreComparar);

            if (existeDuplicado)
            {
                return (Conflict(new { mensaje = "Ya existe un producto registrado con ese nombre." }), null, null);
            }

            if (dto.SupplierId.HasValue)
            {
                bool existeProveedor = await _context.Suppliers
                    .AsNoTracking()
                    .AnyAsync(s => s.SupplierId == dto.SupplierId.Value);

                if (!existeProveedor)
                {
                    return (BadRequest(new { mensaje = "El proveedor seleccionado no existe." }), null, null);
                }
            }

            if (dto.CategoryId.HasValue)
            {
                bool existeCategoria = await _context.Categories
                    .AsNoTracking()
                    .AnyAsync(c => c.CategoryId == dto.CategoryId.Value);

                if (!existeCategoria)
                {
                    return (BadRequest(new { mensaje = "La categoría seleccionada no existe." }), null, null);
                }
            }

            return (null, nombreLimpio, cantidadLimpia);
        }

        private static ProductoDetalleDto MapearDetalleDto(Product product)
        {
            return new ProductoDetalleDto
            {
                ProductId = product.ProductId,
                ProductName = product.ProductName,
                SupplierId = product.SupplierId,
                CategoryId = product.CategoryId,
                QuantityPerUnit = product.QuantityPerUnit,
                UnitPrice = product.UnitPrice,
                UnitsInStock = product.UnitsInStock,
                UnitsOnOrder = product.UnitsOnOrder,
                ReorderLevel = product.ReorderLevel,
                Discontinued = product.Discontinued ?? false
            };
        }
    }
}
