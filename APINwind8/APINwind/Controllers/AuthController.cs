using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace APINwind.Controllers;

[Route("api/[controller]")]
[ApiController]
public class AuthController : ControllerBase
{
    /// <summary>
    /// Devuelve los datos y el rol del usuario autenticado mediante la cookie de sesión.
    /// </summary>
    [HttpGet("me")]
    [Authorize]
    public IActionResult Me()
    {
        var nombre = User.FindFirstValue(ClaimTypes.Name);
        var email = User.FindFirstValue(ClaimTypes.Email);
        var rol = User.FindFirstValue(ClaimTypes.Role)
                  ?? User.FindFirstValue("role")
                  ?? User.FindFirstValue("Rol")
                  ?? "Administrador";
        var customerId = User.FindFirstValue("CustomerId")
                         ?? User.FindFirstValue("customerId");
        var employeeIdRaw = User.FindFirstValue("EmployeeId")
                            ?? User.FindFirstValue("employeeId");
        int? employeeId = int.TryParse(employeeIdRaw, out var empId) ? empId : null;

        return Ok(new
        {
            nombre,
            email,
            rol,
            customerId,
            employeeId
        });
    }

    /// <summary>
    /// Cierra la sesión actual eliminando la cookie de autenticación.
    /// </summary>
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync("cookie");
        return Ok(new { mensaje = "Sesión cerrada correctamente." });
    }
}
