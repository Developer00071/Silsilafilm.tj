namespace Application.DTOs.Movies;

public record ImportResultDto(int Added, int Updated, bool IsLimitReached);
