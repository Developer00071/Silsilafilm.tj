using Application.DTOs.Genres;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;

namespace Application.Services;

public class GenreService(IGenreRepository repository) : IGenreService
{
    public async Task<Response<List<GetGenreDto>>> GetAllAsync(CancellationToken ct)
    {
        var genres = await repository.GetAllAsync(ct);
        return Response<List<GetGenreDto>>.Success(genres);
    }
}
