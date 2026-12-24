using Domain.Entities;
using SilsilaFilm.Domain.Entities;

namespace Application.Interfaces.Repositories;

public interface IHallRepository
{
    Task<IReadOnlyList<Hall>> GetAllAsync(CancellationToken cancellationToken);

    Task<Hall?> GetByIdAsync(int id, CancellationToken cancellationToken);
}