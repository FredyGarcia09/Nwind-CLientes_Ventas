using System.ComponentModel.DataAnnotations;

namespace APINwind.DTOs.Users
{
    // Un administrador comparte exactamente los mismos datos de empleado
    public class CrearAdministradorDto : CrearEmpleadoDto
    {
    }

    public class CambiarEstadoUsuarioDto
    {
        [Required(ErrorMessage = "Debes indicar el estado Activo.")]
        public bool? Activo { get; set; }
    }
}
