namespace Application.DTOs.Admin;

public class AdminUserDto
{
    public int Id { get; init; }
    public string FullName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public bool IsAdmin { get; init; }
    public bool HasSubscription { get; init; }
    public int TicketsCount { get; init; }
    public DateTime CreatedAt { get; init; }
}
