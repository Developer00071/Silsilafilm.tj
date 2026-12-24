namespace Application.DTOs.Subscriptions;

public class GetSubscriptionDto
{
    public bool IsActive { get; init; }
    public string? PlanTitle { get; init; }
    public DateTime? EndsAt { get; init; }
}
