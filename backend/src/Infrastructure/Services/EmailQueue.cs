using System.Threading.Channels;
using Application.DTOs.Emails;
using Application.Interfaces.Services;

namespace Infrastructure.Services;

public class EmailQueue : IEmailQueue
{
    // The limit protects the memory when the mail server does not answer for a long time.
    private const int Capacity = 1000;

    private readonly Channel<EmailMessageDto> _channel = Channel.CreateBounded<EmailMessageDto>(
        new BoundedChannelOptions(Capacity) { FullMode = BoundedChannelFullMode.DropOldest });

    public void Enqueue(EmailMessageDto message) => _channel.Writer.TryWrite(message);

    public IAsyncEnumerable<EmailMessageDto> ReadAllAsync(CancellationToken ct) => _channel.Reader.ReadAllAsync(ct);
}
