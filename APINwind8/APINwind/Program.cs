using APINwind.Models;
using APINwind.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Google;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<ContextoBD>(options =>
    options.UseMySql(builder.Configuration.GetConnectionString("ConexionNwind"),
    ServerVersion.AutoDetect(builder.Configuration.GetConnectionString("ConexionNwind"))));

builder.Services.AddControllers();

// Unifica los errores de validación de DTOs al formato { "mensaje": "..." }
builder.Services.Configure<ApiBehaviorOptions>(options =>
{
    options.InvalidModelStateResponseFactory = context =>
    {
        var primerError = context.ModelState.Values
            .SelectMany(v => v.Errors)
            .Select(e => e.ErrorMessage)
            .FirstOrDefault(m => !string.IsNullOrWhiteSpace(m))
            ?? "Datos de solicitud inválidos.";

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

        // Devolver códigos HTTP en lugar de redirigir en llamadas a la API
        o.Events.OnRedirectToLogin = context =>
        {
            if (context.Request.Path.StartsWithSegments("/api"))
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                return Task.CompletedTask;
            }
            context.Response.Redirect(context.RedirectUri);
            return Task.CompletedTask;
        };

        o.Events.OnRedirectToAccessDenied = context =>
        {
            if (context.Request.Path.StartsWithSegments("/api"))
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                return Task.CompletedTask;
            }

            context.Response.Redirect(context.RedirectUri);
            return Task.CompletedTask;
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

        // Registrar al usuario en la BD la primera vez que inicia sesión
        googleOptions.Events = new Microsoft.AspNetCore.Authentication.OAuth.OAuthEvents
        {
            OnTicketReceived = async context =>
            {
                var dbContext = context.HttpContext.RequestServices.GetRequiredService<ContextoBD>();

                var email = context.Principal?.FindFirst(ClaimTypes.Email)?.Value;
                var nombre = context.Principal?.FindFirst(ClaimTypes.Name)?.Value;

                if (!string.IsNullOrEmpty(email))
                {
                    var existeUsuario = await dbContext.Usuarios.AnyAsync(u => u.Email == email);

                    if (!existeUsuario)
                    {
                        dbContext.Usuarios.Add(new Usuario
                        {
                            Email = email,
                            Nombre = nombre ?? "Usuario de Google"
                        });
                        await dbContext.SaveChangesAsync();
                    }
                }

                // Asegura que el usuario autenticado tenga un claim de rol para los endpoints con autorización por rol
                if (context.Principal?.Identity is ClaimsIdentity identity)
                {
                    var tieneRol = identity.HasClaim(c =>
                        c.Type == ClaimTypes.Role ||
                        c.Type == "role" ||
                        c.Type == "Rol");

                    if (!tieneRol)
                    {
                        var rolConfigurado = !string.IsNullOrWhiteSpace(email)
                            ? builder.Configuration[$"Authentication:Roles:{email}"]
                            : null;
                        var rolFinal = !string.IsNullOrWhiteSpace(rolConfigurado)
                            ? rolConfigurado
                            : (builder.Configuration["Authentication:DefaultRole"] ?? "Administrador");

                        identity.AddClaim(new Claim(ClaimTypes.Role, rolFinal));
                    }

                    if (!string.IsNullOrWhiteSpace(email))
                    {
                        var customerIdConfig = builder.Configuration[$"Authentication:CustomerIds:{email}"];
                        if (!string.IsNullOrWhiteSpace(customerIdConfig) && !identity.HasClaim(c => c.Type == "CustomerId"))
                        {
                            identity.AddClaim(new Claim("CustomerId", customerIdConfig.Trim().ToUpperInvariant()));
                        }

                        var employeeIdConfig = builder.Configuration[$"Authentication:EmployeeIds:{email}"];
                        if (!string.IsNullOrWhiteSpace(employeeIdConfig) && !identity.HasClaim(c => c.Type == "EmployeeId"))
                        {
                            identity.AddClaim(new Claim("EmployeeId", employeeIdConfig.Trim()));
                        }
                    }
                }
            }
        };
    });

// Política de autorización basada en la cookie
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("loggedIn", policy =>
    {
        policy.AddAuthenticationSchemes("cookie")
              .RequireAuthenticatedUser();
    });
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// Permitir credenciales en CORS para enviar la cookie de sesión desde el frontend
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.SetIsOriginAllowed(origin => true)
        .AllowAnyMethod()
        .AllowAnyHeader()
        .AllowCredentials();
    });
});

var app = builder.Build();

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
