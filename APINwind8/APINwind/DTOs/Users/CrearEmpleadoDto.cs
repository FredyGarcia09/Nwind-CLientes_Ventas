using System;
using System.ComponentModel.DataAnnotations;
using APINwind.Utils;

namespace APINwind.DTOs.Users
{
    /// <summary>
    /// Datos para dar de alta un Empleado en Employees y Usuarios con las longitudes reales de BD.
    /// </summary>
    public class CrearEmpleadoDto
    {
        [Required(ErrorMessage = "El nombre es obligatorio.")]
        [StringLength(10, MinimumLength = 2, ErrorMessage = "Ingresa un nombre válido que empiece con una letra (máx. 10 caracteres, sin emojis).")]
        [RegularExpression(
            ValidationPatterns.NombrePersona,
            ErrorMessage = "Ingresa un nombre válido que empiece con una letra (máx. 10 caracteres, sin emojis).")]
        [SinHtmlXss]
        public string FirstName { get; set; } = string.Empty;

        [Required(ErrorMessage = "El apellido es obligatorio.")]
        [StringLength(20, MinimumLength = 2, ErrorMessage = "Ingresa un apellido válido que empiece con una letra (máx. 20 caracteres, sin emojis).")]
        [RegularExpression(
            ValidationPatterns.NombrePersona,
            ErrorMessage = "Ingresa un apellido válido que empiece con una letra (máx. 20 caracteres, sin emojis).")]
        [SinHtmlXss]
        public string LastName { get; set; } = string.Empty;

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

        [StringLength(30, ErrorMessage = "El puesto no puede tener más de 30 caracteres.")]
        [RegularExpression(
            ValidationPatterns.CargoPuesto,
            ErrorMessage = "Ingresa un texto válido que empiece con una letra (por ejemplo: Gerente de Ventas o Lic.).")]
        [SinHtmlXss]
        public string? Title { get; set; }

        [StringLength(25, ErrorMessage = "El tratamiento de cortesía no puede tener más de 25 caracteres.")]
        [RegularExpression(
            ValidationPatterns.CargoPuesto,
            ErrorMessage = "Ingresa un texto válido que empiece con una letra (por ejemplo: Gerente de Ventas o Lic.).")]
        [SinHtmlXss]
        public string? TitleOfCourtesy { get; set; }

        public DateTime? BirthDate { get; set; }

        public DateTime? HireDate { get; set; }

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

        [StringLength(10, ErrorMessage = "El teléfono debe tener exactamente 10 números, sin espacios ni letras (ejemplo: 4151234567).")]
        [RegularExpression(
            ValidationPatterns.Telefono10Digitos,
            ErrorMessage = "El teléfono debe tener exactamente 10 números, sin espacios ni letras (ejemplo: 4151234567).")]
        [SinHtmlXss]
        public string? HomePhone { get; set; }

        [StringLength(500, ErrorMessage = "Las notas no pueden superar los 500 caracteres ni contener emojis o etiquetas HTML.")]
        [SinHtmlXss(ErrorMessage = "Las notas no pueden superar los 500 caracteres ni contener emojis o etiquetas HTML.")]
        public string? Notes { get; set; }
    }
}
