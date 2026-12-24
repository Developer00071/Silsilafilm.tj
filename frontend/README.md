# SilsilaFilm: фронтенд

React + Vite, 3D на three.js. Нужен Node.js 22 или новее.

```bash
npm install
cp .env.example .env
npm run dev        # http://localhost:5173
```

## Настройки (.env)

| Переменная | Что делает |
|---|---|
| `VITE_API_URL` | Адрес backend |
| `VITE_USE_MOCKS` | `true` - работать на примерах, без backend |
| `VITE_HAS_NEW_MOVIES` | Есть `GET /api/movies/new`. Иначе берём первые 12 из `/api/movies` |
| `VITE_HAS_LIBRARY` | Есть `/api/favorites` и `/api/watch-progress`. Иначе храним в браузере |
| `VITE_HAS_DOWNLOAD` | Есть `GET /api/movies/{id}/download`. Иначе ссылка ведёт на `videoUrl` |

После изменения `.env` перезапустите `npm run dev`. Порт 5173 менять нельзя: он прописан в CORS backend.

## Где что лежит

- `src/api` - запросы. `fetch` есть только в `client.js`
- `src/mocks` - примеры ответов API
- `src/pages`, `src/components` - страницы и их части
- `src/three` - занавес с кинолентой (`heroScene.js`), 3D-зал (`hallScene.js`), узор икат (`ikat.js`)

Если картинка постера недоступна, вместо неё рисуется афиша с узором. В 3D-сценах афиши всегда нарисованные: сервер постеров не разрешает (CORS) использовать свои картинки в WebGL.
