
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;
using SilsilaFilm.Application.DTOs.TicketDTOs;

namespace Application.Services;

public class HallService(IHallRepository hallRepository) : IHallService
{
    public async Task<Response<IReadOnlyList<GetHallDto>>> GetAllAsync(
        CancellationToken cancellationToken)
    {
        var halls = await hallRepository.GetAllAsync(cancellationToken);

        List<GetHallDto> result = new();

        foreach (var hall in halls)
        {
            GetHallDto dto = new()
            {
                Id = hall.Id,
                Name = hall.Name,
                Rows = hall.Rows,
                SeatsPerRow = hall.SeatsPerRow
            };

            result.Add(dto);
        }

        return Response<IReadOnlyList<GetHallDto>>.Success(
            result,
            "Halls retrieved successfully");
    }
}
