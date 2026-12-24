namespace SilsilaFilm.Application.DTOs.TicketDTOs;

public class GetHallDto
{
    public int Id { get; set; }

    public string Name { get; set; } = null!;

    public int Rows { get; set; }

    public int SeatsPerRow { get; set; }
}