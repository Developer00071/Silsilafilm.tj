
using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Services;
using Infrastructure.Repositories;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Infrastructure.Modules;

// Owner: Muso
public static class TicketsModule
{
    public static IServiceCollection AddTicketsModule(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        // Repositories
        services.AddScoped<IHallRepository, HallRepository>();
        services.AddScoped<IShowtimeRepository, ShowtimeRepository>();
        services.AddScoped<ITicketRepository, TicketRepository>();

        // Services
        services.AddScoped<IHallService, HallService>();
        services.AddScoped<IShowtimeService, ShowtimeService>();
        services.AddScoped<ITicketService, TicketService>();

        return services;
    }
}
