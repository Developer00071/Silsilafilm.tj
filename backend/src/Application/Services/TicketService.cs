
using System.Net;
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Responses;
using SilsilaFilm.Application.DTOs.TicketDTOs;
using SilsilaFilm.Domain.Entities;

namespace Application.Services;

public class TicketService(
    ITicketRepository ticketRepository,
    IShowtimeRepository showtimeRepository) : ITicketService
{
    public async Task<Response<IReadOnlyList<GetTicketDto>>> GetMyTicketsAsync(
        int userId,
        CancellationToken cancellationToken)
    {
        var tickets = await ticketRepository.GetByUserIdAsync(
            userId, cancellationToken);

        List<GetTicketDto> result = new();

        foreach (var ticket in tickets)
        {
            GetTicketDto dto = new()
            {
                Id = ticket.Id,
                Code = ticket.Code,
                MovieTitle = ticket.Showtime.Movie.Title,
                HallName = ticket.Showtime.Hall.Name,
                StartsAt = ticket.Showtime.StartsAt,
                Row = ticket.Row,
                Seat = ticket.Seat,
                Price = ticket.Price
            };

            result.Add(dto);
        }

        return Response<IReadOnlyList<GetTicketDto>>.Success(
            result,
            "Your tickets retrieved successfully");
    }

    public async Task<Response<IReadOnlyList<GetTicketDto>>> BuyAsync(
        int userId,
        BuyTicketsDto dto,
        CancellationToken cancellationToken)
    {
        if (dto.Seats == null || dto.Seats.Count == 0)
        {
            return Response<IReadOnlyList<GetTicketDto>>.Fail(
                HttpStatusCode.BadRequest,
                "At least one seat must be selected");
        }

        if (dto.Seats.Count > 6)
        {
            return Response<IReadOnlyList<GetTicketDto>>.Fail(
                HttpStatusCode.BadRequest,
                "You can buy maximum 6 seats at once");
        }

        var showtime = await showtimeRepository.GetByIdAsync(
            dto.ShowtimeId, cancellationToken);

        if (showtime == null)
        {
            return Response<IReadOnlyList<GetTicketDto>>.Fail(
                HttpStatusCode.NotFound,
                "Showtime not found");
        }

        if (showtime.StartsAt <= DateTime.UtcNow)
        {
            return Response<IReadOnlyList<GetTicketDto>>.Fail(
                HttpStatusCode.BadRequest,
                "This showtime has already started");
        }

        List<SeatDto> selectedSeats = new();

        foreach (var seat in dto.Seats)
        {
            if (seat.Row < 1 ||
                seat.Row > showtime.Hall.Rows ||
                seat.Seat < 1 ||
                seat.Seat > showtime.Hall.SeatsPerRow)
            {
                return Response<IReadOnlyList<GetTicketDto>>.Fail(
                    HttpStatusCode.BadRequest,
                    "Invalid row or seat number");
            }

            bool duplicate = false;

            foreach (var selectedSeat in selectedSeats)
            {
                if (selectedSeat.Row == seat.Row &&
                    selectedSeat.Seat == seat.Seat)
                {
                    duplicate = true;
                    break;
                }
            }

            if (duplicate)
            {
                return Response<IReadOnlyList<GetTicketDto>>.Fail(
                    HttpStatusCode.BadRequest,
                    "Duplicate seats are not allowed");
            }

            selectedSeats.Add(seat);
        }

        var existingTickets = await ticketRepository.GetByShowtimeAsync(
            dto.ShowtimeId, cancellationToken);

        foreach (var selectedSeat in selectedSeats)
        {
            foreach (var existingTicket in existingTickets)
            {
                if (existingTicket.Row == selectedSeat.Row &&
                    existingTicket.Seat == selectedSeat.Seat)
                {
                    return Response<IReadOnlyList<GetTicketDto>>.Fail(
                        HttpStatusCode.Conflict,
                        $"Seat {selectedSeat.Row}-{selectedSeat.Seat} is already taken");
                }
            }
        }

        List<Ticket> newTickets = new();

        foreach (var seat in selectedSeats)
        {
            Ticket ticket = new()
            {
                ShowtimeId = showtime.Id,
                UserId = userId,
                Row = seat.Row,
                Seat = seat.Seat,
                Price = showtime.Price,
                Code = Guid.NewGuid().ToString("N")
            };

            newTickets.Add(ticket);
        }

        bool added = await ticketRepository.TryAddRangeAsync(
            newTickets, cancellationToken);

        if (!added)
        {
            return Response<IReadOnlyList<GetTicketDto>>.Fail(
                HttpStatusCode.Conflict,
                "One or more selected seats have already been taken");
        }

        List<GetTicketDto> result = new();

        foreach (var ticket in newTickets)
        {
            GetTicketDto ticketDto = new()
            {
                Id = ticket.Id,
                Code = ticket.Code,
                MovieTitle = showtime.Movie.Title,
                HallName = showtime.Hall.Name,
                StartsAt = showtime.StartsAt,
                Row = ticket.Row,
                Seat = ticket.Seat,
                Price = ticket.Price
            };

            result.Add(ticketDto);
        }

        return Response<IReadOnlyList<GetTicketDto>>.Success(
            result,
            "Tickets purchased successfully");
    }
}
