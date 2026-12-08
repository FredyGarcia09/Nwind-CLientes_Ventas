using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;
using APINwind.Utils;

namespace APINwind.DTOs.Orders;

public class OrderItemRequestDto
{
    [Range(1, int.MaxValue, ErrorMessage = "El producto seleccionado no es válido.")]
    public int ProductId { get; set; }

    [Range(1, short.MaxValue, ErrorMessage = "La cantidad debe ser mayor a 0.")]
    public short Quantity { get; set; }
}

public class OrderCreateDto
{
    [StringLength(5, MinimumLength = 5, ErrorMessage = "La clave de cliente debe tener exactamente 5 caracteres.")]
    [SinHtmlXss]
    public string? CustomerId { get; set; }

    public int? ShipVia { get; set; }

    [StringLength(40, ErrorMessage = "El destinatario no puede exceder 40 caracteres.")]
    [SinHtmlXss]
    public string? ShipName { get; set; }

    [StringLength(60, ErrorMessage = "La dirección de envío no puede exceder 60 caracteres.")]
    [SinHtmlXss]
    public string? ShipAddress { get; set; }

    [StringLength(15, ErrorMessage = "La ciudad de envío no puede exceder 15 caracteres.")]
    [SinHtmlXss]
    public string? ShipCity { get; set; }

    [StringLength(15, ErrorMessage = "La región de envío no puede exceder 15 caracteres.")]
    [SinHtmlXss]
    public string? ShipRegion { get; set; }

    [StringLength(10, ErrorMessage = "El código postal no puede exceder 10 caracteres.")]
    [SinHtmlXss]
    public string? ShipPostalCode { get; set; }

    [StringLength(15, ErrorMessage = "El país de envío no puede exceder 15 caracteres.")]
    [SinHtmlXss]
    public string? ShipCountry { get; set; }

    [Required(ErrorMessage = "Debes incluir al menos un producto en la venta.")]
    [MinLength(1, ErrorMessage = "Debes incluir al menos un producto en la venta.")]
    public List<OrderItemRequestDto> Detalles { get; set; } = new();
}

public class OrderDetailResponseDto
{
    public string ProductName { get; set; } = null!;
    public decimal UnitPrice { get; set; }
    public short Quantity { get; set; }
    public decimal Subtotal { get; set; }
}

public class OrderSummaryDto
{
    public int OrderId { get; set; }
    public string? CustomerId { get; set; }
    public string? CustomerCompanyName { get; set; }
    public DateTime? OrderDate { get; set; }
    public string? ShipperName { get; set; }
    public decimal Total { get; set; }
}

public class OrderResponseDto
{
    public int OrderId { get; set; }
    public string? CustomerId { get; set; }
    public string? CustomerCompanyName { get; set; }
    public string? EmployeeName { get; set; }
    public DateTime? OrderDate { get; set; }
    public string? ShipperName { get; set; }
    public string? ShipName { get; set; }
    public string? ShipAddress { get; set; }
    public string? ShipCity { get; set; }
    public string? ShipRegion { get; set; }
    public string? ShipPostalCode { get; set; }
    public string? ShipCountry { get; set; }
    public decimal Total { get; set; }
    public List<OrderDetailResponseDto> Detalles { get; set; } = new();
}

public class ShipperResponseDto
{
    public int ShipperId { get; set; }
    public string CompanyName { get; set; } = null!;
}