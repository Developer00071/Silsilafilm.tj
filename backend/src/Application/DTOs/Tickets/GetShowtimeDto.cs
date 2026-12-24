namespace SilsilaFilm.Application.DTOs.TicketDTOs;

public class GetShowtimeDto
{
    public int Id { get; set; }

    public int MovieId { get; set; }

    public string MovieTitle { get; set; } = null!;

    public string HallName { get; set; } = null!;

    public DateTime StartsAt { get; set; }

    public decimal Price { get; set; }
}