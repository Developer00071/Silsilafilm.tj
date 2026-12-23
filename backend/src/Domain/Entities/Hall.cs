using Domain.Common;

namespace SilsilaFilm.Domain.Entities;

public class Hall : BaseEntity
{
    public string Name { get; set; } = null!;

    public int Rows { get; set; }

    public int SeatsPerRow { get; set; }

    public ICollection<Showtime> Showtimes { get; set; } = new List<Showtime>();
}