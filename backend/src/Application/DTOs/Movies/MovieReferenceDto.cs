namespace Application.DTOs.Movies;

/// <summary>A short reference to a movie in an external source.</summary>
public record MovieReferenceDto(int ExternalId, DateOnly? PremiereDate = null);
