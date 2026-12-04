using System;
using System.Collections.Generic;
using System.Linq;
using Microsoft.Extensions.Configuration;

namespace APINwind.Services
{
    /// <summary>
    /// Lista blanca centralizada de orígenes permitidos del frontend para CORS y redirecciones seguras.
    /// </summary>
    public sealed class FrontendOriginOptions
    {
        private static readonly string[] OrigenesLocalesPorDefecto =
        {
            "http://localhost:5500",
            "https://localhost:5500",
            "http://127.0.0.1:5500",
            "https://127.0.0.1:5500"
        };

        public string DefaultLoginUrl { get; }
        public string[] AllowedOrigins { get; }

        public FrontendOriginOptions(IConfiguration configuration)
        {
            var configurados = configuration.GetSection("Frontend:AllowedOrigins").Get<string[]>() ?? Array.Empty<string>();
            var lista = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var origen in OrigenesLocalesPorDefecto.Concat(configurados))
            {
                var normalizado = NormalizarOrigen(origen);
                if (normalizado != null)
                {
                    lista.Add(normalizado);
                }
            }

            AllowedOrigins = lista.ToArray();

            var defaultLogin = configuration["Frontend:DefaultLoginUrl"];
            DefaultLoginUrl = ValidarReturnUrl(defaultLogin) ?? "http://localhost:5500/login.html";
        }

        /// <summary>
        /// Verifica que una URL pertenezca únicamente a un origen permitido del frontend (anti-Open Redirect).
        /// </summary>
        public string? ValidarReturnUrl(string? returnUrl)
        {
            if (string.IsNullOrWhiteSpace(returnUrl))
                return null;

            if (!Uri.TryCreate(returnUrl.Trim(), UriKind.Absolute, out var uri))
                return null;

            if (!string.Equals(uri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }

            if (!string.IsNullOrEmpty(uri.UserInfo))
                return null;

            var origen = $"{uri.Scheme}://{uri.Authority}";
            return AllowedOrigins.Contains(origen, StringComparer.OrdinalIgnoreCase)
                ? uri.ToString()
                : null;
        }

        private static string? NormalizarOrigen(string? origen)
        {
            if (string.IsNullOrWhiteSpace(origen))
                return null;

            if (!Uri.TryCreate(origen.Trim(), UriKind.Absolute, out var uri))
                return null;

            if (!string.Equals(uri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase) &&
                !string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }

            return $"{uri.Scheme}://{uri.Authority}";
        }
    }
}
