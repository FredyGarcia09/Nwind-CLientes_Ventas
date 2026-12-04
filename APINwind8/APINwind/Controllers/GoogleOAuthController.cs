using System.Threading.Tasks;
using APINwind.Models;
using APINwind.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.WebUtilities;

namespace APINwind.Controllers
{
    [Route("auth/[controller]")]
    [ApiController]
    public class GoogleOAuthController : ControllerBase
    {
        private readonly FrontendOriginOptions _frontendOrigins;
        private readonly UsuarioCuentaService _cuentaService;
        private readonly ICaptchaService _captchaService;

        public GoogleOAuthController(
            FrontendOriginOptions frontendOrigins,
            UsuarioCuentaService cuentaService,
            ICaptchaService captchaService)
        {
            _frontendOrigins = frontendOrigins;
            _cuentaService = cuentaService;
            _captchaService = captchaService;
        }

        // Valida el captcha y la URL de retorno antes de redirigir a Google
        [HttpGet("google")]
        public async Task<IActionResult> GoogleLogin([FromQuery] string? returnUrl, [FromQuery] string? captchaToken)
        {
            var destinoSeguro = _frontendOrigins.ValidarReturnUrl(returnUrl)
                ?? _frontendOrigins.DefaultLoginUrl;

            var captchaValido = await _captchaService.ValidarTokenAsync(
                captchaToken,
                HttpContext.Connection.RemoteIpAddress?.ToString(),
                HttpContext.RequestAborted);

            if (!captchaValido)
            {
                var urlError = QueryHelpers.AddQueryString(
                    destinoSeguro,
                    "error",
                    "Completa la verificación \"No soy un robot\" antes de continuar con Google.");
                return Redirect(urlError);
            }

            var properties = new AuthenticationProperties
            {
                RedirectUri = destinoSeguro
            };

            return Challenge(properties, "Google");
        }

        // Devuelve los datos del usuario si la sesión sigue activa
        [HttpGet("response")]
        public async Task<IActionResult> GoogleResponse()
        {
            var (usuario, errorResult) = await ObtenerUsuarioActivoOErrorAsync();
            if (errorResult != null)
            {
                return errorResult;
            }

            return Ok(await _cuentaService.ConstruirUsuarioActualAsync(usuario!));
        }

        [HttpGet("usuario")]
        [HttpGet("nombre")]
        public async Task<IActionResult> ObtenerNombreUsuario()
        {
            var (usuario, errorResult) = await ObtenerUsuarioActivoOErrorAsync();
            if (errorResult != null)
            {
                return errorResult;
            }

            return Ok(new
            {
                nombre = usuario!.Nombre
            });
        }

        // Cierra la sesión y redirige solo a una URL permitida
        [HttpGet("logout")]
        public async Task<IActionResult> Logout([FromQuery] string? returnUrl)
        {
            await HttpContext.SignOutAsync("cookie");

            var destinoSeguro = _frontendOrigins.ValidarReturnUrl(returnUrl)
                ?? _frontendOrigins.DefaultLoginUrl;

            return Redirect(destinoSeguro);
        }

        private async Task<(Usuario? Usuario, IActionResult? ErrorResult)> ObtenerUsuarioActivoOErrorAsync()
        {
            var usuario = await _cuentaService.ObtenerUsuarioDesdeClaimsAsync(User);
            if (usuario == null)
            {
                return (null, Unauthorized(new
                {
                    mensaje = "No hay una sesión activa."
                }));
            }

            var errorEstado = await _cuentaService.ValidarEstadoActivoAsync(usuario);
            if (errorEstado != null)
            {
                await HttpContext.SignOutAsync("cookie");
                return (null, StatusCode(403, new { mensaje = errorEstado }));
            }

            return (usuario, null);
        }
    }
}
