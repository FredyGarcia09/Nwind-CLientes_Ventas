using System;

namespace APINwind.DTOs.Users
{
    /// <summary>
    /// Resumen seguro de un empleado vinculado (sin Photo ni datos binarios).
    /// </summary>
    public class EmpleadoResumenDto
    {
        public int EmployeeId { get; set; }
        public string FirstName { get; set; } = string.Empty;
        public string LastName { get; set; } = string.Empty;
        public string? Title { get; set; }
        public string? HomePhone { get; set; }
        public string? City { get; set; }
        public string? Country { get; set; }
    }

    /// <summary>
    /// DTO seguro para listar cuentas de usuario sin exponer PasswordHash ni Photo.
    /// </summary>
    public class UsuarioListadoDto
    {
        public int Id { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Rol { get; set; } = string.Empty;
        public bool Activo { get; set; }
        public int IntentosFallidos { get; set; }
        public DateTime? BloqueadoHasta { get; set; }
        public string? CustomerId { get; set; }
        public int? EmployeeId { get; set; }
        public EmpleadoResumenDto? Empleado { get; set; }
    }
}
