# Pokémon database

Основной источник записей: `database/pokemon.json`. Каталог Pokedle поддерживает базовые виды National Dex поколений I–IX. У каждого покемона должен быть уникальный четырёхзначный `id`, совпадающий с `nationalDex`.

## DESCRIPTION

`quote.ru` и `quote.en` — короткие фактические подсказки для викторины. Они должны описывать реальные особенности покемона и помогать его узнать; это не обязаны быть дословные цитаты из игр. Для Gen I–IV проверка выполняется командами `npm run database:verify-gen1`, `npm run database:verify-gen2`, `npm run database:verify-gen3` и `npm run database:verify-gen4`.

## CARD

Поле `assets.card` содержит прямую ссылку на изображение реальной Pokémon TCG-карты или локальный путь. Новые Gen II записи импортируются с `card: null`: владелец проекта самостоятельно выбирает и добавляет карточки через настройки или ручной JSON-импорт. CARD выбирает только виды с заполненным `assets.card`.

## Generation II

Для добавления #0152–0251 выполни:

```powershell
npm run database:sync-gen2
npm run database:validate
npm run database:verify-gen2
npm run database:verify-gen1
```

Русские имена и редакционные подсказки для всех 100 видов находятся в `database/generation-2-content.json`. Технические характеристики, способности, типы, эволюции и artwork синхронизируются из PokéAPI. Скрипт объединяет новые данные с текущей базой и сохраняет Gen I, его фактические подсказки и вручную назначенные карточки. Подробности и правила — `database/GENERATION-2-PREP.md`.

## Generation IV

Для добавления #0387–0493 после полного каталога #001–386 выполни:

```powershell
npm run database:sync-gen4
npm run database:validate
npm run database:verify-gen4
npm run database:verify-gen3
npm run database:verify-gen2
npm run database:verify-gen1
npm run database:validate -- --assets
```

Файл `database/generation-4-content.json` содержит официальные русские написания, английские имена и редакционные двуязычные DESCRIPTION для 107 видов. Технические данные, локальные иконки, силуэты, artwork и эволюции загружаются из PokéAPI. Карточки не скачиваются и не назначаются: все новые записи получают `assets.card: null`, а уже назначенные карточки предыдущих поколений сохраняются. Подробности — `database/GENERATION-4-PREP.md`.

## Общая синхронизация

`npm run database:sync` выполняет общую синхронизацию по диапазону #001–1025 и может использовать TCGdex для поиска карт. Для добавления поколений без автоматического поиска карточек используй отдельные команды `npm run database:sync-gen2`, `npm run database:sync-gen3` или `npm run database:sync-gen4`.

## Проверки

```powershell
npm run database:validate
npm run database:validate -- --assets
npm run database:verify-gen1
npm run database:verify-gen2
npm run database:verify-gen3
npm run database:verify-gen4
npm run lint
npm test
```
