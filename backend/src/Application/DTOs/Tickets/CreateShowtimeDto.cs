namespace SilsilaFilm.Application.DTOs.TicketDTOs;

public class CreateShowtimeDto
{
    public int MovieId { get; set; }

    public int HallId { get; set; }

    public DateTime StartsAt { get; set; }

    public decimal Price { get; set; }
}