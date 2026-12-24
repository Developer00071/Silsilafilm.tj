using Application.Interfaces.Repositories;
using Application.Interfaces.Services;
using Application.Services;
using Infrastructure.Options;
using Infrastructure.Repositories;
using Infrastructure.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace Infrastructure.Modules;

// Owner: Ibragim
public static class CatalogModule
{
    public static IServiceCollection AddCatalogModule(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<IMovieRepository, MovieRepository>();
        services.AddScoped<IGenreRepository, GenreRepository>();
        services.AddScoped<IMovieService, MovieService>();
        services.AddScoped<IGenreService, GenreService>();
        services.AddScoped<IMovieImportService, MovieImportService>();

        services.Configure<KinopoiskOptions>(configuration.GetSection(KinopoiskOptions.SectionName));
        services.AddHttpClient<IMovieInfoClient, KinopoiskClient>(client => client.Timeout = TimeSpan.FromSeconds(20));

        return services;
    }
}
