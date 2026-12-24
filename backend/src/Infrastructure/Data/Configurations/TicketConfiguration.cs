using Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SilsilaFilm.Domain.Entities;

namespace SilsilaFilm.Infrastructure.Configurations;

public class TicketConfiguration : IEntityTypeConfiguration<Ticket>
{
    public void Configure(EntityTypeBuilder<Ticket> builder)
    {
        builder.HasKey(t => t.Id);

        builder.Property(t => t.Price)
            .HasPrecision(18, 2)
            .IsRequired();

        builder.Property(t => t.Code)
            .IsRequired()
            .HasMaxLength(32);

        builder.HasIndex(t => t.Code)
            .IsUnique();

        // Як ҷойро ду нафар харида наметавонанд.
        builder.HasIndex(t => new
        {
            t.ShowtimeId,
            t.Row,
            t.Seat
        }).IsUnique();

        builder.HasOne(t => t.Showtime)
            .WithMany(s => s.Tickets)
            .HasForeignKey(t => t.ShowtimeId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne<User>()
            .WithMany()
            .HasForeignKey(t => t.UserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}