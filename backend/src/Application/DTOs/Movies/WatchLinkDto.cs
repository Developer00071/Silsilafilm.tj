namespace Application.DTOs.Movies;

/// <summary>Links work only for a few hours, so they are useless when shared.</summary>
public record WatchLinkDto(string VideoUrl, string DownloadUrl);
