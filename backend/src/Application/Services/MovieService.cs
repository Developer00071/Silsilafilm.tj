using System.Net;
using Application.DTOs.Movies;
using Application.Filters;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;

namespace Application.Services;

public class MovieService(IMovieRepository repository) : IMovieService
{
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
}
