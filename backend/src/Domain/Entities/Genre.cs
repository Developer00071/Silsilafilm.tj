using Domain.Common;

namespace Domain.Entities;

public class Genre : BaseEntity
{
    public string Name { get; set; } = string.Empty;
    public List<MovieGenre> MovieGenres { get; set; } = [];
}
