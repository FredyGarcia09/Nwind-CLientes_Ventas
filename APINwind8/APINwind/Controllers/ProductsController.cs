using APINwind.Data;
using APINwind.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System;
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

        // GET: api/Products
        [HttpGet]
        public async Task<ActionResult<IEnumerable<object>>> GetProducts()
        {
            return await _context.Products
                .Select(p => new
                {
                    p.ProductId,
                    p.ProductName,
                    p.SupplierId,
                    Supplier = p.Supplier != null ? p.Supplier.CompanyName : "Sin proveedor",
                    p.CategoryId,
                    Category = p.Category != null ? p.Category.CategoryName : "Sin categoría",
                    p.QuantityPerUnit,
                    p.UnitPrice,
                    p.UnitsInStock,
                    p.UnitsOnOrder,
                    p.ReorderLevel,
                    p.Discontinued
                })
                .ToListAsync();
        }

        // GET: api/Products/paginados?p=1&filtro=chai
        [HttpGet]
        [Route("paginados")]
        public async Task<ActionResult<object>> GetProductsPaginados([FromQuery] int p = 1, [FromQuery] string? filtro = null)
        {
            if (p < 1)
                p = 1;

            int tamanioPagina = 18;
            var consulta = _context.Products.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(filtro))
            {
                string termino = filtro.Trim();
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
                .Select(prod => new
                {
                    prod.ProductId,
                    prod.ProductName,
                    Supplier = prod.Supplier != null ? prod.Supplier.CompanyName : "Sin proveedor",
                    Category = prod.Category != null ? prod.Category.CategoryName : "Sin categoría",
                    prod.QuantityPerUnit,
                    prod.UnitPrice,
                    prod.UnitsInStock,
                    prod.Discontinued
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

        // GET: api/Products/5
        [HttpGet("{id}")]
        public async Task<ActionResult<Product>> GetProduct(int id)
        {
            var product = await _context.Products.FindAsync(id);

            if (product == null)
            {
                return NotFound();
            }

            return product;
        }

        // PUT: api/Products/5
        [HttpPut("{id}")]
        public async Task<IActionResult> PutProduct(int id, Product product)
        {
            if (id != product.ProductId)
            {
                return BadRequest();
            }

            _context.Entry(product).State = EntityState.Modified;

            try
            {
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                if (!ProductExists(id))
                {
                    return NotFound();
                }
                else
                {
                    throw;
                }
            }

            return NoContent();
        }

        // POST: api/Products
        [HttpPost]
        public async Task<ActionResult<Product>> PostProduct(Product product)
        {
            _context.Products.Add(product);
            await _context.SaveChangesAsync();

            return CreatedAtAction("GetProduct", new { id = product.ProductId }, product);
        }

        // DELETE: api/Products/5
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteProduct(int id)
        {
            var product = await _context.Products.FindAsync(id);
            if (product == null)
            {
                return NotFound();
            }

            try
            {
                _context.Products.Remove(product);
                await _context.SaveChangesAsync();
            }
            catch (DbUpdateException)
            {
                return BadRequest(new { message = "No se puede eliminar el producto porque tiene pedidos asociados." });
            }

            return NoContent();
        }

        private bool ProductExists(int id)
        {
            return _context.Products.Any(e => e.ProductId == id);
        }
    }
}