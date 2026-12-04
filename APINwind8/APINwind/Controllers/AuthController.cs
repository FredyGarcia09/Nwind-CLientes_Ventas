using System;
using System.Threading.Tasks;
using APINwind.Data;
using APINwind.DTOs.Auth;
using APINwind.Models;
using APINwind.Services;
using APINwind.Utils;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace APINwind.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class AuthController : ControllerBase
    {
        private const int MaxIntentosFallidos = 3;
        private const int MinutosBloqueo = 15;

        private readonly ContextoBD _context;
        private readonly IPasswordHasher<Usuario> _passwordHasher;
        private readonly ICaptchaService _captchaService;
        private readonly UsuarioCuentaService _cuentaService;

        public AuthController(
            ContextoBD context,
            IPasswordHasher<Usuario> passwordHasher,
            ICaptchaService captchaService,
            UsuarioCuentaService cuentaService)
        {
            _context = context;
            _passwordHasher = passwordHasher;
            _captchaService = captchaService;
            _cuentaService = cuentaService;
        }

        /// <summary>
        /// Registro autónomo de clientes (siempre asigna rol Cliente y crea ficha en Customers).
        /// </summary>
        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterClienteDto dto)
        {
            var captchaValido = await _captchaService.ValidarTokenAsync(
                dto.CaptchaToken,
                HttpContext.Connection.RemoteIpAddress?.ToString(),
                HttpContext.RequestAborted);

            if (!captchaValido)
            {
                return BadRequest(new { mensaje = "La verificación de Captcha no es válida o expiró." });
            }

            var nombre = SanitizerHelper.LimpiarTexto(dto.Nombre);
            var email = SanitizerHelper.LimpiarTexto(dto.Email).ToLowerInvariant();
            var companyName = SanitizerHelper.LimpiarTexto(dto.CompanyName);
            var phone = SanitizerHelper.LimpiarTexto(dto.Phone);

            if (nombre.Length < 3 || companyName.Length < 2 || phone.Length != 10)
            {
                return BadRequest(new { mensaje = "Verifica que tu nombre, empresa y teléfono de 10 números estén completos y sean válidos." });
            }

            var contactName = SanitizerHelper.LimpiarTextoOpcional(dto.ContactName);
            if (string.IsNullOrEmpty(contactName))
            {
                contactName = nombre.Length > 30 ? nombre.Substring(0, 30) : nombre;
            }

            var existeCorreo = await _context.Usuarios.AnyAsync(u => u.Email.ToLower() == email);
            if (existeCorreo)
            {
                return Conflict(new { mensaje = "Ya existe una cuenta registrada con ese correo electrónico." });
            }

            await using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                var customerId = await _cuentaService.GenerarCustomerIdUnicoAsync();

                var nuevoCliente = new Customer
                {
                    CustomerId = customerId,
                    CompanyName = companyName,
                    ContactName = contactName,
                    ContactTitle = SanitizerHelper.LimpiarTextoOpcional(dto.ContactTitle),
                    Address = SanitizerHelper.LimpiarTextoOpcional(dto.Address),
                    City = SanitizerHelper.LimpiarTextoOpcional(dto.City),
                    Region = SanitizerHelper.LimpiarTextoOpcional(dto.Region),
                    PostalCode = SanitizerHelper.LimpiarTextoOpcional(dto.PostalCode),
                    Country = SanitizerHelper.LimpiarTextoOpcional(dto.Country),
                    Phone = phone,
                    Fax = null,
                    Activo = true,
                    FechaBaja = null
                };

                _context.Customers.Add(nuevoCliente);
                await _context.SaveChangesAsync();

                var nuevoUsuario = new Usuario
                {
                    Email = email,
                    Nombre = nombre,
                    Rol = UsuarioCuentaService.RolCliente,
                    Activo = true,
                    IntentosFallidos = 0,
                    BloqueadoHasta = null,
                    CustomerId = customerId,
                    EmployeeId = null
                };
                nuevoUsuario.PasswordHash = _passwordHasher.HashPassword(nuevoUsuario, dto.Password);

                _context.Usuarios.Add(nuevoUsuario);
                await _context.SaveChangesAsync();

                await transaction.CommitAsync();

                return StatusCode(StatusCodes.Status201Created, new AuthRespuestaDto
                {
                    Mensaje = "Cuenta registrada exitosamente. Ya puedes iniciar sesión.",
                    Usuario = UsuarioCuentaService.MapearUsuarioActual(nuevoUsuario)
                });
            }
            catch (DbUpdateException)
            {
                await transaction.RollbackAsync();
                return Conflict(new { mensaje = "No se pudo completar el registro. Verifica que el correo no esté duplicado." });
            }
        }

        /// <summary>
        /// Inicio de sesión local con validación de Captcha, baja lógica y bloqueo por 3 intentos.
        /// </summary>
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginDto dto)
        {
            AplicarCabecerasNoCache();

            var captchaValido = await _captchaService.ValidarTokenAsync(
                dto.CaptchaToken,
                HttpContext.Connection.RemoteIpAddress?.ToString(),
                HttpContext.RequestAborted);

            if (!captchaValido)
            {
                await HttpContext.SignOutAsync("cookie");
                return BadRequest(new
                {
                    mensaje = "La verificación de Captcha no es válida o expiró.",
                    limpiar = true
                });
            }

            var email = SanitizerHelper.LimpiarTexto(dto.Email).ToLowerInvariant();
            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.Email.ToLower() == email);

            if (usuario == null)
            {
                await HttpContext.SignOutAsync("cookie");
                return Unauthorized(new
                {
                    mensaje = "Correo o contraseña incorrectos.",
                    limpiar = true,
                    bloqueada = false
                });
            }

            var errorEstado = await _cuentaService.ValidarEstadoActivoAsync(usuario);
            if (errorEstado != null)
            {
                await HttpContext.SignOutAsync("cookie");
                return StatusCode(StatusCodes.Status403Forbidden, new
                {
                    mensaje = errorEstado,
                    limpiar = true,
                    bloqueada = false
                });
            }

            var ahora = DateTime.UtcNow;
            if (usuario.BloqueadoHasta.HasValue)
            {
                if (usuario.BloqueadoHasta.Value > ahora)
                {
                    await HttpContext.SignOutAsync("cookie");
                    var minutosRestantes = (int)Math.Ceiling((usuario.BloqueadoHasta.Value - ahora).TotalMinutes);
                    return StatusCode(StatusCodes.Status423Locked, new
                    {
                        mensaje = $"Cuenta bloqueada temporalmente por superar los {MaxIntentosFallidos} intentos fallidos. Intenta nuevamente en {minutosRestantes} minuto(s).",
                        limpiar = true,
                        bloqueada = true
                    });
                }

                // Si ya venció el bloqueo previo, se reinicia el contador para este nuevo intento
                usuario.IntentosFallidos = 0;
                usuario.BloqueadoHasta = null;
            }

            var verificacion = string.IsNullOrEmpty(usuario.PasswordHash)
                ? PasswordVerificationResult.Failed
                : _passwordHasher.VerifyHashedPassword(usuario, usuario.PasswordHash, dto.Password);

            if (verificacion == PasswordVerificationResult.Failed)
            {
                await HttpContext.SignOutAsync("cookie");
                usuario.IntentosFallidos += 1;

                if (usuario.IntentosFallidos >= MaxIntentosFallidos)
                {
                    usuario.BloqueadoHasta = ahora.AddMinutes(MinutosBloqueo);
                    await _context.SaveChangesAsync();

                    return StatusCode(StatusCodes.Status423Locked, new
                    {
                        mensaje = $"Has superado el máximo de {MaxIntentosFallidos} intentos fallidos. Tu cuenta quedó bloqueada por {MinutosBloqueo} minutos.",
                        limpiar = true,
                        bloqueada = true
                    });
                }

                await _context.SaveChangesAsync();
                var restantes = MaxIntentosFallidos - usuario.IntentosFallidos;
                var mensajeError = string.IsNullOrEmpty(usuario.PasswordHash)
                    ? $"Esta cuenta no tiene contraseña local configurada; intenta con Google. Te quedan {restantes} intento(s)."
                    : $"Correo o contraseña incorrectos. Te quedan {restantes} intento(s).";

                return Unauthorized(new
                {
                    mensaje = mensajeError,
                    limpiar = true,
                    bloqueada = false
                });
            }

            if (verificacion == PasswordVerificationResult.SuccessRehashNeeded)
            {
                usuario.PasswordHash = _passwordHasher.HashPassword(usuario, dto.Password);
            }

            usuario.IntentosFallidos = 0;
            usuario.BloqueadoHasta = null;
            await _context.SaveChangesAsync();

            var principal = UsuarioCuentaService.ConstruirPrincipal(usuario);
            await HttpContext.SignInAsync("cookie", principal, new AuthenticationProperties
            {
                IsPersistent = true,
                ExpiresUtc = DateTimeOffset.UtcNow.AddHours(8)
            });

            return Ok(new AuthRespuestaDto
            {
                Mensaje = "Inicio de sesión exitoso.",
                Usuario = UsuarioCuentaService.MapearUsuarioActual(usuario)
            });
        }

        private void AplicarCabecerasNoCache()
        {
            Response.Headers.CacheControl = "no-store, no-cache";
            Response.Headers.Pragma = "no-cache";
        }

        /// <summary>
        /// Devuelve los datos seguros del usuario autenticado verificando que siga activo en BD.
        /// </summary>
        [Authorize(Policy = "loggedIn")]
        [HttpGet("me")]
        public async Task<IActionResult> Me()
        {
            var usuario = await _cuentaService.ObtenerUsuarioDesdeClaimsAsync(User);
            if (usuario == null)
            {
                await HttpContext.SignOutAsync("cookie");
                return Unauthorized(new { mensaje = "La sesión no es válida." });
            }

            var errorEstado = await _cuentaService.ValidarEstadoActivoAsync(usuario);
            if (errorEstado != null)
            {
                await HttpContext.SignOutAsync("cookie");
                return StatusCode(StatusCodes.Status403Forbidden, new { mensaje = errorEstado });
            }

            return Ok(UsuarioCuentaService.MapearUsuarioActual(usuario));
        }

        /// <summary>
        /// Cierra la sesión actual eliminando la cookie de autenticación.
        /// </summary>
        [HttpPost("logout")]
        public async Task<IActionResult> Logout()
        {
            await HttpContext.SignOutAsync("cookie");
            return Ok(new { mensaje = "Sesión cerrada correctamente." });
        }
    }
}
