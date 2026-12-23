using Application.Responses;
using SilsilaFilm.Application.DTOs.TicketDTOs;

namespace Application.Interfaces.Services;

public interface IShowtimeService
{
    Task<Response<IReadOnlyList<GetShowtimeDto>>> GetUpcomingAsync(int? movieId, DateTime? date, CancellationToken cancellationToken);

    Task<Response<ShowtimeSeatsDto>> GetSeatsAsync(int showtimeId, CancellationToken cancellationToken);

    Task<Response<GetShowtimeDto>> CreateAsync(CreateShowtimeDto dto, CancellationToken cancellationToken);
}