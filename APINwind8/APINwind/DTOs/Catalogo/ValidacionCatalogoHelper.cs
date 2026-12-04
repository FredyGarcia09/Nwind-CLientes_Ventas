using APINwind.Utils;

namespace APINwind.DTOs.Catalogo
{
    public static class ValidacionCatalogoHelper
    {
        // Limpia espacios y bloquea etiquetas HTML o emojis antes de guardar en Northwind
        public static bool TryLimpiarTexto(
            string? entrada,
            string nombreCampo,
            bool obligatorio,
            int longitudMinima,
            int longitudMaxima,
            out string? textoLimpio,
            out string? mensajeError)
        {
            textoLimpio = null;
            mensajeError = null;

            if (entrada != null)
            {
                foreach (char c in entrada)
                {
                    if (char.IsControl(c))
                    {
                        mensajeError = $"El campo {nombreCampo} contiene caracteres de control no válidos.";
                        return false;
                    }
                }
            }

            string limpio = SanitizerHelper.LimpiarTexto(entrada);

            if (string.IsNullOrEmpty(limpio))
            {
                if (obligatorio)
                {
                    mensajeError = $"El campo {nombreCampo} es obligatorio.";
                    return false;
                }

                return true;
            }

            if (limpio.Length < longitudMinima || limpio.Length > longitudMaxima)
            {
                mensajeError = longitudMinima > 0
                    ? $"El campo {nombreCampo} debe tener entre {longitudMinima} y {longitudMaxima} caracteres."
                    : $"El campo {nombreCampo} no puede superar los {longitudMaxima} caracteres.";
                return false;
            }

            if (SanitizerHelper.ContieneHtmlOPeligroXss(limpio))
            {
                mensajeError = $"El campo {nombreCampo} contiene caracteres o etiquetas no permitidas.";
                return false;
            }

            if (SanitizerHelper.ContieneEmojis(limpio))
            {
                mensajeError = $"El campo {nombreCampo} contiene símbolos no soportados.";
                return false;
            }

            textoLimpio = limpio;
            return true;
        }

        // Limpia el texto de búsqueda para evitar caracteres raros en el filtro
        public static string? LimpiarFiltro(string? filtro)
        {
            string limpio = SanitizerHelper.LimpiarTexto(filtro)
                .Replace("<", string.Empty)
                .Replace(">", string.Empty);

            if (string.IsNullOrWhiteSpace(limpio) || SanitizerHelper.ContieneEmojis(limpio))
            {
                return null;
            }

            return limpio.Length > 60 ? limpio[..60] : limpio;
        }
    }
}
