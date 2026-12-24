using System.Net;
using Application.DTOs.Subscriptions;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;
using Domain.Entities;

namespace Application.Services;

public class SubscriptionService(ISubscriptionRepository repository) : ISubscriptionService
{
    private static readonly SubscriptionPlanDto[] Plans =
    [
        new(Id: 1, Title: "Месяц", Months: 1, Price: 30),
        new(Id: 2, Title: "Год", Months: 12, Price: 300)
    ];

    public Response<IReadOnlyList<SubscriptionPlanDto>> GetPlans() =>
        Response<IReadOnlyList<SubscriptionPlanDto>>.Success(Plans);

    public async Task<Response<GetSubscriptionDto>> GetMyAsync(int userId, CancellationToken ct)
    {
        var subscription = await repository.GetActiveAsync(userId, ct);

        return Response<GetSubscriptionDto>.Success(
            subscription is null ? new GetSubscriptionDto() : ToDto(subscription));
    }

    /// <summary>Test payment: the subscription starts at once and no card is asked.</summary>
    public async Task<Response<GetSubscriptionDto>> CreateAsync(int userId, CreateSubscriptionDto dto, CancellationToken ct)
    {
        var plan = Plans.FirstOrDefault(p => p.Id == dto.PlanId);

        if (plan is null)
            return Response<GetSubscriptionDto>.Fail(HttpStatusCode.BadRequest, "Такого тарифа нет");

        var now = DateTime.UtcNow;
        var subscription = new Subscription
        {
            UserId = userId,
            PlanId = plan.Id,
            Price = plan.Price,
            StartsAt = now,
            EndsAt = now.AddMonths(plan.Months)
        };

        return await repository.TryAddAsync(subscription, ct)
            ? Response<GetSubscriptionDto>.Success(ToDto(subscription), "Подписка оформлена")
            : Response<GetSubscriptionDto>.Fail(HttpStatusCode.Conflict, "Подписка уже действует");
    }

    private static GetSubscriptionDto ToDto(Subscription subscription) => new()
    {
        IsActive = true,
        PlanTitle = Plans.FirstOrDefault(p => p.Id == subscription.PlanId)?.Title,
        EndsAt = subscription.EndsAt
    };
}
