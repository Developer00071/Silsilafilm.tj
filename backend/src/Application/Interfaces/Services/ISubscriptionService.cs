using Application.DTOs.Subscriptions;
using Application.Responses;

namespace Application.Interfaces.Services;

public interface ISubscriptionService
{
    Response<IReadOnlyList<SubscriptionPlanDto>> GetPlans();
    Task<Response<GetSubscriptionDto>> GetMyAsync(int userId, CancellationToken ct);
    Task<Response<GetSubscriptionDto>> CreateAsync(int userId, CreateSubscriptionDto dto, CancellationToken ct);
}
