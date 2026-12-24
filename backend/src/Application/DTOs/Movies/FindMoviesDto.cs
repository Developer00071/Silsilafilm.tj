using System.ComponentModel.DataAnnotations;

namespace Application.DTOs.Movies;

public class FindMoviesDto
{
    [Required(ErrorMessage = "Введите название фильма")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "Название: от 2 до 100 символов")]
    public string Title { get; init; } = string.Empty;
}
