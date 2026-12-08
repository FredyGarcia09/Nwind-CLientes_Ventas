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

    private static OrderResponseDto MapearPedido(Order order, bool incluirDatosInternos)
    {
        var detalles = order.OrderDetails.Select(d =>
        {
            var cantidad = Convert.ToInt32(d.Quantity);
            var descuento = Convert.ToSingle(d.Discount);
            var subtotal = d.UnitPrice * cantidad * (1m - (decimal)descuento);
            return new OrderDetailResponseDto
            {
                ProductName = d.Product?.ProductName ?? "Producto no disponible",
                UnitPrice = d.UnitPrice,
                Quantity = (short)Math.Clamp(cantidad, short.MinValue, short.MaxValue),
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
            EmployeeName = !incluirDatosInternos || order.Employee is null
                ? null
                : $"{order.Employee.FirstName} {order.Employee.LastName}".Trim(),
            OrderDate = order.OrderDate,
            ShipperName = order.ShipViaNavigation?.CompanyName,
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
    public async Task<ActionResult<IEnumerable<OrderSummaryDto>>> GetOrders()
    {
        var rol = ObtenerRolActual();
        var esCliente = string.Equals(rol, "Cliente", StringComparison.OrdinalIgnoreCase);
        var query = _context.Orders.AsNoTracking().AsQueryable();

        if (esCliente)
        {
            var customerIdSesion = ObtenerCustomerIdSesion()?.Trim().ToUpperInvariant();
            if (string.IsNullOrEmpty(customerIdSesion))
            {
                return StatusCode(StatusCodes.Status403Forbidden, new
                {
                    mensaje = "Tu cuenta no tiene una ficha de cliente vinculada."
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

        // Proyección mínima para el listado sin cargar ni devolver los detalles completos
        var filas = await query
            .OrderByDescending(o => o.OrderDate)
            .ThenByDescending(o => o.OrderId)
            .Select(o => new
            {
                o.OrderId,
                CustomerId = esCliente ? null : o.CustomerId,
                CustomerCompanyName = esCliente || o.Customer == null ? null : o.Customer.CompanyName,
                o.OrderDate,
                ShipperName = o.ShipViaNavigation == null ? null : o.ShipViaNavigation.CompanyName,
                o.Freight,
                Detalles = o.OrderDetails.Select(d => new { d.UnitPrice, d.Quantity, d.Discount })
            })
            .ToListAsync();

        var resumen = filas.Select(o =>
        {
            var totalProductos = o.Detalles.Sum(d =>
                d.UnitPrice * Convert.ToInt32(d.Quantity) * (1m - (decimal)Convert.ToSingle(d.Discount)));

            return new OrderSummaryDto
            {
                OrderId = o.OrderId,
                CustomerId = o.CustomerId,
                CustomerCompanyName = o.CustomerCompanyName,
                OrderDate = o.OrderDate,
                ShipperName = o.ShipperName,
                Total = Math.Round(totalProductos + (o.Freight ?? 0m), 4)
            };
        }).ToList();

        return Ok(resumen);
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

        return Ok(MapearPedido(pedido, !string.Equals(rol, "Cliente", StringComparison.OrdinalIgnoreCase)));
    }

    [HttpPost]
    public async Task<ActionResult<OrderResponseDto>> PostOrder([FromBody] OrderCreateDto dto)
    {
        if (dto.Detalles is null || dto.Detalles.Count == 0)
        {
            return BadRequest(new { mensaje = "La venta debe contener al menos un producto." });
        }

        string? shipName = LimpiarTexto(dto.ShipName);
        string? shipAddress = LimpiarTexto(dto.ShipAddress);
        string? shipCity = LimpiarTexto(dto.ShipCity);
        string? shipRegion = LimpiarTexto(dto.ShipRegion);
        string? shipPostalCode = LimpiarTexto(dto.ShipPostalCode);
        string? shipCountry = LimpiarTexto(dto.ShipCountry);
        string? customerIdLimpio = LimpiarTexto(dto.CustomerId);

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
                    mensaje = "Tu cuenta no tiene una ficha de cliente vinculada."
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
                return BadRequest(new { mensaje = "Debes seleccionar un cliente válido de 5 caracteres." });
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

            if (string.Equals(rol, "Cliente", StringComparison.OrdinalIgnoreCase) &&
                (string.IsNullOrWhiteSpace(cliente.CompanyName) || string.IsNullOrWhiteSpace(cliente.Phone)))
            {
                await transaction.RollbackAsync();
                return BadRequest(new { mensaje = "Completa tu empresa y teléfono en tu perfil antes de realizar un pedido." });
            }

            if (dto.ShipVia.HasValue)
            {
                var existeShipper = await _context.Shippers
                    .AnyAsync(s => s.ShipperId == dto.ShipVia.Value);
                if (!existeShipper)
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new { mensaje = "La paquetería seleccionada no existe." });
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
                .AsNoTracking()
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
                    return BadRequest(new { mensaje = "Uno de los productos seleccionados no existe." });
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

                // Descuento atómico en BD para evitar sobreventa si hay compras al mismo tiempo
                var filasActualizadas = await _context.Products
                    .Where(p => p.ProductId == producto.ProductId &&
                                p.Discontinued != true &&
                                (p.UnitsInStock ?? 0) >= cantidadFinal)
                    .ExecuteUpdateAsync(s => s.SetProperty(
                        p => p.UnitsInStock,
                        p => (p.UnitsInStock ?? 0) - cantidadFinal));

                if (filasActualizadas == 0)
                {
                    await transaction.RollbackAsync();
                    return BadRequest(new
                    {
                        mensaje = $"El stock de '{producto.ProductName}' cambió. Intenta nuevamente."
                    });
                }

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

            return CreatedAtAction(nameof(GetOrder), new { id = ordenGuardada.OrderId }, MapearPedido(ordenGuardada, !string.Equals(rol, "Cliente", StringComparison.OrdinalIgnoreCase)));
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
                CompanyName = s.CompanyName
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