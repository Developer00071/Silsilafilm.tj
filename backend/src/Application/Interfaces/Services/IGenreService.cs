using Application.DTOs.Genres;
using Application.Responses;

namespace Application.Interfaces.Services;

public interface IGenreService
{
    Task<Response<List<GetGenreDto>>> GetAllAsync(CancellationToken ct);
}
