namespace SilsilaFilm.Application.DTOs.TicketDTOs;

public class BuyTicketsDto
{
    public int ShowtimeId { get; set; }

    public List<SeatDto> Seats { get; set; } = new();
}