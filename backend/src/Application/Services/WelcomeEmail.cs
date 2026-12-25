using System.Net;
using Application.DTOs.Emails;

namespace Application.Services;

public static class WelcomeEmail
{
    private const string Subject = "Добро пожаловать в SilsilaFilm";

    public static EmailMessageDto Create(string fullName, string email)
    {
        // The name comes from the user, so it must not become HTML.
        var name = WebUtility.HtmlEncode(fullName);

        return new EmailMessageDto(email, Subject, $"""
            <div style="background:#1b0e20;padding:32px 16px;font-family:Arial,sans-serif;color:#fff0d9">
              <div style="max-width:520px;margin:0 auto">
                <p style="font-size:22px;font-weight:bold;margin:0 0 24px">Silsila<span style="color:#ffb01f">Film</span></p>
                <h1 style="font-size:26px;margin:0 0 16px">{name}, добро пожаловать!</h1>
                <p style="font-size:16px;line-height:1.5;margin:0 0 16px">Ваш аккаунт создан. Теперь вы можете:</p>
                <ul style="font-size:16px;line-height:1.7;margin:0 0 24px;padding-left:20px">
                  <li>найти фильм по фото или описать, что хочется посмотреть</li>
                  <li>выбрать место в 3D-зале и купить билет</li>
                  <li>смотреть фильмы онлайн по подписке</li>
                </ul>
                <p style="font-size:14px;color:#c9aecf;margin:0">Если вы не регистрировались в SilsilaFilm, это письмо можно удалить.</p>
              </div>
            </div>
            """);
    }
}
