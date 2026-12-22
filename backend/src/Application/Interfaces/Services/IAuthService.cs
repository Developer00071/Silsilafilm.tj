using Application.DTOs.Auth;
using Application.DTOs.Users;
using Application.Responses;

namespace Application.Interfaces.Services;

public interface IAuthService
{
    Task<Response<AuthResultDto>> RegisterAsync(RegisterDto dto, CancellationToken cancellationToken);
    Task<Response<AuthResultDto>> LoginAsync(LoginDto dto, CancellationToken cancellationToken);
    Task<Response<GetUserDto>> GetCurrentUserAsync(int userId, CancellationToken cancellationToken);
}
