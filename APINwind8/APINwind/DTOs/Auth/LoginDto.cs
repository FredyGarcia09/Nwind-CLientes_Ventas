using System.ComponentModel.DataAnnotations;
using APINwind.Utils;

namespace APINwind.DTOs.Auth
{
    /// <summary>
    /// Credenciales y token de Captcha para iniciar sesión con correo y contraseña.
    /// </summary>
    public class LoginDto
    {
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

        [Required(ErrorMessage = "Completa la verificación de seguridad para continuar.")]
        public string CaptchaToken { get; set; } = string.Empty;
    }
}
