using Application.DTOs.Users;

namespace Application.DTOs.Auth;

public record AuthResultDto(string Token, GetUserDto User);
