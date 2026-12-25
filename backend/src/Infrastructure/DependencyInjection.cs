using Infrastructure.Data;
using Infrastructure.Data.Seed;
using Infrastructure.Modules;
using Infrastructure.Options;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Infrastructure;

public static class DependencyInjection
{
    private const string ConnectionName = "Default";

    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString(ConnectionName);

        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException(
                "Connection string is missing. Set ConnectionStrings:Default in User Secrets.");

        services.AddDbContext<DataContext>(options => options
            .UseNpgsql(connectionString)
            // A new entity without a migration is a warning, not a crash: migrations are added centrally.
            .ConfigureWarnings(warnings => warnings.Log(
                (RelationalEventId.PendingModelChangesWarning, LogLevel.Warning))));

        services.Configure<AdminOptions>(configuration.GetSection(AdminOptions.SectionName));
        services.AddScoped<DataSeeder>();

        services.AddAuthModule(configuration);
        services.AddCatalogModule(configuration);
        services.AddTicketsModule(configuration);
        services.AddAiModule(configuration);
        services.AddSubscriptionsModule();
        services.AddEmailModule(configuration);
        services.AddAdminModule();

        return services;
    }
}
