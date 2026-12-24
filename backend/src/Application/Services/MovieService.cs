using System.Net;
using Application.DTOs.Movies;
using Application.Filters;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;

namespace Application.Services;

public class MovieService(IMovieRepository repository) : IMovieService
{
    private const int NewMoviesCount = 12;

    public async Task<PagedResponse<MovieCardDto>> GetAllAsync(MovieFilter filter, CancellationToken ct)
    {
        var (movies, totalRecords) = await repository.GetAllAsync(filter, ct);
        return PagedResponse<MovieCardDto>.Success(movies, filter.PageNumber, filter.PageSize, totalRecords);
    }

    public async Task<Response<MovieDetailsDto>> GetByIdAsync(int id, CancellationToken ct)
    {
        var movie = await repository.GetByIdAsync(id, ct);
        if (movie == null)
            return Response<MovieDetailsDto>.Fail(HttpStatusCode.NotFound, "Movie not found");

        return Response<MovieDetailsDto>.Success(movie);
    }

    public async Task<Response<List<MovieCardDto>>> GetNewAsync(CancellationToken ct)
    {
        return Response<List<MovieCardDto>>.Success(await repository.GetNewAsync(NewMoviesCount, ct));
    }

    public async Task<Response<MovieDetailsDto>> UpdateVideoAsync(int id, UpdateMovieVideoDto dto, CancellationToken ct)
    {
        await repository.UpdateVideoAsync(id, dto.VideoUrl, ct);
        return await GetByIdAsync(id, ct);
    }
}
