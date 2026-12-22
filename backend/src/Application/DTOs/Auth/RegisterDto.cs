using System.ComponentModel.DataAnnotations;

namespace Application.DTOs.Auth;

public class RegisterDto
{
    [Required(ErrorMessage = "Введите имя")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Имя: от 2 до 100 символов")]
    public string FullName { get; init; } = string.Empty;

    [Required(ErrorMessage = "Введите email")]
    [EmailAddress(ErrorMessage = "Неверный формат email")]
    [StringLength(256, ErrorMessage = "Email слишком длинный")]
    public string Email { get; init; } = string.Empty;

    [Required(ErrorMessage = "Введите пароль")]
    [StringLength(100, MinimumLength = 8, ErrorMessage = "Пароль: от 8 до 100 символов")]
    public string Password { get; init; } = string.Empty;
}
