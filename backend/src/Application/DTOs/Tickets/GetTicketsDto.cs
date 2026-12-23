namespace SilsilaFilm.Application.DTOs.TicketDTOs;

public class GetTicketDto
{
    public int Id { get; set; }

    public string Code { get; set; } = null!;

    public string MovieTitle { get; set; } = null!;

    public string HallName { get; set; } = null!;

    public DateTime StartsAt { get; set; }

    public int Row { get; set; }

    public int Seat { get; set; }

    public decimal Price { get; set; }
}