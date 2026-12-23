namespace Application.Filters;

public class MovieFilter : PaginationFilter
{
    public string? Search { get; set; }
    public int? GenreId { get; set; }
    public bool? OnlineOnly { get; set; }
}
