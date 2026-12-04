using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Threading.Tasks;
using APINwind.Data;
using APINwind.DTOs.Auth;
using APINwind.Models;
using APINwind.Utils;
using Microsoft.EntityFrameworkCore;

namespace APINwind.Services
{
    // Operaciones compartidas de cuentas, claims y verificación de clientes
    public class UsuarioCuentaService
    {
        public const string RolCliente = "Cliente";
        public const string RolEmpleado = "Empleado";
        public const string RolAdministrador = "Administrador";

        private readonly ContextoBD _context;

        public UsuarioCuentaService(ContextoBD context)
        {
            _context = context;
        }

        public async Task<string> GenerarCustomerIdUnicoAsync()
        {
            const string alfabeto = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

            for (var intento = 0; intento < 30; intento++)
            {
                var buffer = new char[5];
                for (var i = 0; i < buffer.Length; i++)
                {
                    buffer[i] = alfabeto[RandomNumberGenerator.GetInt32(alfabeto.Length)];
                }

                var candidato = new string(buffer);
                var existe = await _context.Customers.AnyAsync(c => c.CustomerId == candidato);
                if (!existe)
                {
                    return candidato;
                }
            }

            throw new InvalidOperationException("No fue posible generar un identificador único de cliente.");
        }

        public async Task<string?> ValidarEstadoActivoAsync(Usuario usuario)
        {
            if (!usuario.Activo)
            {
                return "Tu cuenta se encuentra desactivada. Contacta al administrador.";
            }

            if (!string.IsNullOrEmpty(usuario.CustomerId))
            {
                var clienteActivo = await _context.Customers
                    .AsNoTracking()
                    .Where(c => c.CustomerId == usuario.CustomerId)
                    .Select(c => (bool?)c.Activo)
                    .FirstOrDefaultAsync();

                if (clienteActivo == false)
                {
                    return "Tu cuenta de cliente se encuentra dada de baja. Contacta al administrador.";
                }
            }

            return null;
        }

        public async Task<Usuario?> ObtenerUsuarioDesdeClaimsAsync(ClaimsPrincipal? principal)
        {
            if (principal == null)
                return null;

            var idClaim = principal.FindFirstValue(ClaimTypes.NameIdentifier);
            if (int.TryParse(idClaim, out var userId))
            {
                return await _context.Usuarios.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);
            }

            var emailClaim = principal.FindFirstValue(ClaimTypes.Email)?.Trim().ToLowerInvariant();
            if (!string.IsNullOrEmpty(emailClaim))
            {
                return await _context.Usuarios.AsNoTracking().FirstOrDefaultAsync(u => u.Email.ToLower() == emailClaim);
            }

            return null;
        }

        // Busca al usuario por correo o lo registra como Cliente si entra por primera vez
        public async Task<(Usuario? Usuario, string? Error)> ObtenerORegistrarUsuarioGoogleAsync(string emailRaw, string? nombreRaw)
        {
            var email = SanitizerHelper.LimpiarTexto(emailRaw).ToLowerInvariant();
            var nombre = SanitizerHelper.LimpiarTexto(nombreRaw)
                .Replace("<", string.Empty)
                .Replace(">", string.Empty);
            if (string.IsNullOrWhiteSpace(nombre))
            {
                nombre = "Usuario de Google";
            }
            if (nombre.Length > 150)
            {
                nombre = nombre.Substring(0, 150);
            }

            var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.Email.ToLower() == email);

            if (usuario != null)
            {
                var errorEstado = await ValidarEstadoActivoAsync(usuario);
                if (errorEstado != null)
                {
                    return (null, errorEstado);
                }

                // Si la cuenta de cliente aún no tiene ficha en Customers, se crea y vincula
                if (string.Equals(usuario.Rol, RolCliente, StringComparison.Ordinal) &&
                    string.IsNullOrWhiteSpace(usuario.CustomerId))
                {
                    await using var txVinculo = await _context.Database.BeginTransactionAsync();
                    var nuevoCustomerId = await CrearFichaClienteAsync(usuario.Nombre);
                    usuario.CustomerId = nuevoCustomerId;
                    await _context.SaveChangesAsync();
                    await txVinculo.CommitAsync();
                }

                return (usuario, null);
            }

            await using var transaction = await _context.Database.BeginTransactionAsync();
            var customerId = await CrearFichaClienteAsync(nombre);

            var nuevoUsuario = new Usuario
            {
                Email = email,
                Nombre = nombre,
                Rol = RolCliente,
                PasswordHash = null,
                Activo = true,
                IntentosFallidos = 0,
                BloqueadoHasta = null,
                CustomerId = customerId,
                EmployeeId = null
            };

            _context.Usuarios.Add(nuevoUsuario);
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();

            return (nuevoUsuario, null);
        }

        private async Task<string> CrearFichaClienteAsync(string nombre)
        {
            var customerId = await GenerarCustomerIdUnicoAsync();
            var contactName = nombre.Length > 30 ? nombre.Substring(0, 30) : nombre;

            _context.Customers.Add(new Customer
            {
                CustomerId = customerId,
                CompanyName = string.Empty,
                ContactName = contactName,
                Activo = true,
                FechaBaja = null
            });
            await _context.SaveChangesAsync();

            return customerId;
        }

        public static ClaimsPrincipal ConstruirPrincipal(Usuario usuario)
        {
            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, usuario.Id.ToString()),
                new(ClaimTypes.Email, usuario.Email),
                new(ClaimTypes.Name, usuario.Nombre),
                new(ClaimTypes.Role, usuario.Rol)
            };

            if (!string.IsNullOrWhiteSpace(usuario.CustomerId))
            {
                claims.Add(new Claim("CustomerId", usuario.CustomerId));
            }

            if (usuario.EmployeeId.HasValue)
            {
                claims.Add(new Claim("EmployeeId", usuario.EmployeeId.Value.ToString()));
            }

            var identity = new ClaimsIdentity(claims, "cookie");
            return new ClaimsPrincipal(identity);
        }

        // Comprueba si el cliente ya completó empresa y teléfono en BD
        public async Task<bool> EvaluarPerfilCompletoAsync(Usuario usuario)
        {
            if (!string.Equals(usuario.Rol, RolCliente, StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }

            if (string.IsNullOrWhiteSpace(usuario.CustomerId))
            {
                return false;
            }

            var cliente = await _context.Customers
                .AsNoTracking()
                .Where(c => c.CustomerId == usuario.CustomerId)
                .Select(c => new { c.CompanyName, c.Phone })
                .FirstOrDefaultAsync();

            return cliente != null
                && !string.IsNullOrWhiteSpace(cliente.CompanyName)
                && !string.IsNullOrWhiteSpace(cliente.Phone);
        }

        public async Task<UsuarioActualDto> ConstruirUsuarioActualAsync(Usuario usuario)
        {
            var perfilCompleto = await EvaluarPerfilCompletoAsync(usuario);
            return MapearUsuarioActual(usuario, perfilCompleto);
        }

        public static UsuarioActualDto MapearUsuarioActual(Usuario usuario, bool perfilCompleto = true)
        {
            return new UsuarioActualDto
            {
                Id = usuario.Id,
                Nombre = usuario.Nombre,
                Email = usuario.Email,
                Rol = usuario.Rol,
                CustomerId = usuario.CustomerId,
                PerfilCompleto = perfilCompleto
            };
        }
    }
}
