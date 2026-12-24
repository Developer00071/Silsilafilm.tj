using System.ComponentModel.DataAnnotations;

namespace Application.DTOs.Library;

public class SaveProgressDto
{
    private const int DaySeconds = 86_400;

    [Range(0, DaySeconds, ErrorMessage = "Неверная позиция")]
    public int PositionSeconds { get; init; }

    [Range(0, DaySeconds, ErrorMessage = "Неверная длительность")]
    public int DurationSeconds { get; init; }
}
