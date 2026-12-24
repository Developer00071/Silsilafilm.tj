
using System.Net;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;
using SilsilaFilm.Application.DTOs.TicketDTOs;
using SilsilaFilm.Domain.Entities;

namespace Application.Services;

public class ShowtimeService(
    IShowtimeRepository showtimeRepository,
    IHallRepository hallRepository,
    ITicketRepository ticketRepository) : IShowtimeService
{
    public async Task<Response<IReadOnlyList<GetShowtimeDto>>> GetUpcomingAsync(
        int? movieId,
        DateTime? date,
        CancellationToken cancellationToken)
    {
        var showtimes = await showtimeRepository.GetUpcomingAsync(
            movieId, date, cancellationToken);

        List<GetShowtimeDto> result = new();

        foreach (var showtime in showtimes)
        {
            GetShowtimeDto dto = new()
            {
                Id = showtime.Id,
                MovieId = showtime.MovieId,
                MovieTitle = showtime.Movie.Title,
                HallName = showtime.Hall.Name,
                StartsAt = showtime.StartsAt,
                Price = showtime.Price
            };

            result.Add(dto);
        }

        return Response<IReadOnlyList<GetShowtimeDto>>.Success(
            result,
            "Showtimes retrieved successfully");
    }

    public async Task<Response<ShowtimeSeatsDto>> GetSeatsAsync(
        int showtimeId,
        CancellationToken cancellationToken)
    {
        var showtime = await showtimeRepository.GetByIdAsync(
            showtimeId, cancellationToken);

        if (showtime == null)
        {
            return Response<ShowtimeSeatsDto>.Fail(
                HttpStatusCode.NotFound,
                "Showtime not found");
        }

        var tickets = await ticketRepository.GetByShowtimeAsync(
            showtimeId, cancellationToken);

        List<SeatDto> takenSeats = new();

        foreach (var ticket in tickets)
        {
            SeatDto seat = new()
            {
                Row = ticket.Row,
                Seat = ticket.Seat
            };

            takenSeats.Add(seat);
        }

        ShowtimeSeatsDto result = new()
        {
            ShowtimeId = showtime.Id,
            Rows = showtime.Hall.Rows,
            SeatsPerRow = showtime.Hall.SeatsPerRow,
            Price = showtime.Price,
            TakenSeats = takenSeats
        };

        return Response<ShowtimeSeatsDto>.Success(
            result,
            "Seats retrieved successfully");
    }

    public async Task<Response<GetShowtimeDto>> CreateAsync(
        CreateShowtimeDto dto,
        CancellationToken cancellationToken)
    {
        // PostgreSQL accepts only UTC. A time without a zone is treated as UTC.
        var startsAt = dto.StartsAt.Kind == DateTimeKind.Unspecified
            ? DateTime.SpecifyKind(dto.StartsAt, DateTimeKind.Utc)
            : dto.StartsAt.ToUniversalTime();

        if (startsAt <= DateTime.UtcNow)
        {
            return Response<GetShowtimeDto>.Fail(
                HttpStatusCode.BadRequest,
                "Showtime must be in the future");
        }

        if (dto.Price <= 0)
        {
            return Response<GetShowtimeDto>.Fail(
                HttpStatusCode.BadRequest,
                "Price must be greater than zero");
        }

        var hall = await hallRepository.GetByIdAsync(
            dto.HallId, cancellationToken);

        if (hall == null)
        {
            return Response<GetShowtimeDto>.Fail(
                HttpStatusCode.NotFound,
                "Hall not found");
        }

        bool movieExists = await showtimeRepository.MovieExistsAsync(
            dto.MovieId, cancellationToken);

        if (!movieExists)
        {
            return Response<GetShowtimeDto>.Fail(
                HttpStatusCode.NotFound,
                "Movie not found");
        }

        Showtime showtime = new()
        {
            MovieId = dto.MovieId,
            HallId = dto.HallId,
            StartsAt = startsAt,
            Price = dto.Price
        };

        bool added = await showtimeRepository.TryAddAsync(
            showtime, cancellationToken);

        if (!added)
        {
            return Response<GetShowtimeDto>.Fail(
                HttpStatusCode.InternalServerError,
                "Could not create showtime");
        }

        var createdShowtime = await showtimeRepository.GetByIdAsync(
            showtime.Id, cancellationToken);

        if (createdShowtime == null)
        {
            return Response<GetShowtimeDto>.Fail(
                HttpStatusCode.InternalServerError,
                "Could not retrieve created showtime");
        }

        GetShowtimeDto result = new()
        {
            Id = createdShowtime.Id,
            MovieId = createdShowtime.MovieId,
            MovieTitle = createdShowtime.Movie.Title,
            HallName = createdShowtime.Hall.Name,
            StartsAt = createdShowtime.StartsAt,
            Price = createdShowtime.Price
        };

        return Response<GetShowtimeDto>.Success(
            result,
            "Showtime created successfully");
    }
}
