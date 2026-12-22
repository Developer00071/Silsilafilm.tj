using System.Net;

namespace Application.Responses;

public class Response<T>
{
    public int StatusCode { get; init; }
    public string Message { get; init; } = string.Empty;
    public T? Data { get; init; }

    public static Response<T> Success(T data, string message = "OK") =>
        new() { StatusCode = (int)HttpStatusCode.OK, Message = message, Data = data };

    public static Response<T> Fail(HttpStatusCode statusCode, string message) =>
        new() { StatusCode = (int)statusCode, Message = message };
}
