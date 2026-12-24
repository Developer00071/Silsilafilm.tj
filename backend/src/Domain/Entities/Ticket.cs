using Domain.Common;

namespace SilsilaFilm.Domain.Entities;

public class Ticket : BaseEntity
{
    public int ShowtimeId { get; set; }

    public int UserId { get; set; }

    public int Row { get; set; }

    public int Seat { get; set; }

    public decimal Price { get; set; }

    public string Code { get; set; } = null!;

    public Showtime Showtime { get; set; } = null!;
}