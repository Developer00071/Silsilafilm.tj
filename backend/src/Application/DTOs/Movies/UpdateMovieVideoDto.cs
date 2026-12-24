using System.ComponentModel.DataAnnotations;

namespace Application.DTOs.Movies;

public class UpdateMovieVideoDto
{
    [Required(ErrorMessage = "Укажите путь к видео")]
    [RegularExpression(@"^/videos/[A-Za-z0-9._-]+\.mp4$", ErrorMessage = "Путь должен быть вида /videos/film.mp4")]
    public string VideoUrl { get; init; } = string.Empty;
}
