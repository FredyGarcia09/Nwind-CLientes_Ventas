namespace APINwind.DTOs.Auth
{
    public class UsuarioActualDto
    {
        public int Id { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Rol { get; set; } = string.Empty;
        public string? CustomerId { get; set; }
        public bool PerfilCompleto { get; set; } = true;
    }

    public class AuthRespuestaDto
    {
        public string Mensaje { get; set; } = string.Empty;
        public UsuarioActualDto Usuario { get; set; } = null!;
    }
}
