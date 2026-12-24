namespace Domain.Entities;

public class Favorite
{
    public int UserId { get; set; }
    public int MovieId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public Movie Movie { get; set; } = null!;
}
