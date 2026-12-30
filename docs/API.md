# HTTP API

Все endpoints реализованы в `src/app/api/**/route.ts`. Маршруты, использующие файловую систему, crypto, zlib или Sharp, работают в Node.js runtime. Ниже приведён контракт, подтверждённый кодом текущего архива; детали ответа могут расширяться вместе с типами и реализацией.

## Daily

| Метод и путь | Назначение | Важные параметры |
|---|---|---|
| `GET /api/puzzle` | Загружает ежедневные задания и устанавливает/продлевает daily cookie | `language=ru|en` |
| `GET /api/pokemon` | Возвращает список вариантов для autocomplete/search | Нет |
| `POST /api/guess` | Проверяет попытку в ежедневном режиме | JSON: `mode`, `pokemonId`, `puzzleDate`, optional `partialTypes` |
| `GET /api/hint` | Возвращает уровень подсказки | `date`, `mode`, `level=1|2` |
| `POST /api/dev-reset` | Сбрасывает daily server session, не меняя ответы | Нет; требует включённого test reset |

### Daily request/response notes

`GET /api/puzzle?language=ru` возвращает дату, номер игры, следующий сброс, timezone, reset time, флаги функций и объект `puzzles`. В нём нет ID/имени цели. Для Card и Silhouette возвращаются URL на `/api/clue-image`; для Description — скрытый текст clue и его локаль.

`GET /api/pokemon` возвращает `{ pokemon: PokemonOption[] }`. Опции включают ID, National Dex, slug, имена, типы, поколение, стадию эволюции, habitat, URL иконки и `hasCard`. Поля `ability` и `quote` не отправляются.

`POST /api/guess` принимает JSON:

```json
{
  "mode": "classic",
  "pokemonId": "0025",
  "puzzleDate": "YYYY-MM-DD",
  "partialTypes": true
}
```

`mode` — один из `classic`, `card`, `description`, `silhouette`. Сервер проверяет текущую московскую дату, подписанную cookie, завершённость режима, повтор ID и наличие Pokémon в каталоге. При Classic ответ включает `feedback.fields`; при правильном ответе любого режима добавляется `solution`.

`GET /api/hint?date=YYYY-MM-DD&mode=classic&level=1` требует актуальную daily cookie. Level 1 открывается после 4 попыток, level 2 — после 7. Сервер определяет количество попыток по cookie.

`POST /api/dev-reset` доступен локально; в production только при `ENABLE_TEST_RESET=true`. Он меняет cookie прогресса, но не пересчитывает ежедневные цели.

## Images

| Метод и путь | Назначение |
|---|---|
| `GET /api/pokemon-image?id=0025&kind=icon` | Иконка Pokémon |
| `GET /api/pokemon-image?id=0025&kind=artwork` | Artwork Pokémon |
| `GET /api/clue-image?mode=card&date=YYYY-MM-DD` | Изображение TCG-карты ежедневной цели Card |
| `GET /api/clue-image?mode=silhouette&date=YYYY-MM-DD` | Серверный WebP-фрагмент силуэта |
| `GET /api/clue-image?mode=silhouette-reveal&date=YYYY-MM-DD` | Reveal после решения Silhouette |
| `GET /api/clue-image?mode=endless-card&round=N` | Card-подсказка Endless |
| `GET /api/clue-image?mode=endless-silhouette&round=N` | Silhouette-подсказка Endless |
| `GET /api/clue-image?mode=endless-silhouette-reveal&round=N` | Reveal после решения Endless Silhouette |

`/api/clue-image` проверяет актуальность даты/раунда и соответствующую подписанную cookie. Reveal доступен только после правильного ответа. В реализации также есть ветка `mode=classic-card` (доступ после 10 Classic-попыток), но в клиентском коде текущего архива вызов этой ветки не найден; не считать её активной UI-функцией.

Изображения возвращаются с `X-Content-Type-Options: nosniff`; preview clue использует private/no-store. `/api/pokemon-image` отдаёт кэшируемый публичный asset.

## Endless

| Метод и путь | Назначение | Важные параметры |
|---|---|---|
| `GET /api/endless` | Получить текущий раунд, задания и состояние режимов | `language=ru|en` |
| `POST /api/endless/guess` | Проверить попытку | JSON: `mode`, `pokemonId`, `round`, optional `partialTypes` |
| `GET /api/endless/hint` | Получить подсказку текущего режима | `round`, `mode`, `level=1|2` |
| `POST /api/endless/next` | Перейти к следующему раунду | JSON: `round`, `language` |

Следующий раунд разрешён только когда все четыре режима текущего раунда отмечены решёнными.

## Администрирование

`POST /api/admin/card` добавляет/заменяет прямой HTTPS URL изображения карты в `database/pokemon.json`. JSON: `pokemonId`, `imageUrl`, optional `adminToken`. Сервер проверяет same-origin/cross-site ограничения, формат URL, allowlist и фактический MIME изображения. В production требуется `ENABLE_MANUAL_CARD_EDIT=true` и корректный `MANUAL_CARD_EDIT_TOKEN`; на Vercel и при `POKEMON_DATA_URL` функция отключена.

## Cookies и ошибки

- Daily cookie: `dexday_session`.
- Endless cookie: `pokedle_endless_session`.
- Оба значения сжаты и подписаны HMAC-SHA256 с `PUZZLE_SECRET`.
- Cookie: HttpOnly, SameSite=Lax, Path=/; Secure в production.
- Daily Max-Age: 172800 секунд; Endless Max-Age: 31536000 секунд.
- Типовые HTTP статусы: `400` некорректный запрос, `403` недействительная/недоступная сессия или подсказка, `404` выключенный endpoint/отсутствующий ресурс, `409` устаревшее состояние/повтор/уже завершённый режим, `503` внутренняя ошибка загрузки/обработки.

Все новые endpoints должны валидировать входные данные на сервере, не доверять UI и не раскрывать daily target до решения.
