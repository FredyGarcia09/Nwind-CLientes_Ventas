using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using System.Threading.Tasks;

namespace APINwind.Controllers
{
    [Route("auth/[controller]")]
    [ApiController]
    public class GoogleOAuthController : ControllerBase
    {
        // Inicia el flujo de login con Google y redirige al frontend
        [HttpGet("google")]
        public IActionResult GoogleLogin([FromQuery] string? returnUrl)
        {

            if (string.IsNullOrWhiteSpace(returnUrl))
                returnUrl = "http://localhost:5500/";

            var properties = new AuthenticationProperties
            {
                RedirectUri = returnUrl
            };

            return Challenge(properties, "Google");
        }

        // Verifica si la sesión sigue activa y devuelve los datos del usuario
        [HttpGet("response")]
        public IActionResult GoogleResponse()
        {
            var nombre = User.FindFirst(ClaimTypes.Name)?.Value;
            var email = User.FindFirst(ClaimTypes.Email)?.Value;

            if (string.IsNullOrEmpty(email))
            {
                return Unauthorized(new
                {
                    mensaje = "Aun no se inicia sesión con Google"
                });
            }

            return Ok(new
            {
                nombre,
                email
            });
        }

        // Devuelve el nombre del usuario autenticado
        [HttpGet("usuario")]
        [HttpGet("nombre")]
        public IActionResult ObtenerNombreUsuario()
        {
            var nombre = User.FindFirst(ClaimTypes.Name)?.Value;

            if (string.IsNullOrEmpty(nombre))
            {
                return Unauthorized(new
                {
                    mensaje = "Aun no se inicia sesión con Google"
                });
            }

            return Ok(new
            {
                nombre
            });
        }

        // Cierra la sesión actual y elimina la cookie
        [HttpGet("logout")]
        public async Task<IActionResult> Logout([FromQuery] string? returnUrl)
        {
            await HttpContext.SignOutAsync("cookie");

            if (string.IsNullOrWhiteSpace(returnUrl))
                returnUrl = "http://localhost:5500/login.html";

            return Redirect(returnUrl);
        }
    }
}
