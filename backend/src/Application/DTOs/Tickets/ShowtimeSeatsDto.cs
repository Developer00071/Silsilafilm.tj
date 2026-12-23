namespace SilsilaFilm.Application.DTOs.TicketDTOs;

public class ShowtimeSeatsDto
{
    public int ShowtimeId { get; set; }

    public int Rows { get; set; }

    public int SeatsPerRow { get; set; }

    public decimal Price { get; set; }

    public List<SeatDto> TakenSeats { get; set; } = new();
}