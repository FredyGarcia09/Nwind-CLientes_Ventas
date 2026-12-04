using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using APINwind.Data;
using APINwind.DTOs.Catalogo;

namespace APINwind.Controllers
{
    [Authorize(Policy = "loggedIn")]
    [Route("api/[controller]")]
    [ApiController]
    public class SuppliersController : ControllerBase
    {
        private readonly ContextoBD _context;

        public SuppliersController(ContextoBD context)
        {
            _context = context;
        }

        // GET: api/Suppliers
        [HttpGet]
        public async Task<ActionResult<IEnumerable<SupplierDto>>> GetSuppliers()
        {
            return await _context.Suppliers
                .AsNoTracking()
                .OrderBy(s => s.CompanyName)
                .Select(s => new SupplierDto
                {
                    SupplierId = s.SupplierId,
                    CompanyName = s.CompanyName
                })
                .ToListAsync();
        }
    }
}