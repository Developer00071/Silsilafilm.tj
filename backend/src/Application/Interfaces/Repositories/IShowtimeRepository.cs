
using Domain.Entities;
using SilsilaFilm.Domain.Entities;

namespace Application.Interfaces.Repositories;

public interface IShowtimeRepository
{
    Task<Showtime?> GetByIdAsync(int id, CancellationToken cancellationToken);

    Task<IReadOnlyList<Showtime>> GetUpcomingAsync(int? movieId, DateTime? date, CancellationToken cancellationToken);

    Task<bool> MovieExistsAsync(int movieId, CancellationToken cancellationToken);

    Task<bool> TryAddAsync(Showtime showtime, CancellationToken cancellationToken);
}
