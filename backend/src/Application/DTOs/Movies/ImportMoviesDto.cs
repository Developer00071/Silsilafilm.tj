using System.ComponentModel.DataAnnotations;

namespace Application.DTOs.Movies;

public class ImportMoviesDto
{
    [Range(1, 100, ErrorMessage = "Можно импортировать от 1 до 100 фильмов")]
    public int Count { get; init; } = 40;
}
