namespace Infrastructure.Data.Seed;

internal static class MovieSeedData
{
    public static readonly MovieSeed[] Movies =
    [
        // Free license (CC BY, Blender Foundation): these can be watched and downloaded.
        new("Синтел", "Sintel", 2010, 15, 7.5m,
            "Девушка по имени Синтел ищет по всему миру своего друга, маленького дракона. © Blender Foundation, CC BY 3.0.",
            ["мультфильм", "фэнтези", "короткометражка"],
            TrailerUrl: "https://www.youtube.com/embed/eRsGyueVLvQ",
            VideoUrl: "/videos/sintel.mp4"),
        new("Большой Бак Банни", "Big Buck Bunny", 2008, 10, 6.5m,
            "Добродушный кролик терпел долго, но трое хулиганов всё-таки вывели его из себя. © Blender Foundation, CC BY 3.0.",
            ["мультфильм", "комедия", "короткометражка"],
            TrailerUrl: "https://www.youtube.com/embed/aqz-KE-bpKQ",
            VideoUrl: "/videos/big-buck-bunny.mp4"),
        new("Слёзы стали", "Tears of Steel", 2012, 12, 5.5m,
            "Группа учёных и бойцов пытается спасти мир от роботов в Амстердаме будущего. © Blender Foundation, CC BY 3.0.",
            ["фантастика", "короткометражка"],
            TrailerUrl: "https://www.youtube.com/embed/R6MlUcmOul8",
            VideoUrl: "/videos/tears-of-steel.mp4"),

        // Catalog only: a card and cinema tickets, no video.
        new("Матрица", "The Matrix", 1999, 136, 8.5m,
            "Программист узнаёт, что привычный ему мир - компьютерная симуляция, и присоединяется к тем, кто с ней борется.",
            ["фантастика", "боевик"], ExternalId: 301),
        new("Начало", "Inception", 2010, 148, 8.7m,
            "Мастер кражи секретов из чужих снов получает обратное задание: внушить человеку новую идею.",
            ["фантастика", "боевик", "триллер", "драма"], ExternalId: 447301),
        new("Интерстеллар", "Interstellar", 2014, 169, 8.7m,
            "Земля умирает, и бывший пилот отправляется сквозь червоточину искать человечеству новый дом.",
            ["фантастика", "драма", "приключения"], ExternalId: 258687),
        new("Тёмный рыцарь", "The Dark Knight", 2008, 152, 8.5m,
            "Бэтмен сталкивается с Джокером, преступником, которому нужен только хаос.",
            ["фантастика", "боевик", "триллер", "криминал", "драма"], ExternalId: 111543),
        new("Форрест Гамп", "Forrest Gump", 1994, 142, 8.9m,
            "Простодушный человек с добрым сердцем становится участником главных событий своей эпохи.",
            ["драма", "комедия", "мелодрама"], ExternalId: 448),
        new("Побег из Шоушенка", "The Shawshank Redemption", 1994, 142, 9.1m,
            "Невиновный банкир попадает в суровую тюрьму, но не теряет надежду.",
            ["драма"], ExternalId: 326),
        new("1+1", "Intouchables", 2011, 112, 8.8m,
            "Богатый аристократ в инвалидном кресле нанимает помощником парня с окраины, и оба меняются.",
            ["драма", "комедия"], ExternalId: 535341)
    ];
}
