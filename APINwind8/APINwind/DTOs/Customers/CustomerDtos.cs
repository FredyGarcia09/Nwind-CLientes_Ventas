using System;
using System.ComponentModel.DataAnnotations;
using APINwind.Utils;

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
}

public class CustomerCreateDto
{
    [Required(ErrorMessage = "El identificador de cliente es obligatorio.")]
    [StringLength(5, MinimumLength = 5, ErrorMessage = "La clave de cliente debe tener exactamente 5 caracteres.")]
    [SinHtmlXss]
    public string CustomerId { get; set; } = null!;

    [Required(ErrorMessage = "El nombre de la empresa es obligatorio.")]
    [StringLength(40, ErrorMessage = "El nombre de la empresa no puede exceder 40 caracteres.")]
    [SinHtmlXss]
    public string CompanyName { get; set; } = null!;

    [StringLength(30, ErrorMessage = "El nombre de contacto no puede exceder 30 caracteres.")]
    [SinHtmlXss]
    public string? ContactName { get; set; }

    [StringLength(30, ErrorMessage = "El puesto de contacto no puede exceder 30 caracteres.")]
    [SinHtmlXss]
    public string? ContactTitle { get; set; }

    [StringLength(60, ErrorMessage = "La dirección no puede exceder 60 caracteres.")]
    [SinHtmlXss]
    public string? Address { get; set; }

    [StringLength(15, ErrorMessage = "La ciudad no puede exceder 15 caracteres.")]
    [SinHtmlXss]
    public string? City { get; set; }

    [StringLength(15, ErrorMessage = "La región no puede exceder 15 caracteres.")]
    [SinHtmlXss]
    public string? Region { get; set; }

    [StringLength(10, ErrorMessage = "El código postal no puede exceder 10 caracteres.")]
    [SinHtmlXss]
    public string? PostalCode { get; set; }

    [StringLength(15, ErrorMessage = "El país no puede exceder 15 caracteres.")]
    [SinHtmlXss]
    public string? Country { get; set; }

    [StringLength(24, ErrorMessage = "El teléfono no puede exceder 24 caracteres.")]
    [SinHtmlXss]
    public string? Phone { get; set; }

    [StringLength(24, ErrorMessage = "El fax no puede exceder 24 caracteres.")]
    [SinHtmlXss]
    public string? Fax { get; set; }
}

public class CustomerUpdateDto
{
    [Required(ErrorMessage = "El nombre de la empresa es obligatorio.")]
    [StringLength(40, ErrorMessage = "El nombre de la empresa no puede exceder 40 caracteres.")]
    [SinHtmlXss]
    public string CompanyName { get; set; } = null!;

    [StringLength(30, ErrorMessage = "El nombre de contacto no puede exceder 30 caracteres.")]
    [SinHtmlXss]
    public string? ContactName { get; set; }

    [StringLength(30, ErrorMessage = "El puesto de contacto no puede exceder 30 caracteres.")]
    [SinHtmlXss]
    public string? ContactTitle { get; set; }

    [StringLength(60, ErrorMessage = "La dirección no puede exceder 60 caracteres.")]
    [SinHtmlXss]
    public string? Address { get; set; }

    [StringLength(15, ErrorMessage = "La ciudad no puede exceder 15 caracteres.")]
    [SinHtmlXss]
    public string? City { get; set; }

    [StringLength(15, ErrorMessage = "La región no puede exceder 15 caracteres.")]
    [SinHtmlXss]
    public string? Region { get; set; }

    [StringLength(10, ErrorMessage = "El código postal no puede exceder 10 caracteres.")]
    [SinHtmlXss]
    public string? PostalCode { get; set; }

    [StringLength(15, ErrorMessage = "El país no puede exceder 15 caracteres.")]
    [SinHtmlXss]
    public string? Country { get; set; }

    [StringLength(24, ErrorMessage = "El teléfono no puede exceder 24 caracteres.")]
    [SinHtmlXss]
    public string? Phone { get; set; }

    [StringLength(24, ErrorMessage = "El fax no puede exceder 24 caracteres.")]
    [SinHtmlXss]
    public string? Fax { get; set; }
}