using System;
using Microsoft.AspNetCore.Http;

namespace APINwind.Utils
{
    // Excepción controlada cuyo mensaje sí es seguro mostrar al usuario
    public class ReglaNegocioException : Exception
    {
        public int StatusCode { get; }

        public ReglaNegocioException(string mensaje, int statusCode = StatusCodes.Status400BadRequest)
            : base(mensaje)
        {
            StatusCode = statusCode;
        }
    }
}
