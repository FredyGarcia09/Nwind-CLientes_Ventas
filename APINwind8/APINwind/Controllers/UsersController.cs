using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using APINwind.Data;
using APINwind.DTOs.Users;
using APINwind.Models;
using APINwind.Services;
using APINwind.Utils;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace APINwind.Controllers
{
    [Authorize(Policy = "SoloAdmin")]
    [Route("api/[controller]")]
    [ApiController]
    public class UsersController : ControllerBase
    {
        private static readonly HashSet<string> RolesValidos = new(StringComparer.Ordinal)
        {
            UsuarioCuentaService.RolAdministrador,
            UsuarioCuentaService.RolEmpleado,
            UsuarioCuentaService.RolCliente
        };

        private readonly ContextoBD _context;
        private readonly IPasswordHasher<Usuario> _passwordHasher;

        public UsersController(
            ContextoBD context,
            IPasswordHasher<Usuario> passwordHasher)
        {
            _context = context;
            _passwordHasher = passwordHasher;
        }

        /// <summary>
        /// Lista las cuentas del sistema sin exponer PasswordHash ni Photo de Employees.
        /// </summary>
        [HttpGet]
        public async Task<IActionResult> ObtenerUsuarios([FromQuery] string? rol = null)
        {
            var consulta = _context.Usuarios.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(rol))
            {
                var rolLimpio = SanitizerHelper.LimpiarTexto(rol);
                if (!RolesValidos.Contains(rolLimpio))
                {
                    return BadRequest(new { mensaje = "El filtro de rol especificado no es válido." });
                }

                consulta = consulta.Where(u => u.Rol == rolLimpio);
            }

            var usuarios = await ProyectarListado(consulta.OrderBy(u => u.Id)).ToListAsync();
            return Ok(usuarios);
        }

        /// <summary>
        /// Obtiene el detalle seguro de un usuario por ID.
        /// </summary>
        [HttpGet("{id:int}")]
        public async Task<IActionResult> ObtenerUsuarioPorId(int id)
        {
            var usuario = await ProyectarListado(_context.Usuarios.AsNoTracking().Where(u => u.Id == id))
                .FirstOrDefaultAsync();

            if (usuario == null)
            {
                return NotFound(new { mensaje = "El usuario solicitado no existe." });
            }

            return Ok(usuario);
        }

        /// <summary>
        /// Da de alta un Empleado en Employees y Usuarios dentro de una sola transacción.
        /// </summary>
        [HttpPost("empleados")]
        public async Task<IActionResult> CrearEmpleado([FromBody] CrearEmpleadoDto dto)
        {
            var firstName = SanitizerHelper.LimpiarTexto(dto.FirstName);
            var lastName = SanitizerHelper.LimpiarTexto(dto.LastName);
            var email = SanitizerHelper.LimpiarTexto(dto.Email).ToLowerInvariant();

            if (firstName.Length < 2 || lastName.Length < 2)
            {
                return BadRequest(new { mensaje = "Ingresa un nombre y apellido válidos que empiecen con una letra (sin emojis)." });
            }

            var hoy = DateTime.Today;
            if (dto.BirthDate.HasValue)
            {
                var fechaNacimiento = dto.BirthDate.Value.Date;
                if (fechaNacimiento.Year < 1900 || fechaNacimiento >= hoy || fechaNacimiento > hoy.AddYears(-18))
                {
                    return BadRequest(new { mensaje = "Selecciona una fecha de nacimiento válida (el empleado debe ser mayor de 18 años)." });
                }
            }

            if (dto.HireDate.HasValue)
            {
                var fechaContratacion = dto.HireDate.Value.Date;
                if (fechaContratacion.Year < 1900 || fechaContratacion > hoy.AddDays(30))
                {
                    return BadRequest(new { mensaje = "Selecciona una fecha de contratación válida (debe ser posterior a la fecha de nacimiento)." });
                }

                if (dto.BirthDate.HasValue && fechaContratacion <= dto.BirthDate.Value.Date)
                {
                    return BadRequest(new { mensaje = "Selecciona una fecha de contratación válida (debe ser posterior a la fecha de nacimiento)." });
                }
            }

            var existeCorreo = await _context.Usuarios.AnyAsync(u => u.Email.ToLower() == email);
            if (existeCorreo)
            {
                return Conflict(new { mensaje = "Ya existe una cuenta registrada con ese correo electrónico." });
            }

            await using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                var nuevoEmpleado = new Employee
                {
                    FirstName = firstName,
                    LastName = lastName,
                    Title = SanitizerHelper.LimpiarTextoOpcional(dto.Title),
                    TitleOfCourtesy = SanitizerHelper.LimpiarTextoOpcional(dto.TitleOfCourtesy),
                    BirthDate = dto.BirthDate?.Date,
                    HireDate = dto.HireDate?.Date,
                    Address = SanitizerHelper.LimpiarTextoOpcional(dto.Address),
                    City = SanitizerHelper.LimpiarTextoOpcional(dto.City),
                    Region = SanitizerHelper.LimpiarTextoOpcional(dto.Region),
                    PostalCode = SanitizerHelper.LimpiarTextoOpcional(dto.PostalCode),
                    Country = SanitizerHelper.LimpiarTextoOpcional(dto.Country),
                    HomePhone = SanitizerHelper.LimpiarTextoOpcional(dto.HomePhone),
                    Extension = null,
                    Notes = SanitizerHelper.LimpiarTextoOpcional(dto.Notes) ?? string.Empty,
                    ReportsTo = null
                };

                _context.Employees.Add(nuevoEmpleado);
                await _context.SaveChangesAsync();

                var nuevoUsuario = new Usuario
                {
                    Email = email,
                    Nombre = $"{firstName} {lastName}",
                    Rol = UsuarioCuentaService.RolEmpleado,
                    Activo = true,
                    IntentosFallidos = 0,
                    BloqueadoHasta = null,
                    CustomerId = null,
                    EmployeeId = nuevoEmpleado.EmployeeId
                };
                nuevoUsuario.PasswordHash = _passwordHasher.HashPassword(nuevoUsuario, dto.Password);

                _context.Usuarios.Add(nuevoUsuario);
                await _context.SaveChangesAsync();

                await transaction.CommitAsync();

                return CreatedAtAction(nameof(ObtenerUsuarioPorId), new { id = nuevoUsuario.Id }, new
                {
                    mensaje = "Empleado registrado exitosamente.",
                    usuario = MapearUsuarioListado(nuevoUsuario, nuevoEmpleado)
                });
            }
            catch (DbUpdateException)
            {
                await transaction.RollbackAsync();
                return Conflict(new { mensaje = "No se pudo registrar el empleado. Verifica que el correo no esté duplicado." });
            }
        }

        /// <summary>
        /// Da de alta una cuenta con rol Administrador.
        /// </summary>
        [HttpPost("administradores")]
        public async Task<IActionResult> CrearAdministrador([FromBody] CrearAdministradorDto dto)
        {
            var nombre = SanitizerHelper.LimpiarTexto(dto.Nombre);
            var email = SanitizerHelper.LimpiarTexto(dto.Email).ToLowerInvariant();

            if (nombre.Length < 3)
            {
                return BadRequest(new { mensaje = "Ingresa un nombre válido que empiece con una letra (no puede iniciar con números ni tener emojis)." });
            }

            var existeCorreo = await _context.Usuarios.AnyAsync(u => u.Email.ToLower() == email);
            if (existeCorreo)
            {
                return Conflict(new { mensaje = "Ya existe una cuenta registrada con ese correo electrónico." });
            }

            var nuevoAdmin = new Usuario
            {
                Email = email,
                Nombre = nombre,
                Rol = UsuarioCuentaService.RolAdministrador,
                Activo = true,
                IntentosFallidos = 0,
                BloqueadoHasta = null,
                CustomerId = null,
                EmployeeId = null
            };
            nuevoAdmin.PasswordHash = _passwordHasher.HashPassword(nuevoAdmin, dto.Password);

            _context.Usuarios.Add(nuevoAdmin);
            await _context.SaveChangesAsync();

            return CreatedAtAction(nameof(ObtenerUsuarioPorId), new { id = nuevoAdmin.Id }, new
            {
                mensaje = "Administrador registrado exitosamente.",
                usuario = MapearUsuarioListado(nuevoAdmin, null)
            });
        }

        /// <summary>
        /// Activa o desactiva lógicamente una cuenta (impide que el admin en sesión se desactive a sí mismo).
        /// </summary>
        [HttpPatch("{id:int}/estado")]
        public async Task<IActionResult> CambiarEstado(int id, [FromBody] CambiarEstadoUsuarioDto dto)
        {
            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.Id == id);
            if (usuario == null)
            {
                return NotFound(new { mensaje = "El usuario solicitado no existe." });
            }

            var nuevoEstado = dto.Activo!.Value;
            var idSesionStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (int.TryParse(idSesionStr, out var idSesion) && idSesion == id && !nuevoEstado)
            {
                return BadRequest(new { mensaje = "No puedes desactivar tu propia cuenta mientras tienes la sesión iniciada." });
            }

            usuario.Activo = nuevoEstado;
            if (nuevoEstado)
            {
                usuario.IntentosFallidos = 0;
                usuario.BloqueadoHasta = null;
            }

            if (!string.IsNullOrWhiteSpace(usuario.CustomerId))
            {
                var cliente = await _context.Customers.FirstOrDefaultAsync(c => c.CustomerId == usuario.CustomerId);
                if (cliente != null)
                {
                    cliente.Activo = nuevoEstado;
                    cliente.FechaBaja = nuevoEstado ? null : (cliente.FechaBaja ?? DateTime.UtcNow);
                }
            }

            await _context.SaveChangesAsync();

            var usuarioDto = await ProyectarListado(_context.Usuarios.AsNoTracking().Where(u => u.Id == id))
                .FirstAsync();

            return Ok(new
            {
                mensaje = nuevoEstado ? "Cuenta activada correctamente." : "Cuenta desactivada correctamente.",
                usuario = usuarioDto
            });
        }

        /// <summary>
        /// Bloquea el borrado físico para proteger integridad histórica de Orders.
        /// </summary>
        [HttpDelete("{id:int}")]
        public IActionResult EliminarFisicamenteBloqueado(int id)
        {
            return BadRequest(new
            {
                mensaje = "No se permite la eliminación física de usuarios ni empleados. Usa la desactivación lógica."
            });
        }

        private static IQueryable<UsuarioListadoDto> ProyectarListado(IQueryable<Usuario> consulta)
        {
            return consulta.Select(u => new UsuarioListadoDto
            {
                Id = u.Id,
                Nombre = u.Nombre,
                Email = u.Email,
                Rol = u.Rol,
                Activo = u.Activo,
                IntentosFallidos = u.IntentosFallidos,
                BloqueadoHasta = u.BloqueadoHasta,
                CustomerId = u.CustomerId,
                EmployeeId = u.EmployeeId,
                Empleado = u.Employee == null ? null : new EmpleadoResumenDto
                {
                    EmployeeId = u.Employee.EmployeeId,
                    FirstName = u.Employee.FirstName,
                    LastName = u.Employee.LastName,
                    Title = u.Employee.Title,
                    HomePhone = u.Employee.HomePhone,
                    City = u.Employee.City,
                    Country = u.Employee.Country
                }
            });
        }

        private static UsuarioListadoDto MapearUsuarioListado(Usuario usuario, Employee? empleado)
        {
            return new UsuarioListadoDto
            {
                Id = usuario.Id,
                Nombre = usuario.Nombre,
                Email = usuario.Email,
                Rol = usuario.Rol,
                Activo = usuario.Activo,
                IntentosFallidos = usuario.IntentosFallidos,
                BloqueadoHasta = usuario.BloqueadoHasta,
                CustomerId = usuario.CustomerId,
                EmployeeId = usuario.EmployeeId,
                Empleado = empleado == null ? null : new EmpleadoResumenDto
                {
                    EmployeeId = empleado.EmployeeId,
                    FirstName = empleado.FirstName,
                    LastName = empleado.LastName,
                    Title = empleado.Title,
                    HomePhone = empleado.HomePhone,
                    City = empleado.City,
                    Country = empleado.Country
                }
            };
        }
    }
}
