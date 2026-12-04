using System.Text.RegularExpressions;

namespace APINwind.DTOs.Catalogo
{
    public static class ValidacionCatalogoHelper
    {
        private static readonly Regex PatronEventoHtml = new(@"\bon\w+\s*=|javascript\s*:", RegexOptions.IgnoreCase | RegexOptions.Compiled);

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

            if (string.IsNullOrWhiteSpace(entrada))
            {
                if (obligatorio)
                {
                    mensajeError = $"El campo {nombreCampo} es obligatorio.";
                    return false;
                }

                return true;
            }

            string limpio = entrada.Trim();

            if (limpio.Length < longitudMinima || limpio.Length > longitudMaxima)
            {
                mensajeError = longitudMinima > 0
                    ? $"El campo {nombreCampo} debe tener entre {longitudMinima} y {longitudMaxima} caracteres."
                    : $"El campo {nombreCampo} no puede superar los {longitudMaxima} caracteres.";
                return false;
            }

            if (limpio.IndexOfAny(['<', '>']) >= 0 || PatronEventoHtml.IsMatch(limpio))
            {
                mensajeError = $"El campo {nombreCampo} contiene caracteres o etiquetas no permitidas.";
                return false;
            }

            foreach (char c in limpio)
            {
                if (char.IsControl(c))
                {
                    mensajeError = $"El campo {nombreCampo} contiene caracteres de control no válidos.";
                    return false;
                }

                // Las tablas de Northwind usan utf8mb3 y rechazan caracteres de 4 bytes como emojis
                if (char.IsSurrogate(c))
                {
                    mensajeError = $"El campo {nombreCampo} contiene símbolos no soportados.";
                    return false;
                }
            }

            textoLimpio = limpio;
            return true;
        }

        // Limpia el texto de búsqueda para evitar caracteres raros en el filtro
        public static string? LimpiarFiltro(string? filtro)
        {
            if (string.IsNullOrWhiteSpace(filtro))
            {
                return null;
            }

            string limpio = new string(filtro
                .Trim()
                .Where(c => !char.IsControl(c) && !char.IsSurrogate(c) && c != '<' && c != '>')
                .ToArray());

            if (string.IsNullOrWhiteSpace(limpio))
            {
                return null;
            }

            return limpio.Length > 60 ? limpio[..60] : limpio;
        }
    }
}
