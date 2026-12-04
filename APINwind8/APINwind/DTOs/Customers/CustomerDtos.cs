using System;
using System.ComponentModel.DataAnnotations;

namespace APINwind.DTOs.Customers;

public class CustomerResponseDto
{
    public string CustomerId { get; set; } = null!;
    public string CompanyName { get; set; } = null!;
    public string? ContactName { get; set; }
    public string? ContactTitle { get; set; }
    public string? Address { get; set; }
    public string? City { get; set; }
    public string? Region { get; set; }
    public string? PostalCode { get; set; }
    public string? Country { get; set; }
    public string? Phone { get; set; }
    public string? Fax { get; set; }
    public bool Activo { get; set; }
    public DateTime? FechaBaja { get; set; }
}

public class CustomerCreateDto
{
    [Required(ErrorMessage = "El CustomerId es obligatorio.")]
    [StringLength(5, MinimumLength = 5, ErrorMessage = "El CustomerId debe tener exactamente 5 caracteres.")]
    public string CustomerId { get; set; } = null!;

    [Required(ErrorMessage = "El nombre de la empresa (CompanyName) es obligatorio.")]
    [StringLength(40, ErrorMessage = "CompanyName no puede exceder 40 caracteres.")]
    public string CompanyName { get; set; } = null!;

    [StringLength(30, ErrorMessage = "ContactName no puede exceder 30 caracteres.")]
    public string? ContactName { get; set; }

    [StringLength(30, ErrorMessage = "ContactTitle no puede exceder 30 caracteres.")]
    public string? ContactTitle { get; set; }

    [StringLength(60, ErrorMessage = "Address no puede exceder 60 caracteres.")]
    public string? Address { get; set; }

    [StringLength(15, ErrorMessage = "City no puede exceder 15 caracteres.")]
    public string? City { get; set; }

    [StringLength(15, ErrorMessage = "Region no puede exceder 15 caracteres.")]
    public string? Region { get; set; }

    [StringLength(10, ErrorMessage = "PostalCode no puede exceder 10 caracteres.")]
    public string? PostalCode { get; set; }

    [StringLength(15, ErrorMessage = "Country no puede exceder 15 caracteres.")]
    public string? Country { get; set; }

    [StringLength(24, ErrorMessage = "Phone no puede exceder 24 caracteres.")]
    public string? Phone { get; set; }

    [StringLength(24, ErrorMessage = "Fax no puede exceder 24 caracteres.")]
    public string? Fax { get; set; }
}

public class CustomerUpdateDto
{
    [Required(ErrorMessage = "El nombre de la empresa (CompanyName) es obligatorio.")]
    [StringLength(40, ErrorMessage = "CompanyName no puede exceder 40 caracteres.")]
    public string CompanyName { get; set; } = null!;

    [StringLength(30, ErrorMessage = "ContactName no puede exceder 30 caracteres.")]
    public string? ContactName { get; set; }

    [StringLength(30, ErrorMessage = "ContactTitle no puede exceder 30 caracteres.")]
    public string? ContactTitle { get; set; }

    [StringLength(60, ErrorMessage = "Address no puede exceder 60 caracteres.")]
    public string? Address { get; set; }

    [StringLength(15, ErrorMessage = "City no puede exceder 15 caracteres.")]
    public string? City { get; set; }

    [StringLength(15, ErrorMessage = "Region no puede exceder 15 caracteres.")]
    public string? Region { get; set; }

    [StringLength(10, ErrorMessage = "PostalCode no puede exceder 10 caracteres.")]
    public string? PostalCode { get; set; }

    [StringLength(15, ErrorMessage = "Country no puede exceder 15 caracteres.")]
    public string? Country { get; set; }

    [StringLength(24, ErrorMessage = "Phone no puede exceder 24 caracteres.")]
    public string? Phone { get; set; }

    [StringLength(24, ErrorMessage = "Fax no puede exceder 24 caracteres.")]
    public string? Fax { get; set; }
}