using System;
using System.ComponentModel.DataAnnotations;

namespace APINwind.Models
{
    public class Usuario
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [EmailAddress]
        [MaxLength(255)]
        public string Email { get; set; } = string.Empty;

        [Required]
        [MaxLength(150)]
        public string Nombre { get; set; } = string.Empty;

        [Required]
        [MaxLength(20)]
        public string Rol { get; set; } = "Cliente";

        [MaxLength(255)]
        public string? PasswordHash { get; set; }

        public bool Activo { get; set; } = true;

        public int IntentosFallidos { get; set; } = 0;

        public DateTime? BloqueadoHasta { get; set; }

        public DateTime? UltimoIntentoFallido { get; set; }

        [MaxLength(5)]
        public string? CustomerId { get; set; }

        public int? EmployeeId { get; set; }

        public virtual Employee? Employee { get; set; }
    }
}
