using APINwind.Utils;
using UtilsSanitizer = APINwind.Utils.SanitizerHelper;

namespace APINwind.Helpers;

// Limpia entradas de texto y lanza error si incluyen HTML o emojis
public static class SanitizerHelper
{
    public static string? LimpiarTexto(string? texto)
    {
        var limpio = UtilsSanitizer.LimpiarTextoOpcional(texto);
        if (limpio is null)
        {
            return null;
        }

        if (UtilsSanitizer.ContieneHtmlOPeligroXss(limpio))
        {
            throw new ReglaNegocioException("Se detectaron caracteres o etiquetas HTML no permitidas.");
        }

        if (UtilsSanitizer.ContieneEmojis(limpio))
        {
            throw new ReglaNegocioException("No se permiten emojis ni símbolos no soportados en este campo.");
        }

        return limpio;
    }
}
