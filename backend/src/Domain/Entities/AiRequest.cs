using Domain.Enums;

namespace Domain.Entities;

public class AiRequest
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User User { get; set; }=null!;
    public AiRequestType Type { get; set; }
    public string? Prompt { get; set; }
    public bool IsSuccess { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}