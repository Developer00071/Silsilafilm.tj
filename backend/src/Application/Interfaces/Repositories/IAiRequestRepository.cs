
using Domain.Entities;

namespace Application.Interfaces.Repositories;

public interface IAiRequestRepository
{
    Task<int> GetTodayRequestCountAsync(int userId,CancellationToken cancellationToken);
    Task AddAsync(AiRequest request,CancellationToken cancellationToken);
}
