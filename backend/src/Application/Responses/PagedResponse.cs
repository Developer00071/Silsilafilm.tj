using System.Net;

namespace Application.Responses;

public class PagedResponse<T> : Response<IReadOnlyList<T>>
{
    public int PageNumber { get; init; }
    public int PageSize { get; init; }
    public int TotalRecords { get; init; }
    public int TotalPages => PageSize > 0 ? (int)Math.Ceiling(TotalRecords / (double)PageSize) : 0;

    public static PagedResponse<T> Success(IReadOnlyList<T> data, int pageNumber, int pageSize, int totalRecords) =>
        new()
        {
            StatusCode = (int)HttpStatusCode.OK,
            Message = "OK",
            Data = data,
            PageNumber = pageNumber,
            PageSize = pageSize,
            TotalRecords = totalRecords
        };
}
