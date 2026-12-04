using System.ComponentModel.DataAnnotations;
using APINwind.Utils;

namespace APINwind.DTOs.Users
{
    /// <summary>
    /// Datos para dar de alta una cuenta con rol Administrador.
    /// </summary>
    public class CrearAdministradorDto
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
    }

    /// <summary>
    /// Payload para activar o desactivar lógicamente una cuenta de usuario.
    /// </summary>
    public class CambiarEstadoUsuarioDto
    {
        [Required(ErrorMessage = "Debes indicar el estado Activo.")]
        public bool? Activo { get; set; }
    }
}
