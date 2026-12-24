using Application.Responses;
using SilsilaFilm.Application.DTOs.TicketDTOs;

namespace Application.Interfaces.Services;

public interface IHallService
{
    Task<Response<IReadOnlyList<GetHallDto>>> GetAllAsync(CancellationToken cancellationToken);
}