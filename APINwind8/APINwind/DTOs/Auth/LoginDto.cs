using System.ComponentModel.DataAnnotations;
using APINwind.Utils;

namespace APINwind.DTOs.Auth
{
    public class LoginDto
    {
        [Required(ErrorMessage = "El correo electrónico es obligatorio.")]
        [StringLength(100, ErrorMessage = "Ingresa un correo electrónico válido.")]
        [EmailAddress(ErrorMessage = "Ingresa un correo electrónico válido.")]
        [SinHtmlXss]
        public string Email { get; set; } = string.Empty;

        [Required(ErrorMessage = "La contraseña es obligatoria.")]
        [StringLength(100, ErrorMessage = "La contraseña excede la longitud permitida.")]
        [SinEmojis]
        public string Password { get; set; } = string.Empty;

        [Required(ErrorMessage = "Completa la verificación de seguridad para continuar.")]
        public string CaptchaToken { get; set; } = string.Empty;
    }
}
