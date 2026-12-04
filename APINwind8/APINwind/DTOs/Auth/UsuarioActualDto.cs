namespace APINwind.DTOs.Auth
{
    /// <summary>
    /// Información segura de la sesión actual del usuario (sin hashes ni datos internos).
    /// </summary>
    public class UsuarioActualDto
    {
        public int Id { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Rol { get; set; } = string.Empty;
        public string? CustomerId { get; set; }
    }

    /// <summary>
    /// Respuesta estándar para operaciones de autenticación exitosas.
    /// </summary>
    public class AuthRespuestaDto
    {
        public string Mensaje { get; set; } = string.Empty;
        public UsuarioActualDto Usuario { get; set; } = null!;
    }
}
