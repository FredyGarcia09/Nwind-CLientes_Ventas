using System;
using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;

namespace APINwind.Utils
{
    /// <summary>
    /// Utilidades compartidas para limpiar cadenas de entrada y detectar payloads HTML/XSS o emojis.
    /// </summary>
    public static class SanitizerHelper
    {
        private static readonly TimeSpan RegexTimeout = TimeSpan.FromMilliseconds(200);

        private static readonly Regex EsquemaPeligrosoRegex = new(
            @"\b(javascript|vbscript)\s*:|data\s*:\s*text/html",
            RegexOptions.IgnoreCase | RegexOptions.Compiled,
            RegexTimeout);

        private static readonly Regex EventoHtmlRegex = new(
            @"\bon[a-z]+\s*=",
            RegexOptions.IgnoreCase | RegexOptions.Compiled,
            RegexTimeout);

        /// <summary>
        /// Normaliza espacios en extremos y elimina caracteres de control no imprimibles.
        /// </summary>
        public static string LimpiarTexto(string? texto)
        {
            if (string.IsNullOrWhiteSpace(texto))
                return string.Empty;

            var sinControl = new string(texto.Where(c => !char.IsControl(c)).ToArray());
            return sinControl.Trim();
        }

        /// <summary>
        /// Limpia una cadena opcional devolviendo null si queda vacía.
        /// </summary>
        public static string? LimpiarTextoOpcional(string? texto)
        {
            var limpio = LimpiarTexto(texto);
            return string.IsNullOrEmpty(limpio) ? null : limpio;
        }

        /// <summary>
        /// Determina si una entrada contiene etiquetas HTML o patrones típicos de XSS.
        /// </summary>
        public static bool ContieneHtmlOPeligroXss(string? texto)
        {
            if (string.IsNullOrEmpty(texto))
                return false;

            if (texto.IndexOf('<') >= 0 || texto.IndexOf('>') >= 0)
                return true;

            return EsquemaPeligrosoRegex.IsMatch(texto) || EventoHtmlRegex.IsMatch(texto);
        }

        /// <summary>
        /// Detecta emojis mediante pares sustitutos Unicode y símbolos pictográficos (OtherSymbol).
        /// </summary>
        public static bool ContieneEmojis(string? texto)
        {
            if (string.IsNullOrEmpty(texto))
                return false;

            foreach (var ch in texto)
            {
                if (char.IsSurrogate(ch))
                    return true;

                if (char.GetUnicodeCategory(ch) == UnicodeCategory.OtherSymbol)
                    return true;
            }

            return false;
        }
    }

    /// <summary>
    /// Atributo de validación para rechazar cadenas con HTML, patrones XSS o emojis en DTOs.
    /// </summary>
    [AttributeUsage(AttributeTargets.Property | AttributeTargets.Field, AllowMultiple = false)]
    public sealed class SinHtmlXssAttribute : ValidationAttribute
    {
        public SinHtmlXssAttribute()
            : base("No se permiten emojis ni símbolos especiales en este campo.")
        {
        }

        protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
        {
            if (value is string texto)
            {
                if (SanitizerHelper.ContieneEmojis(texto) || SanitizerHelper.ContieneHtmlOPeligroXss(texto))
                {
                    return new ValidationResult(FormatErrorMessage(validationContext.DisplayName));
                }
            }

            return ValidationResult.Success;
        }
    }

    /// <summary>
    /// Atributo de validación para rechazar emojis en campos como contraseñas sin bloquear símbolos válidos.
    /// </summary>
    [AttributeUsage(AttributeTargets.Property | AttributeTargets.Field, AllowMultiple = false)]
    public sealed class SinEmojisAttribute : ValidationAttribute
    {
        public SinEmojisAttribute()
            : base("No se permiten emojis ni símbolos especiales en este campo.")
        {
        }

        protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
        {
            if (value is string texto && SanitizerHelper.ContieneEmojis(texto))
            {
                return new ValidationResult(FormatErrorMessage(validationContext.DisplayName));
            }

            return ValidationResult.Success;
        }
    }
}
