using System.ComponentModel.DataAnnotations;

namespace Application.DTOs.Admin;

public class UpdateMovieDto
{
    [Required(ErrorMessage = "Введите название фильма")]
    [StringLength(500, ErrorMessage = "Название: не больше 500 символов")]
    public string Title { get; init; } = string.Empty;

    [StringLength(5000, ErrorMessage = "Описание: не больше 5000 символов")]
    public string? Description { get; init; }

    [StringLength(2048, ErrorMessage = "Ссылка слишком длинная")]
    public string? TrailerUrl { get; init; }

    /// <summary>Empty means that the movie cannot be watched online.</summary>
    [RegularExpression(@"^/videos/[A-Za-z0-9._-]+\.mp4$", ErrorMessage = "Путь к видео должен быть вида /videos/film.mp4")]
    public string? VideoUrl { get; init; }
}
