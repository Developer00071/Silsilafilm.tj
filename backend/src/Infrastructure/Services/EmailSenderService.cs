using System.Net;
using System.Net.Mail;
using System.Text;
using Application.DTOs.Emails;
using Infrastructure.Options;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Infrastructure.Services;

/// <summary>Sends letters from the queue one by one. A failed letter never breaks the application.</summary>
public class EmailSenderService(
    EmailQueue queue,
    IOptions<EmailOptions> options,
    ILogger<EmailSenderService> logger) : BackgroundService
{
    private static readonly TimeSpan SendTimeout = TimeSpan.FromSeconds(30);

    private readonly EmailOptions _options = options.Value;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!_options.IsConfigured)
            logger.LogWarning("Emails are not sent: set Email:Address and Email:Password in User Secrets.");

        await foreach (var message in queue.ReadAllAsync(stoppingToken))
        {
            if (!_options.IsConfigured)
                continue;

            try
            {
                await SendAsync(message, stoppingToken);
                logger.LogInformation("Email \"{Subject}\" was sent.", message.Subject);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Email \"{Subject}\" was not sent.", message.Subject);
            }
        }
    }

    private async Task SendAsync(EmailMessageDto message, CancellationToken ct)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(SendTimeout);

        using var client = new SmtpClient(_options.Host, _options.Port)
        {
            EnableSsl = true,
            Credentials = new NetworkCredential(_options.Address, _options.Password)
        };

        using var mail = new MailMessage
        {
            From = new MailAddress(_options.Address, _options.FromName, Encoding.UTF8),
            Subject = message.Subject,
            SubjectEncoding = Encoding.UTF8,
            Body = message.HtmlBody,
            BodyEncoding = Encoding.UTF8,
            IsBodyHtml = true
        };
        mail.To.Add(new MailAddress(message.To));

        await client.SendMailAsync(mail, timeout.Token);
    }
}
