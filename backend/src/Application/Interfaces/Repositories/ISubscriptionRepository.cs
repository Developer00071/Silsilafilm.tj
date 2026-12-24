using Domain.Entities;

namespace Application.Interfaces.Repositories;

public interface ISubscriptionRepository
{
    Task<Subscription?> GetActiveAsync(int userId, CancellationToken ct);

    /// <summary>Returns false when the user already has an active subscription.</summary>
    Task<bool> TryAddAsync(Subscription subscription, CancellationToken ct);
}
