namespace Application.DTOs.Admin;

public class AdminStatsDto
{
    public int Users { get; init; }
    public int Movies { get; init; }
    public int OnlineMovies { get; init; }
    public int ActiveSubscriptions { get; init; }
    public int UpcomingShowtimes { get; init; }
    public int TicketsSold { get; init; }
    public decimal TicketRevenue { get; init; }
    public decimal SubscriptionRevenue { get; init; }
}
