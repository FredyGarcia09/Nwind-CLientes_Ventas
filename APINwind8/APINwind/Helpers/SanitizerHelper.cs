using System;
using UtilsSanitizer = APINwind.Utils.SanitizerHelper;

namespace APINwind.Helpers;

/// <summary>
/// Adaptador hacia el sanitizador central para limpiar entradas y rechazar XSS o emojis en Clientes/Ventas.
/// </summary>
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
            throw new ArgumentException("Se detectaron caracteres o etiquetas HTML no permitidas.");
        }

        if (UtilsSanitizer.ContieneEmojis(limpio))
        {
            throw new ArgumentException("No se permiten emojis ni símbolos no soportados en este campo.");
        }

        return limpio;
    }
}
