namespace APINwind.Utils
{
    /// <summary>
    /// Expresiones regulares compartidas para mantener validación idéntica entre DTOs y Frontend.
    /// </summary>
    public static class ValidationPatterns
    {
        public const string ContrasenaSegura = @"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$";

        public const string EmailCompleto = @"^[a-zA-Z0-9._-]{3,64}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,10}$";

        public const string NombrePersona = @"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s'’-]*$";

        public const string EmpresaComercial = @"^(?=.*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s&.,'’/#()-]+$";

        public const string CargoPuesto = @"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s.,/-]*$";

        public const string Telefono10Digitos = @"^\d{10}$";

        public const string Extension = @"^\d{1,4}$";

        public const string Direccion = @"^(?=.*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ])[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9\s.,/-]+(?:\s*#\s*\d+)?$";

        public const string CodigoPostal = @"^(?=.*\d)[A-Za-z0-9\s-]{5,10}$";

        public const string UbicacionSinNumeros = @"^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ][A-Za-zÁÉÍÓÚÜÑáéíóúüñ\s.-]*$";
    }
}
