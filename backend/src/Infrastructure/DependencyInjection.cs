using Infrastructure.Data;
using Infrastructure.Modules;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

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

        services.AddDbContext<DataContext>(options => options.UseNpgsql(connectionString));

        services.AddAuthModule(configuration);
        services.AddCatalogModule(configuration);
        services.AddTicketsModule(configuration);
        services.AddAiModule(configuration);

        return services;
    }
}
