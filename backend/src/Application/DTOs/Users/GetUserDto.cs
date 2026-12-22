namespace Application.DTOs.Users;

public record GetUserDto(int Id, string FullName, string Email, string Role);
