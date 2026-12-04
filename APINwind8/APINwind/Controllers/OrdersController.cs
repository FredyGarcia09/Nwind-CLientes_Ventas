using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using APINwind.Data;
using APINwind.DTOs.Orders;
using APINwind.Helpers;
using APINwind.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace APINwind.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class OrdersController : ControllerBase
{
    private readonly ContextoBD _context;

    public OrdersController(ContextoBD context)
    {
        _context = context;
    }

    private static string? LimpiarTexto(string? texto) => SanitizerHelper.LimpiarTexto(texto);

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

    private int? ObtenerEmployeeIdSesion()
    {
        var raw = User.FindFirstValue("EmployeeId")
                  ?? User.FindFirstValue("employeeId");
        return int.TryParse(raw, out var empId) ? empId : null;
    }

    private static OrderResponseDto MapearPedido(Order order)
    {
        var detalles = order.OrderDetails.Select(d =>
        {
            var cantidad = Convert.ToInt32(d.Quantity);
            var descuento = Convert.ToSingle(d.Discount);
            var subtotal = d.UnitPrice * cantidad * (1m - (decimal)descuento);
            return new OrderDetailResponseDto
            {
                ProductId = d.ProductId,
                ProductName = d.Product?.ProductName ?? $"Producto #{d.ProductId}",
                UnitPrice = d.UnitPrice,
                Quantity = (short)Math.Clamp(cantidad, short.MinValue, short.MaxValue),
                Discount = descuento,
                Subtotal = Math.Round(subtotal, 4)
            };
        }).ToList();

        var totalProductos = detalles.Sum(x => x.Subtotal);
        var flete = order.Freight ?? 0m;

        return new OrderResponseDto
        {
            OrderId = order.OrderId,
            CustomerId = order.CustomerId,
            CustomerCompanyName = order.Customer?.CompanyName,
            EmployeeId = order.EmployeeId,
            EmployeeName = order.Employee is null
                ? null
                : $"{order.Employee.FirstName} {order.Employee.LastName}".Trim(),
            OrderDate = order.OrderDate,
            ShipVia = order.ShipVia,
            ShipperName = order.ShipViaNavigation?.CompanyName,
            Freight = flete,
            ShipName = order.ShipName,
            ShipAddress = order.ShipAddress,
            ShipCity = order.ShipCity,
            ShipRegion = order.ShipRegion,
            ShipPostalCode = order.ShipPostalCode,
            ShipCountry = order.ShipCountry,
            Total = Math.Round(totalProductos + flete, 4),
            Detalles = detalles
        };
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<OrderResponseDto>>> GetOrders()
    {
        var rol = ObtenerRolActual();
        var query = _context.Orders
            .AsNoTracking()
            .Include(o => o.Customer)
            .Include(o => o.Employee)
            .Include(o => o.ShipViaNavigation)
            .Include(o => o.OrderDetails)
                .ThenInclude(d => d.Product)
            .AsQueryable();

        if (string.Equals(rol, "Cliente", StringComparison.OrdinalIgnoreCase))
        {
            var customerIdSesion = ObtenerCustomerIdSesion()?.Trim().ToUpperInvariant();
            if (string.IsNullOrEmpty(customerIdSesion))
            {
                return StatusCode(StatusCodes.Status403Forbidden, new
                {
                    mensaje = "La sesión del cliente no tiene un CustomerId asociado."
                });
            }

            query = query.Where(o => o.CustomerId == customerIdSesion);
        }
        else if (!string.Equals(rol, "Empleado", StringComparison.OrdinalIgnoreCase) &&
                 !string.Equals(rol, "Administrador", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                mensaje = "No tienes permisos para consultar ventas."
            });
        }

        var pedidos = await query
            .OrderByDescending(o => o.OrderDate)
            .ThenByDescending(o => o.OrderId)
            .ToListAsync();

        return Ok(pedidos.Select(MapearPedido).ToList());
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<OrderResponseDto>> GetOrder(int id)
    {
        if (id <= 0)
        {
            return BadRequest(new { mensaje = "El ID del pedido debe ser mayor a 0." });
        }

        var pedido = await _context.Orders
            .AsNoTracking()
            .Include(o => o.Customer)
            .Include(o => o.Employee)
            .Include(o => o.ShipViaNavigation)
            .Include(o => o.OrderDetails)
                .ThenInclude(d => d.Product)
            .FirstOrDefaultAsync(o => o.OrderId == id);

        if (pedido is null)
        {
            return NotFound(new { mensaje = "Pedido no encontrado." });
        }

        var rol = ObtenerRolActual();
        if (string.Equals(rol, "Cliente", StringComparison.OrdinalIgnoreCase))
        {
            var customerIdSesion = ObtenerCustomerIdSesion()?.Trim().ToUpperInvariant();
            if (string.IsNullOrEmpty(customerIdSesion) ||
                !string.Equals(pedido.CustomerId, customerIdSesion, StringComparison.OrdinalIgnoreCase))
            {
                return StatusCode(StatusCodes.Status403Forbidden, new
                {
                    mensaje = "No tienes permiso para consultar este pedido."
                });
            }
        }
        else if (!string.Equals(rol, "Empleado", StringComparison.OrdinalIgnoreCase) &&
                 !string.Equals(rol, "Administrador", StringComparison.OrdinalIgnoreCase))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                mensaje = "No tienes permisos para consultar este pedido."
            });
        }

        return Ok(MapearPedido(pedido));
    }

    [HttpPost]
    public async Task<ActionResult<OrderResponseDto>> PostOrder([FromBody] OrderCreateDto dto)
    {
        if (!ModelState.IsValid)
        {
            var primerError = ModelState.Values
                .SelectMany(v => v.Errors)
                .Select(e => e.ErrorMessage)
                .FirstOrDefault() ?? "Datos de venta inválidos.";

            return BadRequest(new { mensaje = primerError });
        }

        if (dto.Detalles is null || dto.Detalles.Count == 0)
        {
            return BadRequest(new { mensaje = "La venta debe contener al menos un producto." });
        }

        string? shipName;
        string? shipAddress;
        string? shipCity;
        string? shipRegion;
        string? shipPostalCode;
        string? shipCountry;
        string? customerIdLimpio;

        try
        {
            shipName = LimpiarTexto(dto.ShipName);
            shipAddress = LimpiarTexto(dto.ShipAddress);
            shipCity = LimpiarTexto(dto.ShipCity);
            shipRegion = LimpiarTexto(dto.ShipRegion);
            shipPostalCode = LimpiarTexto(dto.ShipPostalCode);
            shipCountry = LimpiarTexto(dto.ShipCountry);
            customerIdLimpio = LimpiarTexto(dto.CustomerId);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { mensaje = ex.Message });
        }

        var rol = ObtenerRolActual();
        string customerIdFinal;
        int? employeeIdFinal = null;

        if (string.Equals(rol, "Cliente", StringComparison.OrdinalIgnoreCase))
        {
            var sesionCustomerId = ObtenerCustomerIdSesion()?.Trim().ToUpperInvariant();
            if (string.IsNullOrEmpty(sesionCustomerId))
            {
                return StatusCode(StatusCodes.Status403Forbidden, new
                {
                    mensaje = "No se encontró un CustomerId válido en la sesión del cliente."
                });
            }

            customerIdFinal = sesionCustomerId;
        }
        else if (string.Equals(rol, "Empleado", StringComparison.OrdinalIgnoreCase) ||
                 string.Equals(rol, "Administrador", StringComparison.OrdinalIgnoreCase))
        {
            var solicitado = (customerIdLimpio ?? string.Empty).ToUpperInvariant();
            if (solicitado.Length != 5)
            {
                return BadRequest(new { mensaje = "Debes seleccionar un CustomerId válido de 5 caracteres." });
            }

            customerIdFinal = solicitado;
            employeeIdFinal = ObtenerEmployeeIdSesion();
        }
        else
        {
            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                mensaje = "No tienes permisos para registrar ventas."
            });
        }

        var itemsAgrupados = dto.Detalles
            .GroupBy(i => i.ProductId)
            .Select(g =>
            {
                long suma = g.Sum(x => (long)x.Quantity);
                return new
                {
                    ProductId = g.Key,
                    SumaCantidad = suma
                };
            })
            .ToList();

        foreach (var item in itemsAgrupados)
        {
            if (item.ProductId <= 0 || item.SumaCantidad <= 0 || item.SumaCantidad > short.MaxValue)
            {
                return BadRequest(new { mensaje = "Cada producto debe tener ID válido y cantidad mayor a 0." });
            }
        }

        await using var transaction = await _context.Database.BeginTransactionAsync();

        try
        {
            var cliente = await _context.Customers
                .FirstOrDefaultAsync(c => c.CustomerId == customerIdFinal);

            if (cliente is null)
            {
                await transaction.RollbackAsync();
                return BadRequest(new { mensaje = $"El cliente '{customerIdFinal}' no existe." });
            }

            if (!cliente.Activo)
            {
                await transaction.RollbackAsync();
                return BadRequest(new { mensaje = "No se pueden registrar ventas a un cliente dado de baja." });
            }

            if (dto.ShipVia.HasValue)
            {
                var existeShipper = await _context.Shippers
                    .AnyAsync(s => s.ShipperId == dto.ShipVia.Value);
                if (!existeShipper)
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { mensaje = "La paquetería (ShipVia) seleccionada no existe." });
                }
            }

            if (employeeIdFinal.HasValue)
            {
                var existeEmpleado = await _context.Employees
                    .AnyAsync(e => e.EmployeeId == employeeIdFinal.Value);
                if (!existeEmpleado)
                {
                    employeeIdFinal = null;
                }
            }

            var idsProductos = itemsAgrupados.Select(x => x.ProductId).ToList();
            var productosBd = await _context.Products
                .Where(p => idsProductos.Contains(p.ProductId))
                .ToDictionaryAsync(p => p.ProductId);

            var orden = new Order
            {
                CustomerId = cliente.CustomerId,
                EmployeeId = employeeIdFinal,
                OrderDate = DateTime.UtcNow,
                ShipVia = dto.ShipVia,
                Freight = 0m,
                ShipName = shipName ?? cliente.CompanyName,
                ShipAddress = shipAddress ?? cliente.Address,
                ShipCity = shipCity ?? cliente.City,
                ShipRegion = shipRegion ?? cliente.Region,
                ShipPostalCode = shipPostalCode ?? cliente.PostalCode,
                ShipCountry = shipCountry ?? cliente.Country
            };

            foreach (var item in itemsAgrupados)
            {
                if (!productosBd.TryGetValue(item.ProductId, out var producto))
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { mensaje = $"El producto con ID {item.ProductId} no existe." });
                }

                if (producto.Discontinued == true)
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { mensaje = $"El producto '{producto.ProductName}' está descontinuado." });
                }

                var stockActual = Convert.ToInt32(producto.UnitsInStock ?? 0);
                if (stockActual < item.SumaCantidad)
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new
                    {
                        mensaje = $"Stock insuficiente para '{producto.ProductName}'. Disponible: {stockActual}, solicitado: {item.SumaCantidad}."
                    });
                }

                var cantidadFinal = (short)item.SumaCantidad;
                var precioReal = producto.UnitPrice ?? 0m;

                producto.UnitsInStock = stockActual - cantidadFinal;

                orden.OrderDetails.Add(new OrderDetail
                {
                    ProductId = producto.ProductId,
                    UnitPrice = precioReal,
                    Quantity = cantidadFinal,
                    Discount = 0f
                });
            }

            _context.Orders.Add(orden);
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            var ordenGuardada = await _context.Orders
                .AsNoTracking()
                .Include(o => o.Customer)
                .Include(o => o.Employee)
                .Include(o => o.ShipViaNavigation)
                .Include(o => o.OrderDetails)
                    .ThenInclude(d => d.Product)
                .FirstAsync(o => o.OrderId == orden.OrderId);

            return CreatedAtAction(nameof(GetOrder), new { id = ordenGuardada.OrderId }, MapearPedido(ordenGuardada));
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    [HttpGet("/api/Shippers")]
    public async Task<ActionResult<IEnumerable<ShipperResponseDto>>> GetShippers()
    {
        var shippers = await _context.Shippers
            .AsNoTracking()
            .OrderBy(s => s.CompanyName)
            .Select(s => new ShipperResponseDto
            {
                ShipperId = s.ShipperId,
                CompanyName = s.CompanyName,
                Phone = s.Phone
            })
            .ToListAsync();

        return Ok(shippers);
    }

    [HttpDelete("{id:int}")]
    public IActionResult DeleteOrder(int id)
    {
        return StatusCode(StatusCodes.Status405MethodNotAllowed, new
        {
            mensaje = "No está permitido eliminar ventas."
        });
    }
}