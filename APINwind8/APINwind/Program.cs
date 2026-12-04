using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using APINwind.Data;
using APINwind.Models;
using APINwind.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

var builder = WebApplication.CreateBuilder(args);

var originOptions = new FrontendOriginOptions(builder.Configuration);
builder.Services.AddSingleton(originOptions);

builder.Services.AddDbContext<ContextoBD>(options =>
    options.UseMySql(builder.Configuration.GetConnectionString("ConexionNwind"),
    ServerVersion.AutoDetect(builder.Configuration.GetConnectionString("ConexionNwind"))));

builder.Services.AddHttpClient("Captcha", client =>
{
    client.Timeout = TimeSpan.FromSeconds(10);
});
builder.Services.AddScoped<ICaptchaService, CaptchaService>();
builder.Services.AddScoped<IPasswordHasher<Usuario>, PasswordHasher<Usuario>>();
builder.Services.AddScoped<UsuarioCuentaService>();

builder.Services.AddControllers()
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var primerError = context.ModelState.Values
                .SelectMany(v => v.Errors)
                .Select(e => e.ErrorMessage)
                .FirstOrDefault(m => !string.IsNullOrWhiteSpace(m));

            if (string.IsNullOrWhiteSpace(primerError) ||
                primerError.Contains("JSON", StringComparison.OrdinalIgnoreCase) ||
                primerError.Contains("dto field is required", StringComparison.OrdinalIgnoreCase))
            {
                primerError = "La solicitud contiene datos inválidos o un formato JSON incorrecto.";
            }

            return new BadRequestObjectResult(new { mensaje = primerError });
        };
    });

// Autenticación con cookie de sesión y Google OAuth
builder.Services.AddAuthentication("cookie")
    .AddCookie("cookie", o =>
    {
        o.Cookie.Name = "NWindAPI.auth";
        o.Cookie.SameSite = SameSiteMode.None;
        o.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        o.Cookie.HttpOnly = true;

        // Verificar en BD que el usuario siga activo en cada petición con sesión abierta
        o.Events.OnValidatePrincipal = async context =>
        {
            var cuentaService = context.HttpContext.RequestServices.GetRequiredService<UsuarioCuentaService>();
            var usuario = await cuentaService.ObtenerUsuarioDesdeClaimsAsync(context.Principal);

            if (usuario == null)
            {
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync("cookie");
                return;
            }

            var errorEstado = await cuentaService.ValidarEstadoActivoAsync(usuario);
            if (errorEstado != null)
            {
                context.HttpContext.Items["CuentaDesactivada"] = errorEstado;
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync("cookie");
            }
        };

        // Devolver códigos HTTP y formato { "mensaje": "..." } en llamadas a la API
        o.Events.OnRedirectToLogin = async context =>
        {
            if (EsPeticionApiOJson(context.Request))
            {
                if (context.HttpContext.Items.TryGetValue("CuentaDesactivada", out var msgObj) &&
                    msgObj is string msgDesactivada)
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    await context.Response.WriteAsJsonAsync(new { mensaje = msgDesactivada });
                    return;
                }

                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                await context.Response.WriteAsJsonAsync(new { mensaje = "Debes iniciar sesión para continuar." });
                return;
            }

            context.Response.Redirect(context.RedirectUri);
        };

        o.Events.OnRedirectToAccessDenied = async context =>
        {
            if (EsPeticionApiOJson(context.Request))
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                await context.Response.WriteAsJsonAsync(new { mensaje = "No tienes permisos para realizar esta acción." });
                return;
            }

            context.Response.Redirect(context.RedirectUri);
        };
    })
    .AddGoogle(googleOptions =>
    {
        googleOptions.SignInScheme = "cookie";
        googleOptions.ClientId = builder.Configuration["Authentication:Google:ClientId"]!;
        googleOptions.ClientSecret = builder.Configuration["Authentication:Google:ClientSecret"]!;
        googleOptions.SaveTokens = false;

        googleOptions.Scope.Clear();
        googleOptions.Scope.Add("profile");
        googleOptions.Scope.Add("email");

        googleOptions.AuthorizationEndpoint = "https://accounts.google.com/o/oauth2/v2/auth";
        googleOptions.TokenEndpoint = "https://oauth2.googleapis.com/token";
        googleOptions.CallbackPath = "/signin-google";

        googleOptions.Events = new Microsoft.AspNetCore.Authentication.OAuth.OAuthEvents
        {
            OnTicketReceived = async context =>
            {
                var email = context.Principal?.FindFirst(ClaimTypes.Email)?.Value;
                var nombre = context.Principal?.FindFirst(ClaimTypes.Name)?.Value;

                if (string.IsNullOrWhiteSpace(email))
                {
                    var msg = Uri.EscapeDataString("Google no proporcionó un correo electrónico válido.");
                    context.Response.Redirect($"{originOptions.DefaultLoginUrl}?error={msg}");
                    context.HandleResponse();
                    return;
                }

                var cuentaService = context.HttpContext.RequestServices.GetRequiredService<UsuarioCuentaService>();
                var (usuario, error) = await cuentaService.ObtenerORegistrarUsuarioGoogleAsync(email, nombre);

                if (usuario == null)
                {
                    var msg = Uri.EscapeDataString(error ?? "Tu cuenta se encuentra desactivada. Contacta al administrador.");
                    context.Response.Redirect($"{originOptions.DefaultLoginUrl}?error={msg}");
                    context.HandleResponse();
                    return;
                }

                context.Principal = UsuarioCuentaService.ConstruirPrincipal(usuario);
            },
            OnRemoteFailure = context =>
            {
                var msg = Uri.EscapeDataString("No se pudo completar el inicio de sesión con Google.");
                context.Response.Redirect($"{originOptions.DefaultLoginUrl}?error={msg}");
                context.HandleResponse();
                return Task.CompletedTask;
            }
        };
    });

// Políticas de autorización por rol
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("loggedIn", policy =>
    {
        policy.AddAuthenticationSchemes("cookie")
              .RequireAuthenticatedUser();
    });

    options.AddPolicy("SoloAdmin", policy =>
    {
        policy.AddAuthenticationSchemes("cookie")
              .RequireAuthenticatedUser()
              .RequireRole(UsuarioCuentaService.RolAdministrador);
    });

    options.AddPolicy("EmpleadoOAdmin", policy =>
    {
        policy.AddAuthenticationSchemes("cookie")
              .RequireAuthenticatedUser()
              .RequireRole(UsuarioCuentaService.RolEmpleado, UsuarioCuentaService.RolAdministrador);
    });

    options.AddPolicy("Cliente", policy =>
    {
        policy.AddAuthenticationSchemes("cookie")
              .RequireAuthenticatedUser()
              .RequireRole(UsuarioCuentaService.RolCliente);
    });
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Lista blanca de orígenes permitidos en CORS con credenciales
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.WithOrigins(originOptions.AllowedOrigins)
              .AllowAnyMethod()
              .AllowAnyHeader()
              .AllowCredentials();
    });
});

var app = builder.Build();

// Manejo global de excepciones sin exponer stack traces ni detalles internos de BD
app.UseExceptionHandler(errorApp =>
{
    errorApp.Run(async context =>
    {
        AplicarCabecerasSeguridad(context.Response);

        var exceptionFeature = context.Features.Get<IExceptionHandlerFeature>();
        var error = exceptionFeature?.Error;
        var logger = context.RequestServices.GetRequiredService<ILoggerFactory>()
            .CreateLogger("GlobalExceptionHandler");

        if (error != null)
        {
            logger.LogError(error, "Excepción no controlada en {Method} {Path}", context.Request.Method, context.Request.Path);
        }

        context.Response.ContentType = "application/json; charset=utf-8";

        if (error is BadHttpRequestException)
        {
            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            await context.Response.WriteAsJsonAsync(new { mensaje = "La solicitud contiene datos o formato JSON inválido." });
            return;
        }

        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        await context.Response.WriteAsJsonAsync(new { mensaje = "Ocurrió un error interno al procesar la solicitud." });
    });
});

// Cabeceras anti-clickjacking y de protección de tipo de contenido
app.Use(async (context, next) =>
{
    AplicarCabecerasSeguridad(context.Response);
    await next();
});

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseCors();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();

static void AplicarCabecerasSeguridad(HttpResponse response)
{
    response.Headers["X-Frame-Options"] = "DENY";
    response.Headers["Content-Security-Policy"] = "frame-ancestors 'none'";
    response.Headers["X-Content-Type-Options"] = "nosniff";
}

static bool EsPeticionApiOJson(HttpRequest request)
{
    return request.Path.StartsWithSegments("/api") ||
           request.Path.StartsWithSegments("/auth/GoogleOAuth/response") ||
           request.Path.StartsWithSegments("/auth/GoogleOAuth/usuario") ||
           request.Path.StartsWithSegments("/auth/GoogleOAuth/nombre");
}
