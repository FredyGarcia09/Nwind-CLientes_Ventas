using System;
using System.Threading.Tasks;
using APINwind.Utils;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using MySqlConnector;

namespace APINwind.Middleware
{
    // Centraliza cabeceras de seguridad y traduce excepciones a respuestas JSON seguras
    public class ExceptionMiddleware
    {
        private readonly RequestDelegate _next;
        private readonly ILogger<ExceptionMiddleware> _logger;

        public ExceptionMiddleware(RequestDelegate next, ILogger<ExceptionMiddleware> logger)
        {
            _next = next;
            _logger = logger;
        }

        public async Task InvokeAsync(HttpContext context)
        {
            AplicarCabecerasSeguridad(context.Response);

            try
            {
                await _next(context);
            }
            catch (Exception ex)
            {
                await ManejarExcepcionAsync(context, ex);
            }
        }

        private async Task ManejarExcepcionAsync(HttpContext context, Exception ex)
        {
            var (statusCode, mensaje) = ex switch
            {
                ReglaNegocioException reglaEx => (reglaEx.StatusCode, reglaEx.Message),
                BadHttpRequestException => (StatusCodes.Status400BadRequest, MensajesError.DatosInvalidos),
                DbUpdateConcurrencyException => (StatusCodes.Status409Conflict, MensajesError.ConflictoConcurrencia),
                DbUpdateException dbEx => TraducirErrorBaseDatos(dbEx),
                _ => (StatusCodes.Status500InternalServerError, MensajesError.ErrorInterno)
            };

            if (ex is ReglaNegocioException or BadHttpRequestException)
            {
                _logger.LogWarning("Solicitud rechazada en {Method} {Path}: {Message}", context.Request.Method, context.Request.Path, ex.Message);
            }
            else
            {
                _logger.LogError(ex, "Error interno en {Method} {Path}", context.Request.Method, context.Request.Path);
            }

            if (context.Response.HasStarted)
            {
                return;
            }

            AplicarCabecerasSeguridad(context.Response);
            context.Response.StatusCode = statusCode;
            context.Response.ContentType = "application/json; charset=utf-8";
            await context.Response.WriteAsJsonAsync(new { mensaje });
        }

        // Convierte códigos de MySQL en mensajes amigables sin mencionar tablas ni columnas
        private static (int StatusCode, string Mensaje) TraducirErrorBaseDatos(DbUpdateException ex)
        {
            if (ex.InnerException is MySqlException mysqlEx)
            {
                return mysqlEx.Number switch
                {
                    1062 => (StatusCodes.Status409Conflict, MensajesError.RegistroDuplicado),
                    1451 or 1452 => (StatusCodes.Status409Conflict, MensajesError.RegistroConRelaciones),
                    1406 => (StatusCodes.Status400BadRequest, MensajesError.LongitudExcedida),
                    _ => (StatusCodes.Status500InternalServerError, MensajesError.ErrorAlGuardar)
                };
            }

            return (StatusCodes.Status500InternalServerError, MensajesError.ErrorAlGuardar);
        }

        private static void AplicarCabecerasSeguridad(HttpResponse response)
        {
            response.Headers["X-Frame-Options"] = "DENY";
            response.Headers["Content-Security-Policy"] = "frame-ancestors 'none'";
            response.Headers["X-Content-Type-Options"] = "nosniff";
        }
    }
}
