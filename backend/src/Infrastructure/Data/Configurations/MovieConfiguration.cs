using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Infrastructure.Data.Configurations;

public class MovieConfiguration : IEntityTypeConfiguration<Movie>
{
    public void Configure(EntityTypeBuilder<Movie> builder)
    {
        builder.Property(m => m.Title).HasMaxLength(500);
        builder.Property(m => m.OriginalTitle).HasMaxLength(500);
        builder.Property(m => m.PosterUrl).HasMaxLength(2048);
        builder.Property(m => m.BackdropUrl).HasMaxLength(2048);
        builder.Property(m => m.TrailerUrl).HasMaxLength(2048);
        builder.Property(m => m.VideoUrl).HasMaxLength(2048);

        builder.HasIndex(m => m.ExternalId).IsUnique();
        builder.HasIndex(m => m.Title);
    }
}
