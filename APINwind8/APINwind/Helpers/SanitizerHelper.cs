using System;
using System.Text.RegularExpressions;

namespace APINwind.Helpers;

/// <summary>
/// Utilidad para limpiar textos de entrada y rechazar etiquetas HTML o scripts (prevención XSS).
/// </summary>
public static class SanitizerHelper
{
    private static readonly Regex PatronXss = new(
        @"<\s*/?\s*[a-zA-Z][^>]*>|javascript:|on[a-z]+\s*=",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    /// <summary>
    /// Recorta espacios en blanco, convierte cadenas vacías en null y rechaza HTML/scripts.
    /// </summary>
    public static string? LimpiarTexto(string? texto)
    {
        if (texto is null)
        {
            return null;
        }

        var limpio = texto.Trim();
        if (limpio.Length == 0)
        {
            return null;
        }

        if (PatronXss.IsMatch(limpio))
        {
            throw new ArgumentException("Se detectaron caracteres o etiquetas HTML no permitidas.");
        }

        return limpio;
    }
}
