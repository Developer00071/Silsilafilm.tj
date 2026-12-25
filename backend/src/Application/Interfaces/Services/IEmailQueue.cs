using Application.DTOs.Emails;

namespace Application.Interfaces.Services;

/// <summary>Letters are sent in the background, so the user does not wait for the mail server.</summary>
public interface IEmailQueue
{
    void Enqueue(EmailMessageDto message);
}
