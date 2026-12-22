namespace Application.Filters;

public class PaginationFilter
{
    private const int DefaultPageSize = 20;
    private const int MaxPageSize = 50;

    private int _pageNumber = 1;
    private int _pageSize = DefaultPageSize;

    public int PageNumber
    {
        get => _pageNumber;
        set => _pageNumber = Math.Max(value, 1);
    }

    // The upper limit protects the database from requests like pageSize=1000000.
    public int PageSize
    {
        get => _pageSize;
        set => _pageSize = Math.Clamp(value, 1, MaxPageSize);
    }
}
