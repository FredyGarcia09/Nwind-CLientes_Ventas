using System;

namespace APINwind.Utils
{
    // Mensajes de error generales para evitar respuestas técnicas o de BD al frontend
    public static class MensajesError
    {
        public const string DatosInvalidos = "La solicitud contiene datos inválidos o un formato incorrecto.";
        public const string ErrorInterno = "Ocurrió un error interno al procesar la solicitud.";
        public const string NoAutenticado = "Debes iniciar sesión para continuar.";
        public const string SinPermisos = "No tienes permisos para realizar esta acción.";
        public const string RegistroDuplicado = "Ya existe un registro con los mismos datos.";
        public const string RegistroConRelaciones = "No se puede completar la operación porque el registro está relacionado con otros datos.";
        public const string ConflictoConcurrencia = "El registro cambió mientras lo editabas. Recarga e intenta de nuevo.";
        public const string LongitudExcedida = "Uno de los datos supera la longitud máxima permitida.";
        public const string ErrorAlGuardar = "No se pudo guardar la información en este momento.";

        // Detecta mensajes automáticos en inglés de ASP.NET o del lector JSON
        public static bool EsMensajeTecnicoFramework(string? mensaje)
        {
            if (string.IsNullOrWhiteSpace(mensaje))
                return true;

            return mensaje.StartsWith("The ", StringComparison.Ordinal) ||
                   mensaje.StartsWith("A non-empty", StringComparison.OrdinalIgnoreCase) ||
                   mensaje.Contains("JSON", StringComparison.OrdinalIgnoreCase) ||
                   mensaje.Contains("is not valid", StringComparison.OrdinalIgnoreCase) ||
                   mensaje.Contains("could not", StringComparison.OrdinalIgnoreCase) ||
                   mensaje.Contains("field is required", StringComparison.OrdinalIgnoreCase) ||
                   mensaje.Contains("was not in a correct format", StringComparison.OrdinalIgnoreCase);
        }
    }
}
