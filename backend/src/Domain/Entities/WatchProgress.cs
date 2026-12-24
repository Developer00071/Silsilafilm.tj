namespace Domain.Entities;

public class WatchProgress
{
    public int UserId { get; set; }
    public int MovieId { get; set; }
    public int PositionSeconds { get; set; }
    public int DurationSeconds { get; set; }
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    public Movie Movie { get; set; } = null!;
}
