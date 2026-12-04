using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using APINwind.Data;
using APINwind.DTOs.Customers;
using APINwind.Helpers;
using APINwind.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace APINwind.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class CustomersController : ControllerBase
{
    private readonly ContextoBD _context;

    public CustomersController(ContextoBD context)
    {
        _context = context;
    }

    private static string? LimpiarTexto(string? texto) => SanitizerHelper.LimpiarTexto(texto);

    private static CustomerResponseDto MapearRespuesta(Customer c)
    {
        return new CustomerResponseDto
        {
            CustomerId = c.CustomerId,
            CompanyName = c.CompanyName,
            ContactName = c.ContactName,
            ContactTitle = c.ContactTitle,
            Address = c.Address,
            City = c.City,
            Region = c.Region,
            PostalCode = c.PostalCode,
            Country = c.Country,
            Phone = c.Phone,
            Fax = c.Fax,
            Activo = c.Activo,
            FechaBaja = c.FechaBaja
        };
    }

    private string? ObtenerRolActual()
    {
        return User.FindFirstValue(ClaimTypes.Role)
               ?? User.FindFirstValue("role")
               ?? User.FindFirstValue("Rol");
    }

    private string? ObtenerCustomerIdSesion()
    {
        return User.FindFirstValue("CustomerId")
               ?? User.FindFirstValue("customerId");
    }

    [HttpGet]
    [Authorize(Roles = "Empleado,Administrador")]
    public async Task<ActionResult<IEnumerable<CustomerResponseDto>>> GetCustomers()
    {
        var clientes = await _context.Customers
            .AsNoTracking()
            .OrderBy(c => c.CompanyName)
            .ToListAsync();

        return Ok(clientes.Select(MapearRespuesta).ToList());
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<CustomerResponseDto>> GetCustomer(string id)
    {
        var idNormalizado = id.Trim().ToUpperInvariant();
        if (idNormalizado.Length != 5)
        {
            return BadRequest(new { mensaje = "El CustomerId debe tener exactamente 5 caracteres." });
        }

        var rol = ObtenerRolActual();
        if (string.Equals(rol, "Cliente", StringComparison.OrdinalIgnoreCase))
        {
            var customerIdSesion = ObtenerCustomerIdSesion()?.Trim().ToUpperInvariant();
            if (string.IsNullOrEmpty(customerIdSesion) || customerIdSesion != idNormalizado)
            {
                return StatusCode(StatusCodes.Status403Forbidden, new
                {
                    mensaje = "No tienes permiso para consultar el perfil de otro cliente."
                });
            }
        }
        else if (!string.Equals(rol, "Empleado", StringComparison.OrdinalIgnoreCase) &&
                 !string.Equals(rol, "Administrador", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                mensaje = "No tienes permisos para realizar esta acción."
            });
        }

        var cliente = await _context.Customers
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.CustomerId == idNormalizado);

        if (cliente is null)
        {
            return NotFound(new { mensaje = "Cliente no encontrado." });
        }

        return Ok(MapearRespuesta(cliente));
    }

    [HttpPost]
    [Authorize(Roles = "Empleado,Administrador")]
    public async Task<ActionResult<CustomerResponseDto>> PostCustomer([FromBody] CustomerCreateDto dto)
    {
        if (!ModelState.IsValid)
        {
            var primerError = ModelState.Values
                .SelectMany(v => v.Errors)
                .Select(e => e.ErrorMessage)
                .FirstOrDefault() ?? "Datos de cliente inválidos.";

            return BadRequest(new { mensaje = primerError });
        }

        string customerId;
        string companyName;
        string? contactName;
        string? contactTitle;
        string? address;
        string? city;
        string? region;
        string? postalCode;
        string? country;
        string? phone;
        string? fax;

        try
        {
            customerId = (LimpiarTexto(dto.CustomerId) ?? string.Empty).ToUpperInvariant();
            companyName = LimpiarTexto(dto.CompanyName) ?? string.Empty;
            contactName = LimpiarTexto(dto.ContactName);
            contactTitle = LimpiarTexto(dto.ContactTitle);
            address = LimpiarTexto(dto.Address);
            city = LimpiarTexto(dto.City);
            region = LimpiarTexto(dto.Region);
            postalCode = LimpiarTexto(dto.PostalCode);
            country = LimpiarTexto(dto.Country);
            phone = LimpiarTexto(dto.Phone);
            fax = LimpiarTexto(dto.Fax);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { mensaje = ex.Message });
        }

        if (customerId.Length != 5 || !Regex.IsMatch(customerId, "^[A-Z]{5}$"))
        {
            return BadRequest(new { mensaje = "El CustomerId debe contener exactamente 5 letras mayúsculas." });
        }

        if (string.IsNullOrWhiteSpace(companyName))
        {
            return BadRequest(new { mensaje = "El nombre de la empresa es obligatorio." });
        }

        var existeId = await _context.Customers.AnyAsync(c => c.CustomerId == customerId);
        if (existeId)
        {
            return Conflict(new { mensaje = $"Ya existe un cliente registrado con el ID '{customerId}'." });
        }

        var existeEmpresa = await _context.Customers
            .AnyAsync(c => c.CompanyName.ToLower() == companyName.ToLower());
        if (existeEmpresa)
        {
            return Conflict(new { mensaje = $"Ya existe un cliente registrado con la empresa '{companyName}'." });
        }

        var nuevoCliente = new Customer
        {
            CustomerId = customerId,
            CompanyName = companyName,
            ContactName = contactName,
            ContactTitle = contactTitle,
            Address = address,
            City = city,
            Region = region,
            PostalCode = postalCode,
            Country = country,
            Phone = phone,
            Fax = fax,
            Activo = true,
            FechaBaja = null
        };

        _context.Customers.Add(nuevoCliente);
        await _context.SaveChangesAsync();

        var respuesta = MapearRespuesta(nuevoCliente);
        return CreatedAtAction(nameof(GetCustomer), new { id = respuesta.CustomerId }, respuesta);
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<CustomerResponseDto>> PutCustomer(string id, [FromBody] CustomerUpdateDto dto)
    {
        if (!ModelState.IsValid)
        {
            var primerError = ModelState.Values
                .SelectMany(v => v.Errors)
                .Select(e => e.ErrorMessage)
                .FirstOrDefault() ?? "Datos de actualización inválidos.";

            return BadRequest(new { mensaje = primerError });
        }

        var idNormalizado = id.Trim().ToUpperInvariant();
        if (idNormalizado.Length != 5)
        {
            return BadRequest(new { mensaje = "El CustomerId debe tener exactamente 5 caracteres." });
        }

        var rol = ObtenerRolActual();
        if (string.Equals(rol, "Cliente", StringComparison.OrdinalIgnoreCase))
        {
            var customerIdSesion = ObtenerCustomerIdSesion()?.Trim().ToUpperInvariant();
            if (string.IsNullOrEmpty(customerIdSesion) || customerIdSesion != idNormalizado)
            {
                return StatusCode(StatusCodes.Status403Forbidden, new
                {
                    mensaje = "Solo puedes editar tu propio perfil de cliente."
                });
            }
        }
        else if (!string.Equals(rol, "Empleado", StringComparison.OrdinalIgnoreCase) &&
                 !string.Equals(rol, "Administrador", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                mensaje = "No tienes permisos para editar clientes."
            });
        }

        var cliente = await _context.Customers.FirstOrDefaultAsync(c => c.CustomerId == idNormalizado);
        if (cliente is null)
        {
            return NotFound(new { mensaje = "Cliente no encontrado." });
        }

        string companyName;
        string? contactName;
        string? contactTitle;
        string? address;
        string? city;
        string? region;
        string? postalCode;
        string? country;
        string? phone;
        string? fax;

        try
        {
            companyName = LimpiarTexto(dto.CompanyName) ?? string.Empty;
            contactName = LimpiarTexto(dto.ContactName);
            contactTitle = LimpiarTexto(dto.ContactTitle);
            address = LimpiarTexto(dto.Address);
            city = LimpiarTexto(dto.City);
            region = LimpiarTexto(dto.Region);
            postalCode = LimpiarTexto(dto.PostalCode);
            country = LimpiarTexto(dto.Country);
            phone = LimpiarTexto(dto.Phone);
            fax = LimpiarTexto(dto.Fax);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { mensaje = ex.Message });
        }

        if (string.IsNullOrWhiteSpace(companyName))
        {
            return BadRequest(new { mensaje = "El nombre de la empresa es obligatorio." });
        }

        var duplicadaEmpresa = await _context.Customers
            .AnyAsync(c => c.CustomerId != idNormalizado &&
                           c.CompanyName.ToLower() == companyName.ToLower());
        if (duplicadaEmpresa)
        {
            return Conflict(new { mensaje = $"Ya existe otro cliente con la empresa '{companyName}'." });
        }

        cliente.CompanyName = companyName;
        cliente.ContactName = contactName;
        cliente.ContactTitle = contactTitle;
        cliente.Address = address;
        cliente.City = city;
        cliente.Region = region;
        cliente.PostalCode = postalCode;
        cliente.Country = country;
        cliente.Phone = phone;
        cliente.Fax = fax;

        await _context.SaveChangesAsync();
        return Ok(MapearRespuesta(cliente));
    }

    [HttpPatch("{id}/baja")]
    [Authorize(Roles = "Empleado,Administrador")]
    public async Task<ActionResult<CustomerResponseDto>> DarBajaLogica(string id)
    {
        var idNormalizado = id.Trim().ToUpperInvariant();
        if (idNormalizado.Length != 5)
        {
            return BadRequest(new { mensaje = "El CustomerId debe tener exactamente 5 caracteres." });
        }

        var cliente = await _context.Customers.FirstOrDefaultAsync(c => c.CustomerId == idNormalizado);
        if (cliente is null)
        {
            return NotFound(new { mensaje = "Cliente no encontrado." });
        }

        cliente.Activo = false;
        cliente.FechaBaja ??= DateTime.UtcNow;

        var cuentasAsociadas = await _context.Usuarios
            .Where(u => u.CustomerId == idNormalizado && u.Activo)
            .ToListAsync();
        foreach (var cuenta in cuentasAsociadas)
        {
            cuenta.Activo = false;
        }

        await _context.SaveChangesAsync();
        return Ok(MapearRespuesta(cliente));
    }

    [HttpPatch("{id}/reactivar")]
    [Authorize(Roles = "Empleado,Administrador")]
    public async Task<ActionResult<CustomerResponseDto>> ReactivarCliente(string id)
    {
        var idNormalizado = id.Trim().ToUpperInvariant();
        if (idNormalizado.Length != 5)
        {
            return BadRequest(new { mensaje = "El CustomerId debe tener exactamente 5 caracteres." });
        }

        var cliente = await _context.Customers.FirstOrDefaultAsync(c => c.CustomerId == idNormalizado);
        if (cliente is null)
        {
            return NotFound(new { mensaje = "Cliente no encontrado." });
        }

        cliente.Activo = true;
        cliente.FechaBaja = null;

        var cuentasAsociadas = await _context.Usuarios
            .Where(u => u.CustomerId == idNormalizado && !u.Activo)
            .ToListAsync();
        foreach (var cuenta in cuentasAsociadas)
        {
            cuenta.Activo = true;
            cuenta.IntentosFallidos = 0;
            cuenta.BloqueadoHasta = null;
        }

        await _context.SaveChangesAsync();
        return Ok(MapearRespuesta(cliente));
    }

    [HttpDelete("{id}")]
    [Authorize(Roles = "Empleado,Administrador")]
    public async Task<ActionResult<CustomerResponseDto>> DeleteCustomer(string id)
    {
        // El borrado físico está prohibido para preservar pedidos históricos en Orders; se aplica baja lógica.
        return await DarBajaLogica(id);
    }
}