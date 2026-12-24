using Domain.Common;

namespace Domain.Entities;

public class Subscription : BaseEntity
{
    public int UserId { get; set; }
    public int PlanId { get; set; }
    public decimal Price { get; set; }
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
}
