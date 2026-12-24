using Domain.Common;
using Domain.Entities;

namespace SilsilaFilm.Domain.Entities;

public class Showtime : BaseEntity
{
    public int MovieId { get; set; }

    public int HallId { get; set; }

    public DateTime StartsAt { get; set; }

    public decimal Price { get; set; }

    public Movie Movie { get; set; } = null!;

    public Hall Hall { get; set; } = null!;

    public ICollection<Ticket> Tickets { get; set; } = new List<Ticket>();
}