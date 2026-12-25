namespace Application.DTOs.Emails;

public record EmailMessageDto(string To, string Subject, string HtmlBody);
