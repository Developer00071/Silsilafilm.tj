using System.ComponentModel.DataAnnotations;

namespace Application.DTOs.Auth;

public class LoginDto
{
    [Required(ErrorMessage = "Введите email")]
    [StringLength(256, ErrorMessage = "Email слишком длинный")]
    public string Email { get; init; } = string.Empty;

    [Required(ErrorMessage = "Введите пароль")]
    [StringLength(100, ErrorMessage = "Пароль слишком длинный")]
    public string Password { get; init; } = string.Empty;
}
