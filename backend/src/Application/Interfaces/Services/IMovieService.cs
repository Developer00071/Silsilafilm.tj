using Application.DTOs.Movies;
using Application.Filters;
using Application.Responses;

namespace Application.Interfaces.Services;

public interface IMovieService
{
    Task<PagedResponse<MovieCardDto>> GetAllAsync(MovieFilter filter, CancellationToken ct);
    Task<Response<MovieDetailsDto>> GetByIdAsync(int id, CancellationToken ct);
    Task<Response<List<MovieCardDto>>> GetNewAsync(CancellationToken ct);
    Task<Response<MovieDetailsDto>> UpdateVideoAsync(int id, UpdateMovieVideoDto dto, CancellationToken ct);
}
