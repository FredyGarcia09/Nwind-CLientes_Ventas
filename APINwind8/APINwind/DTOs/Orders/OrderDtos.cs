using System;
using System.Collections.Generic;
using System.ComponentModel.DataAnnotations;

namespace APINwind.DTOs.Orders;

public class OrderItemRequestDto
{
    [Range(1, int.MaxValue, ErrorMessage = "El ProductId debe ser mayor a 0.")]
    public int ProductId { get; set; }

    [Range(1, short.MaxValue, ErrorMessage = "La cantidad (Quantity) debe ser mayor a 0.")]
    public short Quantity { get; set; }
}

public class OrderCreateDto
{
    [StringLength(5, MinimumLength = 5, ErrorMessage = "El CustomerId debe tener exactamente 5 caracteres.")]
    public string? CustomerId { get; set; }

    public int? ShipVia { get; set; }

    [StringLength(40, ErrorMessage = "ShipName no puede exceder 40 caracteres.")]
    public string? ShipName { get; set; }

    [StringLength(60, ErrorMessage = "ShipAddress no puede exceder 60 caracteres.")]
    public string? ShipAddress { get; set; }

    [StringLength(15, ErrorMessage = "ShipCity no puede exceder 15 caracteres.")]
    public string? ShipCity { get; set; }

    [StringLength(15, ErrorMessage = "ShipRegion no puede exceder 15 caracteres.")]
    public string? ShipRegion { get; set; }

    [StringLength(10, ErrorMessage = "ShipPostalCode no puede exceder 10 caracteres.")]
    public string? ShipPostalCode { get; set; }

    [StringLength(15, ErrorMessage = "ShipCountry no puede exceder 15 caracteres.")]
    public string? ShipCountry { get; set; }

    [Required(ErrorMessage = "Debes incluir al menos un producto en la venta.")]
    [MinLength(1, ErrorMessage = "Debes incluir al menos un producto en la venta.")]
    public List<OrderItemRequestDto> Detalles { get; set; } = new();
}

public class OrderDetailResponseDto
{
    public int ProductId { get; set; }
    public string ProductName { get; set; } = null!;
    public decimal UnitPrice { get; set; }
    public short Quantity { get; set; }
    public float Discount { get; set; }
    public decimal Subtotal { get; set; }
}

public class OrderResponseDto
{
    public int OrderId { get; set; }
    public string? CustomerId { get; set; }
    public string? CustomerCompanyName { get; set; }
    public int? EmployeeId { get; set; }
    public string? EmployeeName { get; set; }
    public DateTime? OrderDate { get; set; }
    public int? ShipVia { get; set; }
    public string? ShipperName { get; set; }
    public decimal Freight { get; set; }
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
    public string? Phone { get; set; }
}