using System.Net;
using Application.DTOs.Auth;
using Application.DTOs.Users;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;
using Domain.Entities;

namespace Application.Services;

public class AuthService(
    IUserRepository userRepository,
    IPasswordHasher passwordHasher,
    IJwtTokenService jwtTokenService,
    IEmailQueue emailQueue) : IAuthService
{
    public async Task<Response<AuthResultDto>> RegisterAsync(RegisterDto dto, CancellationToken cancellationToken)
    {
        // Role is not taken from the request, otherwise anyone could become an admin.
        var user = new User
        {
            FullName = dto.FullName.Trim(),
            Email = NormalizeEmail(dto.Email),
            PasswordHash = passwordHasher.Hash(dto.Password)
        };

        var isAdded = await userRepository.TryAddAsync(user, cancellationToken);

        if (!isAdded)
            return Response<AuthResultDto>.Fail(HttpStatusCode.Conflict, "Этот email уже зарегистрирован");

        emailQueue.Enqueue(WelcomeEmail.Create(user.FullName, user.Email));

        return Response<AuthResultDto>.Success(CreateResult(user));
    }

    public async Task<Response<AuthResultDto>> LoginAsync(LoginDto dto, CancellationToken cancellationToken)
    {
        var user = await userRepository.GetByEmailAsync(NormalizeEmail(dto.Email), cancellationToken);

        // One message for both cases: do not reveal which part is wrong.
        if (user is null || !passwordHasher.Verify(dto.Password, user.PasswordHash))
            return Response<AuthResultDto>.Fail(HttpStatusCode.Unauthorized, "Неверный email или пароль");

        return Response<AuthResultDto>.Success(CreateResult(user));
    }

    public async Task<Response<GetUserDto>> GetCurrentUserAsync(int userId, CancellationToken cancellationToken)
    {
        var user = await userRepository.GetByIdAsync(userId, cancellationToken);

        return user is null
            ? Response<GetUserDto>.Fail(HttpStatusCode.NotFound, "Пользователь не найден")
            : Response<GetUserDto>.Success(MapToDto(user));
    }

    private AuthResultDto CreateResult(User user) => new(jwtTokenService.CreateToken(user), MapToDto(user));

    private static GetUserDto MapToDto(User user) => new(user.Id, user.FullName, user.Email, user.Role.ToString());

    private static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();
}
