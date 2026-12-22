using Domain.Entities;

namespace Application.Interfaces.Repositories;

public interface IUserRepository
{
    Task<User?> GetByIdAsync(int id, CancellationToken cancellationToken);
    Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken);

    /// <summary>Returns false when the email is already taken.</summary>
    Task<bool> TryAddAsync(User user, CancellationToken cancellationToken);
}
