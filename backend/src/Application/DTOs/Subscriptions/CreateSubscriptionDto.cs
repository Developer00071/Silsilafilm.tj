using System.ComponentModel.DataAnnotations;

namespace Application.DTOs.Subscriptions;

public class CreateSubscriptionDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Выберите тариф")]
    public int PlanId { get; init; }
}
