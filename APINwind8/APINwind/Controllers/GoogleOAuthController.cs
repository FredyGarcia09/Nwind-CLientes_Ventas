using System.Threading.Tasks;
using APINwind.Models;
using APINwind.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;

namespace APINwind.Controllers
{
    [Route("auth/[controller]")]
    [ApiController]
    public class GoogleOAuthController : ControllerBase
    {
        private readonly FrontendOriginOptions _frontendOrigins;
        private readonly UsuarioCuentaService _cuentaService;

        public GoogleOAuthController(
            FrontendOriginOptions frontendOrigins,
            UsuarioCuentaService cuentaService)
        {
            _frontendOrigins = frontendOrigins;
            _cuentaService = cuentaService;
        }

        // Inicia el flujo de login con Google validando returnUrl contra orígenes permitidos
        [HttpGet("google")]
        public IActionResult GoogleLogin([FromQuery] string? returnUrl)
        {
            var destinoSeguro = _frontendOrigins.ValidarReturnUrl(returnUrl)
                ?? _frontendOrigins.DefaultLoginUrl;

            var properties = new AuthenticationProperties
            {
                RedirectUri = destinoSeguro
            };

            return Challenge(properties, "Google");
        }

        // Verifica si la sesión sigue activa y devuelve los datos seguros del usuario
        [HttpGet("response")]
        public async Task<IActionResult> GoogleResponse()
        {
            var (usuario, errorResult) = await ObtenerUsuarioActivoOErrorAsync();
            if (errorResult != null)
            {
                return errorResult;
            }

            return Ok(UsuarioCuentaService.MapearUsuarioActual(usuario!));
        }

        // Devuelve el nombre del usuario autenticado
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

        // Cierra la sesión actual, elimina la cookie y valida returnUrl contra orígenes permitidos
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
                    mensaje = "Aun no se inicia sesión con Google"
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
