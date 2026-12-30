"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Download, ImagePlus, RefreshCw, Upload } from "lucide-react";
import type { Language, PokemonOption } from "@/types/pokemon";

const t = (language: Language, ru: string, en: string) => language === "ru" ? ru : en;

export default function SettingsScreen({
  language,
  partialTypes,
  importMessage,
  testResetEnabled,
  testResetBusy,
  manualCardEditEnabled,
  manualCardEditRequiresToken,
  pokemonOptions,
  onTestReset,
  onManualCardAdded,
  onHome,
  onLanguage,
  onTogglePartial,
  onExport,
  onImport,
}: {
  language: Language;
  partialTypes: boolean;
  importMessage: string;
  testResetEnabled: boolean;
  testResetBusy: boolean;
  manualCardEditEnabled: boolean;
  manualCardEditRequiresToken: boolean;
  pokemonOptions: PokemonOption[];
  onTestReset: () => void;
  onManualCardAdded: () => void;
  onHome: () => void;
  onLanguage: (language: Language) => void;
  onTogglePartial: () => void;
  onExport: () => void;
  onImport: (file?: File) => void;
}) {
  const importRef = useRef<HTMLInputElement>(null);
  const [selectedPokemonId, setSelectedPokemonId] = useState(pokemonOptions[0]?.id ?? "");
  const [showOnlyWithoutCard, setShowOnlyWithoutCard] = useState(false);
  const cardPickerOptions = useMemo(
    () => showOnlyWithoutCard ? pokemonOptions.filter((pokemon) => !pokemon.hasCard) : pokemonOptions,
    [pokemonOptions, showOnlyWithoutCard],
  );
  const [cardImageUrl, setCardImageUrl] = useState("");
  const [adminToken, setAdminToken] = useState("");
  const [cardSaving, setCardSaving] = useState(false);
  const [cardMessage, setCardMessage] = useState("");
  const [cardMessageIsError, setCardMessageIsError] = useState(false);
  const [previewError, setPreviewError] = useState(false);

  useEffect(() => {
    if (!cardPickerOptions.some((pokemon) => pokemon.id === selectedPokemonId)) {
      setSelectedPokemonId(cardPickerOptions[0]?.id ?? "");
    }
  }, [cardPickerOptions, selectedPokemonId]);

  const selectedPokemon = pokemonOptions.find((pokemon) => pokemon.id === selectedPokemonId);
  const canPreview = /^https:\/\//i.test(cardImageUrl.trim()) && !previewError;

  const saveManualCard = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!manualCardEditEnabled || cardSaving || !selectedPokemonId || !cardImageUrl.trim()) return;

    setCardSaving(true);
    setCardMessage("");
    setCardMessageIsError(false);
    try {
      const response = await fetch("/api/admin/card", {
        method: "POST",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pokemonId: selectedPokemonId, imageUrl: cardImageUrl.trim(), ...(manualCardEditRequiresToken ? { adminToken } : {}) }),
      });
      const result = await response.json() as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        throw new Error(result.error || t(language, "Не удалось сохранить карточку.", "Could not save the card."));
      }

      setCardMessage(t(
        language,
        `Карточка ${selectedPokemon?.name.ru ?? selectedPokemon?.name.en ?? "Pokémon"} добавлена в базу данных.`,
        `Card for ${selectedPokemon?.name.en ?? "Pokémon"} was added to the database.`,
      ));
      setCardImageUrl("");
      setPreviewError(false);
      onManualCardAdded();
    } catch (error) {
      setCardMessage(error instanceof Error ? error.message : t(language, "Не удалось сохранить карточку.", "Could not save the card."));
      setCardMessageIsError(true);
    } finally {
      setCardSaving(false);
    }
  };

  return (
    <section className="subpage settings-page">
      <button className="back-link" type="button" onClick={onHome}><ArrowLeft size={17} /> {t(language, "На главную", "Back home")}</button>
      <div className="subpage-heading"><span className="eyebrow">PREFERENCES</span><h1>{t(language, "Настройки", "Settings")}</h1><p>{t(language, "Настрой игру под себя.", "Make Pokedle feel like yours.")}</p></div>

      <div className="settings-card">
        <div className="setting-row"><div><b>{t(language, "Язык интерфейса", "Interface language")}</b><small>{t(language, "Язык названий и подсказок", "Names and clue language")}</small></div><div className="segmented"><button type="button" className={language === "ru" ? "selected" : ""} onClick={() => onLanguage("ru")}>RU</button><button type="button" className={language === "en" ? "selected" : ""} onClick={() => onLanguage("en")}>EN</button></div></div>
        <div className="setting-row"><div><b>{t(language, "Частичное совпадение типов", "Partial type matches")}</b><small>{t(language, "Подсвечивать совпавший тип, даже если он стоит во втором слоте", "Highlight a matching type even when it appears in the other slot")}</small></div><button type="button" className={`toggle ${partialTypes ? "toggle-on" : ""}`} onClick={onTogglePartial} aria-pressed={partialTypes}><i /></button></div>
      </div>

      <div className="settings-card data-settings">
        <div className="settings-card-title"><h3>{t(language, "Сохранение прогресса", "Save data")}</h3><p>{t(language, "Перенеси статистику на другое устройство или сделай резервную копию.", "Move your stats to another device or create a backup.")}</p></div>
        <div className="data-actions"><button type="button" className="secondary-button" onClick={onExport}><Download size={16} /> {t(language, "Экспорт JSON", "Export JSON")}</button><button type="button" className="secondary-button" onClick={() => importRef.current?.click()}><Upload size={16} /> {t(language, "Импорт JSON", "Import JSON")}</button><input ref={importRef} className="visually-hidden" type="file" accept="application/json,.json" onChange={(event) => onImport(event.target.files?.[0])} /></div>
        {importMessage && <p className="import-message">{importMessage}</p>}
      </div>

      <div className="settings-card card-editor-card">
        <div className="settings-card-title">
          <h3>{t(language, "Добавить карточку Pokémon TCG", "Add a Pokémon TCG card")}</h3>
          <p>{t(language, "Выбери покемона и вставь прямую HTTPS-ссылку на изображение его карточки. Ссылка сохранится в database/pokemon.json и сразу станет доступна режиму CARD.", "Choose a Pokémon and paste a direct HTTPS image URL for its card. The URL is saved to database/pokemon.json and becomes available to CARD mode.")}</p>
        </div>
        <form className="manual-card-form" onSubmit={(event) => { void saveManualCard(event); }}>
          <label className="manual-card-filter">
            <input
              type="checkbox"
              checked={showOnlyWithoutCard}
              onChange={(event) => setShowOnlyWithoutCard(event.target.checked)}
              disabled={!manualCardEditEnabled || cardSaving}
            />
            <span>{t(language, "Показывать только покемонов без карточки", "Show only Pokémon without a card")}</span>
          </label>
          <label className="manual-card-field">
            <span>{t(language, "Покемон", "Pokémon")}</span>
            <select value={selectedPokemonId} onChange={(event) => setSelectedPokemonId(event.target.value)} disabled={!manualCardEditEnabled || cardSaving} required>
              {cardPickerOptions.map((pokemon) => (
                <option key={pokemon.id} value={pokemon.id}>
                  #{String(pokemon.nationalDex).padStart(3, "0")} — {pokemon.name.en} ({pokemon.name.ru}) — {pokemon.hasCard ? t(language, "карточка есть", "card set") : t(language, "нет карточки", "no card")}
                </option>
              ))}
            </select>
          </label>
          <label className="manual-card-field">
            <span>{t(language, "Прямая ссылка на изображение карточки", "Direct card image URL")}</span>
            <input
              type="url"
              inputMode="url"
              autoComplete="url"
              placeholder="https://.../card.png"
              value={cardImageUrl}
              onChange={(event) => { setCardImageUrl(event.target.value); setPreviewError(false); setCardMessage(""); }}
              disabled={!manualCardEditEnabled || cardSaving}
              required
            />
          </label>
          {canPreview && (
            <div className="manual-card-preview">
              <img src={cardImageUrl.trim()} alt={t(language, "Предпросмотр карточки", "Card preview")} onError={() => setPreviewError(true)} />
            </div>
          )}
          {manualCardEditEnabled && manualCardEditRequiresToken && (
            <label className="manual-card-field">
              <span>{t(language, "Ключ администратора", "Admin token")}</span>
              <input type="password" autoComplete="off" value={adminToken} onChange={(event) => setAdminToken(event.target.value)} disabled={!manualCardEditEnabled || cardSaving} required />
            </label>
          )}
          <button type="submit" className="primary-button manual-card-submit" disabled={!manualCardEditEnabled || cardSaving || !selectedPokemonId || !cardImageUrl.trim()}>
            <ImagePlus size={18} className={cardSaving ? "spin" : ""} />
            {cardSaving ? t(language, "Сохранение…", "Saving…") : t(language, "Добавить карточку в базу", "Add card to database")}
          </button>
        </form>
        {cardMessage && <p className={`manual-card-message ${cardMessageIsError ? "manual-card-message-error" : ""}`} role="status" aria-live="polite">{cardMessage}</p>}
        <small className="manual-card-note">
          {manualCardEditEnabled
            ? t(language, "Поддерживаются прямые HTTPS-ссылки с assets.pokemon.com, images.pokemon.com, assets.tcgdex.net, images.pokemontcg.io, raw.githubusercontent.com и хостов из POKEMON_EXTRA_ASSET_HOSTS. Если у покемона уже есть карточка, ссылка будет заменена. Добавление карточки может изменить ежедневную цель режима CARD.", "Direct HTTPS image URLs are supported from assets.pokemon.com, images.pokemon.com, assets.tcgdex.net, images.pokemontcg.io, raw.githubusercontent.com, and hosts listed in POKEMON_EXTRA_ASSET_HOSTS. An existing card will be replaced. Adding a card can change the daily CARD answer.")
            : t(language, "Редактирование базы доступно локально или на собственном Node.js-сервере без POKEMON_DATA_URL и Vercel. Для production задай ENABLE_MANUAL_CARD_EDIT=true и MANUAL_CARD_EDIT_TOKEN.", "Database editing is available locally or on a self-hosted Node.js server without POKEMON_DATA_URL or Vercel. Set ENABLE_MANUAL_CARD_EDIT=true and MANUAL_CARD_EDIT_TOKEN in production.")}
        </small>
      </div>

      <div className="settings-card test-reset-card">
        <div className="settings-card-title">
          <h3>{t(language, "Тестирование дня", "Daily testing")}</h3>
          <p>{t(language, "Сбросит попытки всех четырёх режимов только за сегодняшний день. Загаданные покемоны останутся прежними.", "Clears attempts in all four modes for today only. The daily answers stay the same.")}</p>
        </div>
        <button type="button" className="test-reset-button" onClick={onTestReset} disabled={!testResetEnabled || testResetBusy}>
          <RefreshCw size={17} className={testResetBusy ? "spin" : ""} />
          {t(language, "Сбросить сегодняшний прогресс", "Reset today's progress")}
        </button>
        <small>{testResetEnabled
          ? t(language, "Сброс доступен в текущем окружении.", "Reset is enabled in this environment.")
          : t(language, "Кнопка доступна только в режиме разработки или при ENABLE_TEST_RESET=true.", "Available only in development or when ENABLE_TEST_RESET=true.")}</small>
      </div>

      <div className="settings-footnote"><span>ⓘ</span>{t(language, "Прогресс хранится только в этом браузере. Экспортируй сохранение перед очисткой данных сайта.", "Progress is stored in this browser only. Export your save before clearing site data.")}</div>
    </section>
  );
}
