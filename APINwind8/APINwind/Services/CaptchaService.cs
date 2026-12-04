using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace APINwind.Services
{
    /// <summary>
    /// Contrato para validar tokens de Captcha en el servidor.
    /// </summary>
    public interface ICaptchaService
    {
        /// <summary>
        /// Verifica con el proveedor configurado si el token de Captcha es válido.
        /// </summary>
        Task<bool> ValidarTokenAsync(string? token, string? remoteIp, CancellationToken cancellationToken = default);
    }

    /// <summary>
    /// Servicio de validación de Captcha en servidor compatible con Google reCAPTCHA v2 y Turnstile.
    /// </summary>
    public class CaptchaService : ICaptchaService
    {
        private const string ReCaptchaVerifyUrl = "https://www.google.com/recaptcha/api/siteverify";
        private const string TurnstileVerifyUrl = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

        private readonly IHttpClientFactory _httpClientFactory;
        private readonly IConfiguration _configuration;
        private readonly ILogger<CaptchaService> _logger;

        public CaptchaService(
            IHttpClientFactory httpClientFactory,
            IConfiguration configuration,
            ILogger<CaptchaService> logger)
        {
            _httpClientFactory = httpClientFactory;
            _configuration = configuration;
            _logger = logger;
        }

        public async Task<bool> ValidarTokenAsync(string? token, string? remoteIp, CancellationToken cancellationToken = default)
        {
            if (string.IsNullOrWhiteSpace(token))
                return false;

            var secretKey = _configuration["Captcha:SecretKey"];
            if (string.IsNullOrWhiteSpace(secretKey))
            {
                _logger.LogWarning("No se configuró Captcha:SecretKey en la aplicación.");
                return false;
            }

            var verifyUrl = ObtenerUrlVerificacion();

            try
            {
                var campos = new List<KeyValuePair<string, string>>
                {
                    new("secret", secretKey),
                    new("response", token.Trim())
                };

                if (!string.IsNullOrWhiteSpace(remoteIp))
                {
                    campos.Add(new("remoteip", remoteIp));
                }

                var cliente = _httpClientFactory.CreateClient("Captcha");
                using var contenido = new FormUrlEncodedContent(campos);
                using var respuesta = await cliente.PostAsync(verifyUrl, contenido, cancellationToken);

                if (!respuesta.IsSuccessStatusCode)
                {
                    _logger.LogWarning("El proveedor de Captcha respondió con estado HTTP {StatusCode}.", (int)respuesta.StatusCode);
                    return false;
                }

                var json = await respuesta.Content.ReadAsStringAsync(cancellationToken);
                var resultado = JsonSerializer.Deserialize<CaptchaVerifyResponse>(json);

                return resultado?.Success == true;
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
            {
                _logger.LogWarning(ex, "Error al validar el token de Captcha contra el proveedor.");
                return false;
            }
        }

        private string ObtenerUrlVerificacion()
        {
            var customUrl = _configuration["Captcha:VerifyUrl"];
            if (!string.IsNullOrWhiteSpace(customUrl))
                return customUrl;

            var provider = _configuration["Captcha:Provider"];
            if (string.Equals(provider, "Turnstile", StringComparison.OrdinalIgnoreCase))
                return TurnstileVerifyUrl;

            return ReCaptchaVerifyUrl;
        }

        private sealed class CaptchaVerifyResponse
        {
            [JsonPropertyName("success")]
            public bool Success { get; set; }
        }
    }
}
