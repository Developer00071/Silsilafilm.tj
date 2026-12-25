namespace Application.DTOs.Admin;

public class AdminShowtimeDto
{
    public int Id { get; init; }
    public string MovieTitle { get; init; } = string.Empty;
    public string HallName { get; init; } = string.Empty;
    public DateTime StartsAt { get; init; }
    public decimal Price { get; init; }
    public int SoldSeats { get; init; }
    public int TotalSeats { get; init; }
}
