using System.Data;
using Application.Interfaces.Repositories;
using Domain.Entities;
using Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public class SubscriptionRepository(DataContext context) : ISubscriptionRepository
{
    public Task<Subscription?> GetActiveAsync(int userId, CancellationToken ct)
    {
        var now = DateTime.UtcNow;

        return context.Subscriptions.AsNoTracking()
            .Where(s => s.UserId == userId && s.StartsAt <= now && s.EndsAt > now)
            .OrderByDescending(s => s.EndsAt)
            .FirstOrDefaultAsync(ct);
    }

    public async Task<bool> TryAddAsync(Subscription subscription, CancellationToken ct)
    {
        await using var transaction = await context.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

        // Locks the user row, so a double click cannot buy two subscriptions.
        await context.Database.ExecuteSqlAsync(
            $"""SELECT 1 FROM "Users" WHERE "Id" = {subscription.UserId} FOR UPDATE""", ct);

        if (await context.Subscriptions.AnyAsync(
                s => s.UserId == subscription.UserId && s.EndsAt > subscription.StartsAt, ct))
            return false;

        context.Subscriptions.Add(subscription);
        await context.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return true;
    }
}
