using Application.Responses;
using SilsilaFilm.Application.DTOs.TicketDTOs;

namespace Application.Interfaces.Services;

public interface ITicketService
{
    Task<Response<IReadOnlyList<GetTicketDto>>> GetMyTicketsAsync(int userId, CancellationToken cancellationToken);

    Task<Response<IReadOnlyList<GetTicketDto>>> BuyAsync(int userId, BuyTicketsDto dto, CancellationToken cancellationToken);
}