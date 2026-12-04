using System.ComponentModel.DataAnnotations;
using APINwind.Utils;

namespace APINwind.DTOs.Auth
{
    /// <summary>
    /// Datos requeridos para el registro autónomo de un cliente.
    /// </summary>
    public class RegisterClienteDto
    {
        [Required(ErrorMessage = "El nombre completo es obligatorio.")]
        [StringLength(150, MinimumLength = 3, ErrorMessage = "Ingresa un nombre válido que empiece con una letra (no puede iniciar con números ni tener emojis).")]
        [RegularExpression(
            ValidationPatterns.NombrePersona,
            ErrorMessage = "Ingresa un nombre válido que empiece con una letra (no puede iniciar con números ni tener emojis).")]
        [SinHtmlXss]
        public string Nombre { get; set; } = string.Empty;

        [Required(ErrorMessage = "El correo electrónico es obligatorio.")]
        [StringLength(100, MinimumLength = 6, ErrorMessage = "Ingresa un correo electrónico válido, por ejemplo: nombre@correo.com (entre 6 y 100 caracteres, sin espacios ni acentos).")]
        [EmailAddress(ErrorMessage = "Ingresa un correo electrónico válido, por ejemplo: nombre@correo.com (entre 6 y 100 caracteres, sin espacios ni acentos).")]
        [RegularExpression(
            ValidationPatterns.EmailCompleto,
            ErrorMessage = "Ingresa un correo electrónico válido, por ejemplo: nombre@correo.com (entre 6 y 100 caracteres, sin espacios ni acentos).")]
        [SinHtmlXss]
        public string Email { get; set; } = string.Empty;

        [Required(ErrorMessage = "La contraseña es obligatoria.")]
        [StringLength(100, MinimumLength = 8, ErrorMessage = "La contraseña debe tener al menos 8 caracteres, incluyendo una letra mayúscula, una minúscula y un número.")]
        [RegularExpression(
            ValidationPatterns.ContrasenaSegura,
            ErrorMessage = "La contraseña debe tener al menos 8 caracteres, incluyendo una letra mayúscula, una minúscula y un número.")]
        [SinEmojis]
        public string Password { get; set; } = string.Empty;

        [Required(ErrorMessage = "Las contraseñas no coinciden. Escribe exactamente la misma contraseña.")]
        [Compare("Password", ErrorMessage = "Las contraseñas no coinciden. Escribe exactamente la misma contraseña.")]
        [SinEmojis]
        public string ConfirmPassword { get; set; } = string.Empty;

        [Required(ErrorMessage = "El nombre de la empresa es obligatorio.")]
        [StringLength(40, MinimumLength = 2, ErrorMessage = "Ingresa el nombre de la empresa (debe incluir al menos una letra; no puede contener solo números).")]
        [RegularExpression(
            ValidationPatterns.EmpresaComercial,
            ErrorMessage = "Ingresa el nombre de la empresa (debe incluir al menos una letra; no puede contener solo números).")]
        [SinHtmlXss]
        public string CompanyName { get; set; } = string.Empty;

        [StringLength(30, ErrorMessage = "El nombre de contacto no puede tener más de 30 caracteres.")]
        [RegularExpression(
            ValidationPatterns.NombrePersona,
            ErrorMessage = "Ingresa un nombre válido que empiece con una letra (no puede iniciar con números ni tener emojis).")]
        [SinHtmlXss]
        public string? ContactName { get; set; }

        [StringLength(30, ErrorMessage = "El cargo no puede tener más de 30 caracteres.")]
        [RegularExpression(
            ValidationPatterns.CargoPuesto,
            ErrorMessage = "Ingresa un texto válido que empiece con una letra (por ejemplo: Gerente de Ventas o Lic.).")]
        [SinHtmlXss]
        public string? ContactTitle { get; set; }

        [StringLength(60, ErrorMessage = "La dirección no puede tener más de 60 caracteres.")]
        [RegularExpression(
            ValidationPatterns.Direccion,
            ErrorMessage = "Ingresa una dirección válida con el nombre de la calle y, si agregas #, escribe solo números después (ejemplo: Av. Hidalgo #120).")]
        [SinHtmlXss]
        public string? Address { get; set; }

        [StringLength(15, ErrorMessage = "La ciudad no puede tener más de 15 caracteres.")]
        [RegularExpression(
            ValidationPatterns.UbicacionSinNumeros,
            ErrorMessage = "Ingresa un nombre válido usando solo letras, espacios o puntos, sin números (ejemplo: San Miguel).")]
        [SinHtmlXss]
        public string? City { get; set; }

        [StringLength(15, ErrorMessage = "La región o estado no puede tener más de 15 caracteres.")]
        [RegularExpression(
            ValidationPatterns.UbicacionSinNumeros,
            ErrorMessage = "Ingresa un nombre válido usando solo letras, espacios o puntos, sin números (ejemplo: San Miguel).")]
        [SinHtmlXss]
        public string? Region { get; set; }

        [StringLength(10, ErrorMessage = "Ingresa un código postal válido de 5 a 10 caracteres que incluya al menos un número (ejemplo: 37700).")]
        [RegularExpression(
            ValidationPatterns.CodigoPostal,
            ErrorMessage = "Ingresa un código postal válido de 5 a 10 caracteres que incluya al menos un número (ejemplo: 37700).")]
        [SinHtmlXss]
        public string? PostalCode { get; set; }

        [StringLength(15, ErrorMessage = "El país no puede tener más de 15 caracteres.")]
        [RegularExpression(
            ValidationPatterns.UbicacionSinNumeros,
            ErrorMessage = "Ingresa un nombre válido usando solo letras, espacios o puntos, sin números (ejemplo: San Miguel).")]
        [SinHtmlXss]
        public string? Country { get; set; }

        [Required(ErrorMessage = "El teléfono es obligatorio.")]
        [StringLength(10, MinimumLength = 10, ErrorMessage = "El teléfono debe tener exactamente 10 números, sin espacios ni letras (ejemplo: 4151234567).")]
        [RegularExpression(
            ValidationPatterns.Telefono10Digitos,
            ErrorMessage = "El teléfono debe tener exactamente 10 números, sin espacios ni letras (ejemplo: 4151234567).")]
        [SinHtmlXss]
        public string Phone { get; set; } = string.Empty;

        [Required(ErrorMessage = "Completa la verificación de seguridad para continuar.")]
        public string CaptchaToken { get; set; } = string.Empty;
    }
}
