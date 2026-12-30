"use client";

import {
  ArrowDown, ArrowLeft, ArrowUp, BarChart3, Check, ChevronRight, Clock3,
  Copy, Download, Flame, Globe2, Lightbulb, RefreshCw, Search, Settings,
  Sparkles, Target, Trophy, Upload, X, SlidersHorizontal,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { GAME_CONFIG, MODES } from "@/config/game";
import type {
  AttemptRecord, ClassicFeedback, FieldFeedback, GameMode, Language, ModeProgress,
  ModeHint, ModePuzzle, PokemonOption, SaveData, EndlessSaveData,
} from "@/types/pokemon";
import HomeScreen from "@/components/screens/HomeScreen";
import StatsScreen from "@/components/screens/StatsScreen";
import SettingsScreen from "@/components/screens/SettingsScreen";
import EndlessScreen from "@/components/screens/EndlessScreen";
import { EMPTY_POKEMON_FILTERS, filterPokemonOptions, hasActivePokemonFilters, type PokemonFilters } from "@/lib/pokemon-filter";

interface PuzzleResponse {
  date: string;
  gameNumber: number;
  nextResetAt: string;
  partialTypesDefault: boolean;
  timezone: string;
  resetTime: string;
  testResetEnabled: boolean;
  manualCardEditEnabled: boolean;
  manualCardEditRequiresToken: boolean;
  puzzles: Record<GameMode, ModePuzzle>;
}
interface EndlessResponse {
  round: number;
  puzzles: Record<GameMode, ModePuzzle>;
  modes: Record<GameMode, { guesses: string[]; solved: boolean; solution?: ModeProgress["solution"] }>;
}
type Screen = "home" | "game" | "endless-menu" | "stats" | "settings";
type GameType = "daily" | "endless";

const CLASSIC_COLUMN_COUNT = 10;
const CLASSIC_COLUMN_STAGGER_MS = 440;
const CLASSIC_REVEAL_DURATION_MS = (CLASSIC_COLUMN_COUNT - 1) * CLASSIC_COLUMN_STAGGER_MS + 1240;
const SILHOUETTE_REVEAL_DURATION_MS = 3300;

const emptySave = (): SaveData => ({ version: 1, language: "ru", partialTypes: true, progress: {}, endless: { round: 1, roundsCompleted: 0, progress: {} } });
const languageName = (language: Language) => language === "ru" ? "Русский" : "English";
const label = (language: Language, ru: string, en: string) => language === "ru" ? ru : en;
const getProgress = (save: SaveData, date: string, mode: GameMode): ModeProgress =>
  save.progress[date]?.[mode] ?? { attempts: [], solved: false };
const pokemonName = (pokemon: PokemonOption, language: Language) => pokemon.name[language] || pokemon.name.en;

const habitatNamesEn: Record<string, string> = {
  grassland: "Grassland", forest: "Forest", cave: "Cave", mountain: "Mountain", urban: "Urban",
  "waters-edge": "Waterside", sea: "Sea", "rough-terrain": "Rough terrain", rare: "Rare habitat", unknown: "Unknown",
};

function getHintLines(hint: ModeHint, language: Language): string[] {
  const typeName = (value: string) => language === "ru"
    ? typeNamesRu[value] ?? value
    : value.charAt(0).toUpperCase() + value.slice(1);
  if (hint.level === 1) {
    return [
      `${label(language, "Первый тип", "Primary type")}: ${typeName(hint.type1)}`,
      `${label(language, "Поколение", "Generation")}: ${hint.generation}`,
    ];
  }
  const habitat = language === "ru" ? habitatNamesRu[hint.habitat ?? ""] ?? hint.habitat ?? "—" : habitatNamesEn[hint.habitat ?? ""] ?? hint.habitat ?? "—";
  const colors = (hint.colors ?? []).map((color) => language === "ru" ? colorNamesRu[color] ?? color : color.charAt(0).toUpperCase() + color.slice(1));
  return [
    `${label(language, "Второй тип", "Secondary type")}: ${hint.type2 ? typeName(hint.type2) : label(language, "Отсутствует", "None")}`,
    `${label(language, "Среда обитания", "Habitat")}: ${habitat}`,
    `${label(language, "Основной цвет", "Main color")}: ${colors.join(", ") || "—"}`,
  ];
}

function HintControls({
  language, attempts, hints, busyLevel, onReveal,
}: {
  language: Language;
  attempts: number;
  hints: ModeHint[];
  busyLevel: 1 | 2 | null;
  onReveal: (level: 1 | 2) => void;
}) {
  const levels: Array<{ level: 1 | 2; unlockAt: number; title: string; description: string }> = [
    { level: 1, unlockAt: 4, title: label(language, "Тип и поколение", "Type and generation"), description: label(language, "Открывается после 4 ошибок", "Unlocks after 4 incorrect guesses") },
    { level: 2, unlockAt: 7, title: label(language, "Дополнительные признаки", "More characteristics"), description: label(language, "Открывается после 7 ошибок", "Unlocks after 7 incorrect guesses") },
  ];
  return (
    <section className="mode-hint-system" aria-label={label(language, "Подсказки", "Hints")}>
      <div className="mode-hint-buttons">
        {levels.map(({ level, unlockAt, title, description }) => {
          const revealed = hints.some((hint) => hint.level === level);
          const unlocked = attempts >= unlockAt;
          const loading = busyLevel === level;
          return (
            <button
              key={level}
              type="button"
              className={`mode-hint-button ${unlocked ? "mode-hint-unlocked" : ""} ${revealed ? "mode-hint-used" : ""}`}
              disabled={!unlocked || revealed || busyLevel !== null}
              onClick={() => onReveal(level)}
              aria-label={`${title}. ${revealed ? label(language, "Уже открыта", "Already revealed") : unlocked ? label(language, "Открыть подсказку", "Reveal hint") : description}`}
            >
              <Lightbulb size={19} aria-hidden="true" />
              <span className="mode-hint-button-copy">
                <strong>{label(language, `Подсказка ${level}: ${title}`, `Hint ${level}: ${title}`)}</strong>
                <small>{revealed ? label(language, "Подсказка открыта", "Hint revealed") : loading ? label(language, "Загрузка…", "Loading…") : unlocked ? label(language, "Нажми, чтобы открыть", "Click to reveal") : description}</small>
              </span>
              <span className="mode-hint-lock numeric-text">{revealed ? "✓" : unlocked ? "!" : unlockAt}</span>
            </button>
          );
        })}
      </div>
      {hints.slice().sort((a, b) => a.level - b.level).map((hint) => (
        <div className="mode-hint-revealed" key={hint.level}>
          <b>{label(language, `Подсказка ${hint.level}`, `Hint ${hint.level}`)}</b>
          <ul>{getHintLines(hint, language).map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      ))}
    </section>
  );
}

function isSaveData(value: unknown): value is SaveData {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<SaveData>;
  if (candidate.version !== 1 || !candidate.progress || typeof candidate.progress !== "object") return false;
  if (candidate.language !== "ru" && candidate.language !== "en") return false;
  if (typeof candidate.partialTypes !== "boolean") return false;
  for (const [date, modes] of Object.entries(candidate.progress)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !modes || typeof modes !== "object") return false;
    for (const [mode, rawState] of Object.entries(modes)) {
      if (!(MODES.some((item) => item.id === mode)) || !rawState || typeof rawState !== "object") return false;
      const state = rawState as ModeProgress;
      if (!Array.isArray(state.attempts) || typeof state.solved !== "boolean") return false;
      if (state.hints !== undefined && (!Array.isArray(state.hints) || state.hints.some((hint) =>
        !hint || (hint.level !== 1 && hint.level !== 2) || typeof hint.type1 !== "string" ||
        typeof hint.generation !== "number" || (hint.level === 2 &&
          (typeof hint.habitat !== "string" || !Array.isArray(hint.colors) || hint.colors.some((color) => typeof color !== "string")))
      ))) return false;
      if (state.attempts.some((attempt) => {
        if (!attempt || typeof attempt.pokemonId !== "string" || typeof attempt.correct !== "boolean" || typeof attempt.at !== "number") return true;
        const snapshot = attempt.pokemonSnapshot;
        return snapshot !== undefined && (
          !snapshot || typeof snapshot.iconUrl !== "string" || typeof snapshot.nationalDex !== "number" ||
          typeof snapshot.name?.ru !== "string" || typeof snapshot.name?.en !== "string"
        );
      })) return false;
      if (state.solved && (!state.solution || typeof state.solution.id !== "string" || !state.solution.name?.ru || !state.solution.name?.en || !state.solution.artworkUrl)) return false;
    }
  }
  if (candidate.endless !== undefined) {
    const endless = candidate.endless as EndlessSaveData;
    if (!endless || !Number.isSafeInteger(endless.round) || endless.round < 1
      || !Number.isSafeInteger(endless.roundsCompleted) || endless.roundsCompleted < 0
      || !endless.progress || typeof endless.progress !== "object") return false;
    for (const [mode, rawState] of Object.entries(endless.progress)) {
      if (!MODES.some((item) => item.id === mode) || !rawState || typeof rawState !== "object") return false;
      const state = rawState as ModeProgress;
      if (!Array.isArray(state.attempts) || typeof state.solved !== "boolean") return false;
      if (state.attempts.some((attempt) => !attempt || typeof attempt.pokemonId !== "string"
        || typeof attempt.correct !== "boolean" || typeof attempt.at !== "number")) return false;
    }
  }
  return true;
}

const typeNamesRu: Record<string, string> = { normal: "обычный", fire: "огонь", water: "вода", electric: "электричество", grass: "трава", ice: "лёд", fighting: "боевой", poison: "яд", ground: "земля", flying: "полёт", psychic: "психический", bug: "насекомое", rock: "камень", ghost: "призрак", dragon: "дракон", dark: "тьма", steel: "сталь", fairy: "фея" };
const habitatNamesRu: Record<string, string> = { grassland: "луга", forest: "лес", cave: "пещера", mountain: "горы", urban: "город", "waters-edge": "берег водоёма", sea: "море", "rough-terrain": "пересечённая местность", rare: "редкая среда", unknown: "неизвестно" };
const colorNamesRu: Record<string, string> = { black: "чёрный", blue: "синий", brown: "коричневый", gray: "серый", green: "зелёный", pink: "розовый", purple: "фиолетовый", red: "красный", white: "белый", yellow: "жёлтый" };
function translateFeedbackValue(field: string, value: string, language: Language) {
  if (field === "TYPE 2" && (value === "none" || value === "—" || value === "")) return label(language, "Нет", "No");
  if (language === "en") return value;
  if (field === "TYPE 1" || field === "TYPE 2") return typeNamesRu[value] ?? value;
  if (field === "HABITAT") return habitatNamesRu[value] ?? value;
  if (field === "COLORS") return value.split(", ").map((part) => colorNamesRu[part] ?? part).join(", ");
  return value;
}

function classicFieldLabel(field: string, language: Language) {
  const labels: Record<string, string> = {
    "TYPE 1": label(language, "Тип 1", "Type 1"),
    "TYPE 2": label(language, "Тип 2", "Type 2"),
    HABITAT: label(language, "Среда", "Habitat"),
    COLORS: label(language, "Цвета", "Colors"),
    STAGE: label(language, "Стадия", "Stage"),
    HEIGHT: label(language, "Рост", "Height"),
    WEIGHT: label(language, "Вес", "Weight"),
    GENERATION: label(language, "Поколение", "Generation"),
  };
  return labels[field] ?? field;
}

/** Keeps Classic history from older local saves readable after the column split. */
function getClassicDisplayFields(feedback: ClassicFeedback): FieldFeedback[] {
  const fields = feedback.fields;
  if (fields.some((field) => field.label === "TYPE 1")) {
    return fields.map((field) => field.label === "GEN" ? { ...field, label: "GENERATION" } : field);
  }

  const legacyType = fields.find((field) => field.label === "TYPE");
  const legacyTypes = (legacyType?.value ?? "—").split(" / ");
  const byLabel = (label: string) => fields.find((field) => field.label === label);
  const toField = (field: FieldFeedback | undefined, fallbackLabel: string, fallbackValue = "—"): FieldFeedback =>
    field ? { ...field, label: fallbackLabel } : { label: fallbackLabel, value: fallbackValue, state: "wrong" };

  return [
    { label: "TYPE 1", value: legacyTypes[0] || "—", state: legacyType?.state ?? "wrong" },
    { label: "TYPE 2", value: legacyTypes[1] || "none", state: legacyType?.state ?? "wrong" },
    toField(byLabel("HABITAT"), "HABITAT"),
    toField(byLabel("COLORS"), "COLORS"),
    toField(byLabel("STAGE"), "STAGE"),
    toField(byLabel("HEIGHT"), "HEIGHT"),
    toField(byLabel("WEIGHT"), "WEIGHT"),
    toField(byLabel("GENERATION") ?? byLabel("GEN"), "GENERATION"),
  ];
}

function formatDuration(ms: number, language: Language) {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}${label(language, "ч", "h")} ${m}${label(language, "м", "m")}`;
  if (m > 0) return `${m}${label(language, "м", "m")} ${s}${label(language, "с", "s")}`;
  return `${s}${label(language, "с", "s")}`;
}

function getStreaks(progress: SaveData["progress"], currentPuzzleDate: string) {
  const days = Object.entries(progress)
    .filter(([, modes]) => MODES.every((mode) => modes[mode.id]?.solved))
    .map(([date]) => date)
    .sort();
  let best = 0;
  let run = 0;
  let previous = "";
  for (const date of days) {
    const current = new Date(`${date}T00:00:00Z`).getTime();
    const prior = previous ? new Date(`${previous}T00:00:00Z`).getTime() : 0;
    run = previous && current - prior === 86_400_000 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  let current = 0;
  const set = new Set(days);
  // Count back from the latest completed day, including yesterday if today's tasks are not done yet.
  let date = days[days.length - 1];
  if (date) {
    let t = new Date(`${date}T00:00:00Z`).getTime();
    const gameDay = Date.parse(`${currentPuzzleDate}T00:00:00Z`);
    if (t < gameDay - 86_400_000 || t > gameDay) t = 0;
    while (t && set.has(new Date(t).toISOString().slice(0, 10))) {
      current += 1;
      t -= 86_400_000;
    }
  }
  return { best, current, completedDays: days.length };
}

function makeShareText(gameNumber: number, date: string, progress: Partial<Record<GameMode, ModeProgress>>, language: Language) {
  const rows = MODES.map((mode) => {
    const count = progress[mode.id]?.attempts.length ?? 0;
    const solved = Boolean(progress[mode.id]?.solved);
    const modeTitle = mode.title.padEnd(12, " ");
    return `${modeTitle} ${solved ? `— ${count} ${label(language, "попыток", "guesses")}` : "— ···"}`;
  });
  const solvedCount = MODES.filter((mode) => progress[mode.id]?.solved).length;
  const totalGuesses = MODES.reduce((sum, mode) => sum + (progress[mode.id]?.attempts.length ?? 0), 0);
  return [
    `POKEDLE #${String(gameNumber).padStart(3, "0")} · ${date}`,
    "",
    ...rows,
    "",
    `${label(language, "Решено", "Solved")}: ${solvedCount}/4`,
    `${label(language, "Попыток", "Guesses")}: ${totalGuesses}`,
    "#Pokedle #Pokemon",
  ].join("\n");
}

function restoreEndlessProgress(
  payload: EndlessResponse,
  options: PokemonOption[],
  previous: EndlessSaveData | undefined,
): EndlessSaveData {
  const sameRound = previous?.round === payload.round;
  const progress: Partial<Record<GameMode, ModeProgress>> = {};
  for (const mode of MODES) {
    const serverState = payload.modes[mode.id];
    const oldState = sameRound ? previous?.progress[mode.id] : undefined;
    const oldIds = oldState?.attempts.map((attempt) => attempt.pokemonId) ?? [];
    const idsMatch = oldIds.length === serverState.guesses.length
      && oldIds.every((id, index) => id === serverState.guesses[index]);
    if (oldState && idsMatch) {
      progress[mode.id] = {
        ...oldState,
        solved: serverState.solved,
        ...(serverState.solution ? { solution: serverState.solution } : {}),
      };
      continue;
    }

    const attempts: AttemptRecord[] = serverState.guesses.map((id, index) => {
      const pokemon = options.find((entry) => entry.id === id);
      const correct = Boolean(serverState.solved && serverState.solution?.id === id);
      return {
        pokemonId: id,
        correct,
        ...(pokemon ? { pokemonSnapshot: { name: { ...pokemon.name }, iconUrl: pokemon.iconUrl, nationalDex: pokemon.nationalDex } } : {}),
        at: Date.now() - (serverState.guesses.length - index) * 1000,
      };
    });
    progress[mode.id] = {
      attempts,
      solved: serverState.solved,
      ...(oldState?.hints ? { hints: oldState.hints } : {}),
      ...(attempts.length ? { startedAt: oldState?.startedAt ?? attempts[0].at } : {}),
      ...(serverState.solved ? { completedAt: oldState?.completedAt ?? Date.now() } : {}),
      ...(serverState.solution ? { solution: serverState.solution } : {}),
    };
  }
  return {
    round: payload.round,
    roundsCompleted: sameRound
      ? previous!.roundsCompleted
      : Math.max(previous?.roundsCompleted ?? 0, payload.round - 1),
    progress,
  };
}

function PokemonPicker({
  options, language, value, usedIds, disabled, onValueChange, onSelect,
}: {
  options: PokemonOption[];
  language: Language;
  value: string;
  usedIds: Set<string>;
  disabled: boolean;
  onValueChange: (value: string) => void;
  onSelect: (pokemon: PokemonOption) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<PokemonFilters>(EMPTY_POKEMON_FILTERS);
  const inputRef = useRef<HTMLInputElement>(null);
  const [suggestionsPlacement, setSuggestionsPlacement] = useState<"above" | "below">("below");
  const [suggestionsMaxHeight, setSuggestionsMaxHeight] = useState(320);
  const showAll = value.trim() === "*";
  const activeFilterCount = [filters.generation, filters.type1, filters.evolutionStage, filters.habitat]
    .filter((entry) => entry !== "all").length + (filters.sortOrder === "alphabetical" ? 1 : 0);
  const generations = useMemo(() => [...new Set(options.map((pokemon) => pokemon.generation))].sort((a, b) => a - b), [options]);
  const types = useMemo(() => [...new Set(options.map((pokemon) => pokemon.type1))].sort(), [options]);
  const evolutionStages = useMemo(() => [...new Set(options.map((pokemon) => pokemon.evolutionStage))].sort((a, b) => a - b), [options]);
  const habitats = useMemo(() => [...new Set(options.map((pokemon) => pokemon.habitat))].sort(), [options]);
  const filtered = useMemo(
    () => filterPokemonOptions(options, value, usedIds, filters, language),
    [options, value, usedIds, filters, language],
  );
  const hasSearchOrFilter = Boolean(value.trim()) || hasActivePokemonFilters(filters) || filters.sortOrder === "alphabetical";

  useEffect(() => {
    setActive(0);
  }, [value, filters]);

  useEffect(() => {
    if (!open || filtered.length === 0) return;

    const updateSuggestionsPosition = () => {
      const pickerBounds = inputRef.current?.closest(".picker-wrap")?.getBoundingClientRect();
      if (!pickerBounds) return;
      const viewportPadding = 16;
      const dropdownGap = 8;
      const preferredHeight = Math.min(320, Math.floor(window.innerHeight * 0.42));
      const spaceBelow = Math.max(0, window.innerHeight - pickerBounds.bottom - viewportPadding - dropdownGap);
      const spaceAbove = Math.max(0, pickerBounds.top - viewportPadding - dropdownGap);
      const placeAbove = spaceBelow < preferredHeight && spaceAbove > spaceBelow;
      const availableSpace = placeAbove ? spaceAbove : spaceBelow;
      setSuggestionsPlacement(placeAbove ? "above" : "below");
      setSuggestionsMaxHeight(Math.max(96, Math.min(preferredHeight, Math.floor(availableSpace))));
    };

    updateSuggestionsPosition();
    window.addEventListener("resize", updateSuggestionsPosition);
    window.addEventListener("scroll", updateSuggestionsPosition, true);
    return () => {
      window.removeEventListener("resize", updateSuggestionsPosition);
      window.removeEventListener("scroll", updateSuggestionsPosition, true);
    };
  }, [open, filtered.length, filtersOpen]);

  const choose = (pokemon: PokemonOption) => {
    if (usedIds.has(pokemon.id)) return;
    onValueChange(pokemonName(pokemon, language));
    onSelect(pokemon);
    setOpen(false);
  };

  const moveActive = (direction: 1 | -1) => {
    if (!filtered.length) return;
    setActive((current) => (current + direction + filtered.length) % filtered.length);
  };

  const setFilter = <K extends keyof PokemonFilters>(key: K, nextValue: PokemonFilters[K]) => {
    setFilters((previous) => ({ ...previous, [key]: nextValue }));
    // A selected answer must not remain submittable after it is hidden by a filter.
    onValueChange(value);
    setOpen(false);
  };

  const translatedType = (type: string) => language === "ru" ? typeNamesRu[type] ?? type : type.charAt(0).toUpperCase() + type.slice(1);
  const translatedHabitat = (habitat: string) => language === "ru" ? habitatNamesRu[habitat] ?? habitat : habitatNamesEn[habitat] ?? habitat;
  const stageLabel = (stage: number) => language === "ru"
    ? stage === 1 ? "Базовая форма" : `${stage}-я стадия`
    : stage === 1 ? "Base form" : `Stage ${stage}`;

  return (
    <div className="picker-wrap">
      <div className={`picker-input ${open && filtered.length ? "picker-open" : ""}`}>
        <Search size={18} />
        <input
          ref={inputRef}
          value={value}
          disabled={disabled}
          placeholder={label(language, "Имя покемона… (* — все)", "Search Pokémon… (* — all)")}
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(event) => { onValueChange(event.target.value); setActive(0); setOpen(true); }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown" && filtered.length) { event.preventDefault(); moveActive(1); }
            if (event.key === "ArrowUp" && filtered.length) { event.preventDefault(); moveActive(-1); }
            if (event.key === "Enter" && open && filtered.length) {
              event.preventDefault();
              const selected = filtered[active] ?? filtered[0];
              if (selected) choose(selected);
            }
            if (event.key === "Escape") setOpen(false);
          }}
          aria-label={label(language, "Поиск покемона", "Search Pokémon")}
        />
        {value && <button className="clear-input" type="button" onClick={() => { onValueChange(""); setOpen(false); }} aria-label="Clear"><X size={15} /></button>}
        <button
          className={`picker-filter-toggle ${filtersOpen || activeFilterCount ? "picker-filter-toggle-active" : ""}`}
          type="button"
          onClick={() => { setFiltersOpen((current) => !current); setOpen(false); }}
          aria-label={label(language, "Фильтры и сортировка", "Filters and sorting")}
          aria-expanded={filtersOpen}
          title={label(language, "Фильтры и сортировка", "Filters and sorting")}
        >
          <SlidersHorizontal size={17} />
          {activeFilterCount > 0 && <span>{activeFilterCount}</span>}
        </button>
      </div>

      {filtersOpen && (
        <div className="pokemon-filter-panel">
          <label>
            <span>{label(language, "Поколение", "Generation")}</span>
            <select value={filters.generation} onChange={(event) => setFilter("generation", event.target.value)}>
              <option value="all">{label(language, "Все", "All")}</option>
              {generations.map((generation) => <option key={generation} value={generation}>{label(language, `Поколение ${generation}`, `Generation ${generation}`)}</option>)}
            </select>
          </label>
          <label>
            <span>{label(language, "Первый тип", "Primary type")}</span>
            <select value={filters.type1} onChange={(event) => setFilter("type1", event.target.value)}>
              <option value="all">{label(language, "Все типы", "All types")}</option>
              {types.map((type) => <option key={type} value={type}>{translatedType(type)}</option>)}
            </select>
          </label>
          <label>
            <span>{label(language, "Стадия эволюции", "Evolution stage")}</span>
            <select value={filters.evolutionStage} onChange={(event) => setFilter("evolutionStage", event.target.value)}>
              <option value="all">{label(language, "Все стадии", "All stages")}</option>
              {evolutionStages.map((stage) => <option key={stage} value={stage}>{stageLabel(stage)}</option>)}
            </select>
          </label>
          <label>
            <span>{label(language, "Среда обитания", "Habitat")}</span>
            <select value={filters.habitat} onChange={(event) => setFilter("habitat", event.target.value)}>
              <option value="all">{label(language, "Все среды", "All habitats")}</option>
              {habitats.map((habitat) => <option key={habitat} value={habitat}>{translatedHabitat(habitat)}</option>)}
            </select>
          </label>
          <label className="pokemon-filter-sort">
            <span>{label(language, "Сортировка", "Sort order")}</span>
            <select value={filters.sortOrder} onChange={(event) => setFilter("sortOrder", event.target.value as PokemonFilters["sortOrder"])}>
              <option value="pokedex">{label(language, "По поколению / Pokédex", "Generation / Pokédex order")}</option>
              <option value="alphabetical">{label(language, "По алфавиту", "Alphabetical")}</option>
            </select>
          </label>
          <button
            type="button"
            className="pokemon-filter-reset"
            onClick={() => { setFilters(EMPTY_POKEMON_FILTERS); onValueChange(value); setOpen(false); }}
            disabled={activeFilterCount === 0 && filters.sortOrder === "pokedex"}
          >
            {label(language, "Сбросить", "Reset")}
          </button>
        </div>
      )}

      {open && filtered.length > 0 && (
        <div
          className={`suggestions ${showAll ? "suggestions-all" : ""} ${suggestionsPlacement === "above" ? "suggestions-above" : ""}`}
          style={{ maxHeight: `${suggestionsMaxHeight}px` }}
          role="listbox"
        >
          {(showAll || !value.trim() && hasActivePokemonFilters(filters)) && <div className="suggestions-heading">{showAll ? label(language, "ВСЕ ПОКЕМОНЫ", "ALL POKÉMON") : label(language, "РЕЗУЛЬТАТЫ ФИЛЬТРАЦИИ", "FILTERED POKÉMON")} · <span className="numeric-text">{filtered.length}</span></div>}
          {filtered.map((pokemon, index) => (
            <button
              key={pokemon.id}
              type="button"
              role="option"
              aria-selected={index === active}
              className={`suggestion ${index === active ? "suggestion-active" : ""}`}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(pokemon)}
            >
              <img src={pokemon.iconUrl} alt="" />
              <span>{pokemonName(pokemon, language)}</span>
              <small className="numeric-text">#{String(pokemon.nationalDex).padStart(3, "0")}</small>
            </button>
          ))}
        </div>
      )}
      {open && hasSearchOrFilter && filtered.length === 0 && (
        <div className="suggestions suggestion-empty">{label(language, "Ничего не найдено", "No Pokémon found")}</div>
      )}
    </div>
  );
}
export default function GameApp() {
  const [save, setSave] = useState<SaveData>(emptySave);
  const [ready, setReady] = useState(false);
  const [options, setOptions] = useState<PokemonOption[]>([]);
  const [puzzles, setPuzzles] = useState<PuzzleResponse | null>(null);
  const [endless, setEndless] = useState<EndlessResponse | null>(null);
  const [gameType, setGameType] = useState<GameType>("daily");
  const [screen, setScreen] = useState<Screen>("home");
  const [activeMode, setActiveMode] = useState<GameMode>("classic");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [countdown, setCountdown] = useState("--:--:--");
  const [hintBusyLevel, setHintBusyLevel] = useState<1 | 2 | null>(null);
  const [importMessage, setImportMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [silhouetteImageError, setSilhouetteImageError] = useState(false);
  const [silhouetteReloadKey, setSilhouetteReloadKey] = useState(0);
  const [classicRevealPending, setClassicRevealPending] = useState(false);
  const [silhouetteRevealPending, setSilhouetteRevealPending] = useState(false);
  const [silhouetteRevealReady, setSilhouetteRevealReady] = useState(false);
  const [silhouetteRevealFallback, setSilhouetteRevealFallback] = useState(false);
  const [victoryModalOpen, setVictoryModalOpen] = useState(false);

  const language = save.language;
  const date = puzzles?.date ?? "";
  const round = endless?.round ?? save.endless?.round ?? 1;
  const dayProgress: Partial<Record<GameMode, ModeProgress>> = date ? (save.progress[date] ?? {}) : {};
  const endlessProgress: Partial<Record<GameMode, ModeProgress>> = save.endless?.round === endless?.round
    ? save.endless?.progress ?? {}
    : {};
  const activeProgress = gameType === "daily" ? dayProgress : endlessProgress;
  const progress = activeProgress[activeMode] ?? { attempts: [], solved: false };
  const completedCount = date ? MODES.filter((mode) => dayProgress[mode.id]?.solved).length : 0;
  const endlessCompletedCount = MODES.filter((mode) => endlessProgress[mode.id]?.solved).length;
  const totalAttempts = date ? MODES.reduce((total, mode) => total + (dayProgress[mode.id]?.attempts.length ?? 0), 0) : 0;
  const currentPuzzle = gameType === "daily" ? puzzles?.puzzles[activeMode] : endless?.puzzles[activeMode];
  const usedIds = useMemo(() => new Set(progress.attempts.map((attempt) => attempt.pokemonId)), [progress.attempts]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }, []);

  const loadPuzzles = useCallback(async (lang: Language) => {
    const response = await fetch(`/api/puzzle?language=${lang}`, { cache: "no-store" });
    if (!response.ok) throw new Error("puzzle-load");
    const payload = await response.json() as PuzzleResponse;
    setPuzzles(payload);
  }, []);

  const loadEndless = useCallback(async (lang: Language) => {
    const response = await fetch(`/api/endless?language=${lang}`, { cache: "no-store" });
    if (!response.ok) throw new Error("endless-load");
    const payload = await response.json() as EndlessResponse;
    setEndless(payload);
    setSave((previous) => ({
      ...previous,
      endless: restoreEndlessProgress(payload, options, previous.endless),
    }));
    return payload;
  }, [options]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(GAME_CONFIG.storageKey);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (isSaveData(parsed)) setSave({ ...emptySave(), ...parsed });
      }
    } catch { /* Corrupted local save is ignored without blocking the game. */ }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(GAME_CONFIG.storageKey, JSON.stringify(save));
  }, [ready, save]);

  useEffect(() => {
    let cancelled = false;
    setLoadError("");
    Promise.all([
      fetch("/api/pokemon", { cache: "no-store" }).then((response) => {
        if (!response.ok) throw new Error("catalog-load");
        return response.json() as Promise<{ pokemon: PokemonOption[] }>;
      }),
      fetch(`/api/puzzle?language=${language}`, { cache: "no-store" }).then((response) => {
        if (!response.ok) throw new Error("puzzle-load");
        return response.json() as Promise<PuzzleResponse>;
      }),
    ]).then(([catalog, daily]) => {
      if (cancelled) return;
      setOptions(catalog.pokemon);
      setPuzzles(daily);
      setLoadError("");
      if (!localStorage.getItem(GAME_CONFIG.storageKey)) {
        setSave((previous) => ({ ...previous, partialTypes: daily.partialTypesDefault }));
      }
    }).catch(() => {
      if (!cancelled) setLoadError(label(language, "Не удалось загрузить каталог Pokémon или ежедневные задания. Проверь подключение и настройки GitHub-источника данных.", "Could not load the Pokémon catalog or daily puzzles. Check your connection and GitHub data source settings."));
    });
    return () => { cancelled = true; };
  }, [language, showToast]);

  useEffect(() => {
    if (!ready || options.length === 0) return;
    void loadEndless(language).catch((error) => {
      console.warn("Endless mode is not available yet.", error);
    });
  }, [ready, language, options.length, loadEndless]);

  useEffect(() => {
    if (!puzzles?.nextResetAt) return;
    const update = () => {
      const remaining = Math.max(0, new Date(puzzles.nextResetAt).getTime() - Date.now());
      const hours = Math.floor(remaining / 3_600_000);
      const minutes = Math.floor((remaining % 3_600_000) / 60_000);
      const seconds = Math.floor((remaining % 60_000) / 1000);
      setCountdown(`${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`);
      if (remaining === 0) window.location.reload();
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [puzzles?.nextResetAt]);

  useEffect(() => {
    setQuery("");
    setSelectedId(null);
    setHintBusyLevel(null);
  }, [activeMode, date, gameType, round]);

  useEffect(() => {
    setSilhouetteImageError(false);
  }, [activeMode, date, gameType, round, progress.attempts.length]);

  useEffect(() => {
    if (!classicRevealPending || activeMode !== "classic" || screen !== "game") return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      setClassicRevealPending(false);
      setVictoryModalOpen(true);
    }, prefersReducedMotion ? 0 : CLASSIC_REVEAL_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [activeMode, classicRevealPending, screen]);

  useEffect(() => {
    if (!silhouetteRevealPending || !silhouetteRevealReady || activeMode !== "silhouette" || screen !== "game") return;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => {
      setSilhouetteRevealPending(false);
      setVictoryModalOpen(true);
    // Keep the modal slightly behind the CSS animation so the final colour frame
    // is painted before the victory dialog is shown.
    }, prefersReducedMotion ? 0 : SILHOUETTE_REVEAL_DURATION_MS + 120);
    return () => window.clearTimeout(timer);
  }, [activeMode, screen, silhouetteRevealPending, silhouetteRevealReady]);

  useEffect(() => {
    if (!victoryModalOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setVictoryModalOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [victoryModalOpen]);

  const changeLanguage = (next: Language) => setSave((previous) => ({ ...previous, language: next }));

  const resetRevealState = () => {
    setClassicRevealPending(false);
    setSilhouetteRevealPending(false);
    setSilhouetteRevealReady(false);
    setSilhouetteRevealFallback(false);
    setSilhouetteImageError(false);
    setVictoryModalOpen(false);
  };

  const openMode = (mode: GameMode) => {
    const alreadySolved = Boolean(date && save.progress[date]?.[mode]?.solved);
    setGameType("daily");
    setActiveMode(mode);
    resetRevealState();
    setVictoryModalOpen(alreadySolved);
    setScreen("game");
  };

  const openEndlessMenu = async () => {
    setGameType("endless");
    resetRevealState();
    try {
      if (!endless) await loadEndless(language);
      setScreen("endless-menu");
    } catch (error) {
      showToast(error instanceof Error ? error.message : label(language, "Не удалось загрузить бесконечный режим.", "Could not load endless mode."));
    }
  };

  const openEndlessMode = (mode: GameMode) => {
    setGameType("endless");
    setActiveMode(mode);
    resetRevealState();
    const solved = Boolean(save.endless?.round === endless?.round && save.endless?.progress[mode]?.solved);
    setVictoryModalOpen(solved);
    setScreen("game");
  };

  const nextEndlessRound = async () => {
    if (!endless || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/endless/next", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ round: endless.round, language }),
      });
      const payload = await response.json() as EndlessResponse & { error?: string; stale?: boolean };
      if (!response.ok) {
        if (payload.stale) await loadEndless(language);
        throw new Error(payload.error || "endless-next-failed");
      }
      setEndless(payload);
      setSave((previous) => ({
        ...previous,
        endless: {
          round: payload.round,
          roundsCompleted: (previous.endless?.roundsCompleted ?? 0) + 1,
          progress: {},
        },
      }));
      setActiveMode("classic");
      setQuery("");
      setSelectedId(null);
      setHintBusyLevel(null);
      resetRevealState();
      setScreen("endless-menu");
      showToast(label(language, "Новый раунд начался. Цели обновлены!", "A new round has started. New targets are ready!"));
    } catch (error) {
      showToast(error instanceof Error ? error.message : label(language, "Не удалось начать следующий раунд.", "Could not start the next round."));
    } finally {
      setBusy(false);
    }
  };

  const resetTodayForTesting = useCallback(async () => {
    if (!puzzles?.testResetEnabled || busy) return;
    const confirmed = window.confirm(label(
      language,
      "Сбросить весь прогресс сегодняшнего дня во всех режимах? Ответы останутся прежними.",
      "Reset today's progress in all modes? The daily answers will stay the same.",
    ));
    if (!confirmed) return;

    setBusy(true);
    try {
      const response = await fetch("/api/dev-reset", { method: "POST", cache: "no-store" });
      const result = await response.json() as { date?: string; error?: string };
      if (!response.ok) throw new Error(result.error || "reset-failed");
      const resetDate = result.date || date;
      setSave((previous) => {
        const progress = { ...previous.progress };
        delete progress[resetDate];
        return { ...previous, progress };
      });
      setGameType("daily");
      setActiveMode("classic");
      setClassicRevealPending(false);
      setSilhouetteRevealPending(false);
      setSilhouetteRevealReady(false);
      setVictoryModalOpen(false);
      setScreen("home");
      setQuery("");
      setSelectedId(null);
      setHintBusyLevel(null);
      await loadPuzzles(language);
      showToast(label(language, "Прогресс сегодняшнего дня сброшен.", "Today's progress has been reset."));
    } catch (error) {
      showToast(error instanceof Error ? error.message : label(language, "Не удалось сбросить прогресс.", "Could not reset progress."));
    } finally {
      setBusy(false);
    }
  }, [busy, date, language, loadPuzzles, puzzles?.testResetEnabled, showToast]);

  const submitGuess = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedId || busy || progress.solved) return;
    if (usedIds.has(selectedId)) {
      showToast(label(language, "Ты уже использовал этого покемона.", "You already tried that Pokémon."));
      return;
    }
    setBusy(true);
    try {
      const isDaily = gameType === "daily";
      const response = await fetch(isDaily ? "/api/guess" : "/api/endless/guess", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(isDaily
          ? { mode: activeMode, pokemonId: selectedId, puzzleDate: date, partialTypes: save.partialTypes }
          : { mode: activeMode, pokemonId: selectedId, round, partialTypes: save.partialTypes }),
      });
      const result = await response.json();
      if ((response.status === 409 || response.status === 403) && result.stale) {
        if (isDaily) await loadPuzzles(language);
        else await loadEndless(language);
        showToast(isDaily
          ? response.status === 409
            ? label(language, "Задания обновились. Загружен новый день.", "The daily puzzles have reset. The new day is ready.")
            : label(language, "Сессия обновлена. Повтори отправку ответа.", "Your session was refreshed. Submit your guess again.")
          : label(language, "Бесконечный раунд обновился. Загружено актуальное состояние.", "The endless round was refreshed."));
        return;
      }
      if (!response.ok) throw new Error(result.error || "guess-failed");

      const guessedPokemon = options.find((pokemon) => pokemon.id === selectedId);
      const attempt: AttemptRecord = {
        pokemonId: selectedId,
        correct: Boolean(result.correct),
        ...(guessedPokemon ? {
          pokemonSnapshot: {
            name: { ...guessedPokemon.name },
            iconUrl: guessedPokemon.iconUrl,
            nationalDex: guessedPokemon.nationalDex,
          },
        } : {}),
        ...(result.feedback ? { feedback: result.feedback as ClassicFeedback } : {}),
        at: Date.now(),
      };

      if (isDaily) {
        setSave((previous) => {
          const day = previous.progress[date] ?? {};
          const old = day[activeMode] ?? { attempts: [], solved: false };
          const updated: ModeProgress = {
            ...old,
            attempts: [...old.attempts, attempt],
            solved: Boolean(result.correct),
            startedAt: old.startedAt ?? Date.now(),
            ...(result.correct ? { completedAt: Date.now(), solution: result.solution } : {}),
          };
          const progressDays = { ...previous.progress, [date]: { ...day, [activeMode]: updated } };
          const keys = Object.keys(progressDays).sort();
          for (const stale of keys.slice(0, Math.max(0, keys.length - GAME_CONFIG.historyLimit))) delete progressDays[stale];
          return { ...previous, progress: progressDays };
        });
      } else {
        setSave((previous) => {
          const endlessSave = previous.endless?.round === round
            ? previous.endless
            : { round, roundsCompleted: previous.endless?.roundsCompleted ?? Math.max(0, round - 1), progress: {} };
          const old = endlessSave.progress[activeMode] ?? { attempts: [], solved: false };
          const updated: ModeProgress = {
            ...old,
            attempts: [...old.attempts, attempt],
            solved: Boolean(result.correct),
            startedAt: old.startedAt ?? Date.now(),
            ...(result.correct ? { completedAt: Date.now(), solution: result.solution } : {}),
          };
          return {
            ...previous,
            endless: {
              ...endlessSave,
              progress: { ...endlessSave.progress, [activeMode]: updated },
            },
          };
        });
      }

      setQuery("");
      setSelectedId(null);
      if (result.correct) {
        setClassicRevealPending(false);
        setSilhouetteRevealPending(activeMode === "silhouette");
        setSilhouetteRevealReady(false);
        setSilhouetteRevealFallback(false);
        if (activeMode === "classic") {
          setClassicRevealPending(true);
          setVictoryModalOpen(false);
        } else if (activeMode === "silhouette") {
          setVictoryModalOpen(false);
        } else {
          setVictoryModalOpen(true);
        }
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : label(language, "Ошибка проверки ответа.", "Could not check the guess."));
    } finally {
      setBusy(false);
    }
  };

  const shareResult = async () => {
    if (!puzzles) return;
    const text = makeShareText(puzzles.gameNumber, puzzles.date, dayProgress, language);
    try {
      await navigator.clipboard.writeText(text);
      showToast(label(language, "Результат скопирован.", "Result copied to clipboard."));
    } catch {
      showToast(label(language, "Не удалось скопировать результат.", "Could not copy the result."));
    }
  };

  const exportSave = () => {
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "pokedle-save.json";
    anchor.click();
    URL.revokeObjectURL(url);
    showToast(label(language, "Сохранение экспортировано.", "Save exported."));
  };

  const importSave = async (file?: File) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!isSaveData(parsed)) throw new Error("format");
      setSave({ ...emptySave(), ...parsed });
      setImportMessage(label(language, "Сохранение успешно импортировано.", "Save imported successfully."));
    } catch {
      setImportMessage(label(language, "Файл сохранения не распознан.", "This file is not a valid Pokedle save."));
    }
  };

  const stats = useMemo(() => {
    const completed = Object.values(save.progress).flatMap((day) => MODES.map((mode) => day[mode.id]).filter((entry): entry is ModeProgress => Boolean(entry?.solved)));
    const allAttempts = completed.reduce((sum, entry) => sum + entry.attempts.length, 0);
    const winsByMode = Object.fromEntries(MODES.map((mode) => [mode.id, Object.values(save.progress).filter((day) => day[mode.id]?.solved).length])) as Record<GameMode, number>;
    const firstTry = completed.filter((entry) => entry.attempts.length === 1).length;
    const streaks = getStreaks(save.progress, date);
    return { total: completed.length, average: completed.length ? (allAttempts / completed.length).toFixed(1) : "0.0", firstTry, winsByMode, ...streaks };
  }, [save.progress, date]);

  if (!ready || !puzzles || options.length === 0) {
    return (
      <main className="loading-screen" lang={language}>
        <img className="loading-logo" src="/assets/logo.png" alt="Pokedle" />
        <div className="loading-copy">{loadError || label(language, "Загружаем сегодняшний Pokédex…", "Loading today's Pokédex…")}</div>
        {loadError ? <button className="primary-button" onClick={() => window.location.reload()}>{label(language, "Повторить загрузку", "Retry loading")}</button> : <div className="loading-track"><span /></div>}
      </main>
    );
  }

  const modeProgress = progress;
  const activeModeMeta = MODES.find((mode) => mode.id === activeMode)!;
  const solvedAll = completedCount === 4;
  const endlessRoundComplete = endlessCompletedCount === 4;
  const solution = modeProgress.solution;
  const activeModeIndex = MODES.findIndex((mode) => mode.id === activeMode);
  const nextMode = [
    ...MODES.slice(activeModeIndex + 1),
    ...MODES.slice(0, activeModeIndex + 1),
  ].find((mode) => !activeProgress[mode.id]?.solved) ?? null;

  const revealHint = async (level: 1 | 2) => {
    const requiredAttempts = level === 1 ? 4 : 7;
    if (busy || hintBusyLevel !== null || modeProgress.solved || modeProgress.attempts.length < requiredAttempts) return;
    if ((modeProgress.hints ?? []).some((hint) => hint.level === level)) return;

    setHintBusyLevel(level);
    try {
      const params = new URLSearchParams(gameType === "daily"
        ? { date, mode: activeMode, level: String(level) }
        : { round: String(round), mode: activeMode, level: String(level) });
      const response = await fetch(`${gameType === "daily" ? "/api/hint" : "/api/endless/hint"}?${params.toString()}`, { cache: "no-store" });
      const payload = await response.json() as { hint?: ModeHint; error?: string };
      if (!response.ok || !payload.hint) throw new Error(payload.error || label(language, "Не удалось получить подсказку.", "Could not load the hint."));
      const revealed = payload.hint;
      setSave((previous) => {
        if (gameType === "daily") {
          const day = previous.progress[date] ?? {};
          const previousMode = day[activeMode] ?? { attempts: [], solved: false };
          const existingHints = previousMode.hints ?? [];
          if (existingHints.some((hint) => hint.level === level)) return previous;
          return {
            ...previous,
            progress: {
              ...previous.progress,
              [date]: {
                ...day,
                [activeMode]: { ...previousMode, hints: [...existingHints, revealed].sort((a, b) => a.level - b.level) },
              },
            },
          };
        }
        const endlessSave = previous.endless?.round === round
          ? previous.endless
          : { round, roundsCompleted: previous.endless?.roundsCompleted ?? Math.max(0, round - 1), progress: {} };
        const previousMode = endlessSave.progress[activeMode] ?? { attempts: [], solved: false };
        const existingHints = previousMode.hints ?? [];
        if (existingHints.some((hint) => hint.level === level)) return previous;
        return {
          ...previous,
          endless: {
            ...endlessSave,
            progress: {
              ...endlessSave.progress,
              [activeMode]: { ...previousMode, hints: [...existingHints, revealed].sort((a, b) => a.level - b.level) },
            },
          },
        };
      });
    } catch (error) {
      showToast(error instanceof Error ? error.message : label(language, "Не удалось получить подсказку.", "Could not load the hint."));
    } finally {
      setHintBusyLevel(null);
    }
  };

  return (
    <main className="app-shell" lang={language}>
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="topbar">
        <button className="brand" onClick={() => { setVictoryModalOpen(false); setClassicRevealPending(false); setSilhouetteRevealPending(false); setSilhouetteRevealReady(false); setGameType("daily"); setScreen("home"); }} aria-label="Pokedle home">
          <img className="brand-logo" src="/assets/logo.png" alt="Pokedle" />
        </button>
        <div className="top-actions">
          <button className={`icon-button ${screen === "stats" ? "icon-button-active" : ""}`} onClick={() => setScreen("stats")} title={label(language, "Статистика", "Statistics")}><BarChart3 size={18} /><span>{label(language, "Статистика", "Stats")}</span></button>
          <button className={`icon-button ${screen === "settings" ? "icon-button-active" : ""}`} onClick={() => setScreen("settings")} title={label(language, "Настройки", "Settings")}><Settings size={18} /><span>{label(language, "Настройки", "Settings")}</span></button>
          <button className="language-switch" onClick={() => changeLanguage(language === "ru" ? "en" : "ru")} title="Change language"><Globe2 size={16} /><span>{language.toUpperCase()}</span></button>
        </div>
      </header>

      {screen === "home" && (
        <HomeScreen
          language={language}
          gameNumber={puzzles.gameNumber}
          countdown={countdown}
          completedCount={completedCount}
          solvedAll={solvedAll}
          dayProgress={dayProgress}
          totalAttempts={totalAttempts}
          currentStreak={stats.current}
          endlessRound={round}
          endlessCompletedCount={endlessCompletedCount}
          onOpenMode={openMode}
          onOpenEndless={() => { void openEndlessMenu(); }}
          onShare={shareResult}
        />
      )}

      {screen === "endless-menu" && endless && (
        <EndlessScreen
          language={language}
          round={endless.round}
          roundsCompleted={save.endless?.roundsCompleted ?? 0}
          progress={endlessProgress}
          busy={busy}
          onOpenMode={openEndlessMode}
          onNextRound={() => { void nextEndlessRound(); }}
          onHome={() => { setGameType("daily"); setScreen("home"); }}
        />
      )}

      {screen === "game" && (
        <section className="game-view">
          <button className="back-link" onClick={() => { setVictoryModalOpen(false); setClassicRevealPending(false); setSilhouetteRevealPending(false); setSilhouetteRevealReady(false); setScreen(gameType === "daily" ? "home" : "endless-menu"); }}><ArrowLeft size={17} /> {gameType === "daily" ? label(language, "Все режимы", "All modes") : label(language, "К выбору режимов", "Choose a mode")}</button>
          <div className="game-heading">
            <div><span className="eyebrow">{gameType === "daily" ? label(language, "ЕЖЕДНЕВНОЕ ИСПЫТАНИЕ", "DAILY CHALLENGE") : label(language, "БЕСКОНЕЧНЫЙ РЕЖИМ", "ENDLESS MODE")} · <span className="numeric-text">#{String(gameType === "daily" ? puzzles.gameNumber : round).padStart(3, "0")}</span></span><h1>{activeModeMeta.title}<span className={`heading-bullet bullet-${activeModeMeta.accent}`} /></h1><p>{activeModeMeta.description[language]}</p></div>
            <div className="attempt-counter"><span>{label(language, "ПОПЫТКИ", "GUESSES")}</span><b className="numeric-text">{modeProgress.attempts.length.toString().padStart(2, "0")}</b></div>
          </div>
          <div className="game-panel">
            <div className="game-panel-top"><span className="panel-tag"><Sparkles size={14} /> {gameType === "daily" ? label(language, "ЗАГАДКА ДНЯ", "TODAY'S MYSTERY") : label(language, "ЗАГАДКА РАУНДА", "ROUND MYSTERY")}</span><span className="panel-date numeric-text">{gameType === "daily" ? date : `ROUND ${String(round).padStart(3, "0")}`}</span></div>

            {activeMode === "classic" && <>
              <div className="classic-instructions"><span className="instruction-symbol">◈</span><div><b>{label(language, "Найди покемона по характеристикам", "Find the Pokémon by its attributes")}</b><small>{label(language, "Сравнивай два типа, среду, цвета, стадию, рост, вес и поколение.", "Compare both types, habitat, colours, evolution stage, size and generation.")}</small></div></div>
              {!modeProgress.solved && <HintControls language={language} attempts={modeProgress.attempts.length} hints={modeProgress.hints ?? []} busyLevel={hintBusyLevel} onReveal={revealHint} />}
            </>}
            {activeMode === "card" && (
              <div className="visual-clue-area">
                <div className="clue-label">{label(language, "КАРТА ПОКЕМОНА TCG", "POKÉMON TCG CARD")}</div>
                <div className={`tcg-card ${modeProgress.solved ? "tcg-revealed" : ""}`}>
                  <img
                    src={currentPuzzle?.cardImageUrl}
                    alt={label(language, "Настоящая карточка Pokémon TCG", "Authentic Pokémon TCG card")}
                    style={{ filter: `blur(${modeProgress.solved ? 0 : Math.max(0, 12 - modeProgress.attempts.length * 1.2)}px)` }}
                    draggable={false}
                    decoding="async"
                  />
                </div>
                <p className="clue-caption">{label(language, "Каждая неверная попытка делает изображение чётче.", "Every incorrect guess makes the image clearer.")}</p>
              </div>
            )}
            {activeMode === "card" && !modeProgress.solved && <HintControls language={language} attempts={modeProgress.attempts.length} hints={modeProgress.hints ?? []} busyLevel={hintBusyLevel} onReveal={revealHint} />}
            {activeMode === "description" && (
              <div className="description-clue">
                <div className="quote-mark">“</div><div className="description-kicker">{!currentPuzzle?.clueAvailable ? label(language, "ФАКТ ПОКА НЕ ДОБАВЛЕН", "FACT NOT AVAILABLE") : currentPuzzle?.clueLanguage === "en" ? (language === "ru" ? "ФАКТ О ПОКЕМОНЕ · EN" : "POKÉMON FACT · EN") : (language === "ru" ? "ФАКТ О ПОКЕМОНЕ · RU" : "POKÉMON FACT · RU")}</div><blockquote>{currentPuzzle?.clue}</blockquote><div className="description-foot"><span>DEX ARCHIVE</span><span>ENTRY / UNKNOWN</span></div>
              </div>
            )}
            {activeMode === "description" && !modeProgress.solved && <HintControls language={language} attempts={modeProgress.attempts.length} hints={modeProgress.hints ?? []} busyLevel={hintBusyLevel} onReveal={revealHint} />}
            {activeMode === "silhouette" && (
              <div className="visual-clue-area silhouette-area">
                <div className="clue-label">{label(language, "НЕИЗВЕСТНЫЙ СИЛУЭТ", "UNKNOWN SILHOUETTE")}</div>
                <div className={`silhouette-window ${silhouetteRevealPending ? (silhouetteRevealReady ? "silhouette-victory-reveal" : "silhouette-awaiting-reveal") : modeProgress.solved ? "silhouette-revealed" : ""}`} onContextMenu={(event) => event.preventDefault()}>
                  {!silhouetteImageError && (
                    <img
                      key={`${gameType}-${gameType === "daily" ? date : round}-${modeProgress.attempts.length}-${silhouetteReloadKey}`}
                      className="silhouette-base-image"
                      src={`${currentPuzzle?.silhouetteImageUrl}&refresh=${modeProgress.attempts.length}-${silhouetteReloadKey}`}
                      alt={label(language, "Фрагмент силуэта загаданного покемона", "Revealed part of the mystery Pokémon silhouette")}
                      draggable={false}
                      onLoad={() => setSilhouetteImageError(false)}
                      onError={() => setSilhouetteImageError(true)}
                      onDragStart={(event) => event.preventDefault()}
                      onContextMenu={(event) => event.preventDefault()}
                      style={{ userSelect: "none" }}
                    />
                  )}
                  {silhouetteImageError && !silhouetteRevealPending && (
                    <div className="silhouette-load-error" role="status">
                      <span>{label(language, "Не удалось загрузить силуэт", "The silhouette could not be loaded")}</span>
                      <button type="button" className="secondary-button" onClick={() => {
                        setSilhouetteImageError(false);
                        setSilhouetteReloadKey((key) => key + 1);
                      }}>{label(language, "Повторить", "Retry")}</button>
                    </div>
                  )}
                  {modeProgress.solved && solution && (
                    <img
                      key={`${gameType}-${gameType === "daily" ? date : round}-${solution.id}-${silhouetteRevealFallback ? "fallback" : "matched"}`}
                      className="silhouette-reveal-artwork"
                      src={silhouetteRevealFallback
                        ? solution.artworkUrl
                        : gameType === "daily"
                          ? `/api/clue-image?mode=silhouette-reveal&date=${encodeURIComponent(date)}`
                          : `/api/clue-image?mode=endless-silhouette-reveal&round=${round}`}
                      alt={solution.name[language]}
                      draggable={false}
                      onLoad={() => setSilhouetteRevealReady(true)}
                      onError={() => {
                        if (!silhouetteRevealFallback) {
                          setSilhouetteRevealReady(false);
                          setSilhouetteRevealFallback(true);
                        } else {
                          setSilhouetteRevealReady(true);
                        }
                      }}
                      onDragStart={(event) => event.preventDefault()}
                      onContextMenu={(event) => event.preventDefault()}
                    />
                  )}
                </div>
                <p className="clue-caption">{label(language, "Световые лучи всегда исходят из центра полного силуэта. По их направлению можно определить положение открытого фрагмента.", "The light rays always originate from the centre of the full silhouette. Their direction shows where the revealed fragment is located.")}</p>
              </div>
            )}
            {activeMode === "silhouette" && !modeProgress.solved && <HintControls language={language} attempts={modeProgress.attempts.length} hints={modeProgress.hints ?? []} busyLevel={hintBusyLevel} onReveal={revealHint} />}

            {modeProgress.solved && solution && !classicRevealPending && !silhouetteRevealPending && !victoryModalOpen && (
              <div className="solved-answer-card">
                <img src={solution.artworkUrl} alt={solution.name[language]} />
                <div>
                  <strong>{solution.name[language]}</strong>
                  <small><span className="numeric-text">#{String(solution.nationalDex).padStart(3, "0")}</span> · <span className="numeric-text">{modeProgress.attempts.length}</span> {label(language, "попыток", "guesses")} · {label(language, "ПОКЕМОН НАЙДЕН", "POKÉMON FOUND")}</small>
                </div>
              </div>
            )}
            {!modeProgress.solved && (
              <>
                <form className="guess-form" onSubmit={submitGuess}>
                  <PokemonPicker options={options} language={language} value={query} usedIds={usedIds} disabled={busy} onValueChange={(value) => { setQuery(value); setSelectedId(null); }} onSelect={(pokemon) => setSelectedId(pokemon.id)} />
                  <button className="primary-button guess-submit" disabled={busy || !selectedId}>{busy ? <RefreshCw size={17} className="spin" /> : <>{label(language, "Проверить", "Guess")} <ChevronRight size={18} /></>}</button>
                </form>
                {activeMode !== "classic" && modeProgress.attempts.length > 0 && <div className="attempt-history-note">{label(language, "Уже использовано", "Already tried")}: <span className="numeric-text">{modeProgress.attempts.length}</span> / <span className="numeric-text">{options.length}</span></div>}
              </>
            )}

            {activeMode !== "classic" && modeProgress.attempts.length > 0 && (
              <section className={`guess-history ${activeMode === "silhouette" ? "guess-history-silhouette" : activeMode === "card" || activeMode === "description" ? "guess-history-single-column" : ""}`} aria-label={label(language, "Попробованные покемоны", "Pokémon already tried")}>
                <div className="guess-history-heading">
                  <strong>{label(language, "ТВОИ ПОПЫТКИ", "YOUR GUESSES")}</strong>
                  <span className="numeric-text">{modeProgress.attempts.length}</span>
                </div>
                <div className="guess-history-list">
                  {modeProgress.attempts.map((attempt, index) => {
                    const pokemon = options.find((entry) => entry.id === attempt.pokemonId);
                    const name = attempt.pokemonSnapshot?.name?.[language] || (pokemon ? pokemonName(pokemon, language) : `#${attempt.pokemonId}`);
                    const iconUrl = attempt.pokemonSnapshot?.iconUrl || pokemon?.iconUrl;
                    const nationalDex = attempt.pokemonSnapshot?.nationalDex ?? pokemon?.nationalDex;
                    return (
                      <div className={`guess-history-item ${attempt.correct ? "guess-history-correct" : "guess-history-wrong"}`} key={`${attempt.pokemonId}-${attempt.at}-${index}`}>
                        <span className="guess-history-number numeric-text">{String(index + 1).padStart(2, "0")}</span>
                        {iconUrl ? <img src={iconUrl} alt="" draggable={false} /> : <span className="guess-history-placeholder">?</span>}
                        <span className="guess-history-name-wrap">
                          <strong className="guess-history-name">{name}</strong>
                          {typeof nationalDex === "number" && <small className="guess-history-dex numeric-text">#{String(nationalDex).padStart(3, "0")}</small>}
                        </span>
                        <span className="guess-history-status">{attempt.correct ? label(language, "Угадано", "Correct") : label(language, "Мимо", "Miss")}</span>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}


            {activeMode === "classic" && modeProgress.attempts.length > 0 && (
              <div className="classic-results">
                <div className="results-heading"><span>{label(language, "ТВОИ ПОПЫТКИ", "YOUR GUESSES")}</span><small>{label(language, "Зелёный — совпадение · Оранжевый — частично · Стрелка — направление", "Green — match · Amber — partial · Arrow — direction")}</small></div>
                <div className="classic-table-scroll">
                  <div className="classic-row classic-row-head">
                    <span aria-hidden="true" />
                    <span>{label(language, "ПОКЕМОН", "POKÉMON")}</span>
                    <span>{label(language, "ТИП 1", "TYPE 1")}</span>
                    <span>{label(language, "ТИП 2", "TYPE 2")}</span>
                    <span>{label(language, "СРЕДА", "HABITAT")}</span>
                    <span>{label(language, "ЦВЕТА", "COLORS")}</span>
                    <span>{label(language, "СТАДИЯ", "STAGE")}</span>
                    <span>{label(language, "РОСТ", "HEIGHT")}</span>
                    <span>{label(language, "ВЕС", "WEIGHT")}</span>
                    <span>{label(language, "ПОКОЛЕНИЕ", "GENERATION")}</span>
                  </div>
                  {modeProgress.attempts.slice().reverse().map((attempt) => {
                    const feedback = attempt.feedback;
                    if (!feedback) return null;
                    const cells = getClassicDisplayFields(feedback);
                    return (
                      <div className="classic-row classic-feedback-row" key={`${attempt.pokemonId}-${attempt.at}`}>
                        <div className="classic-icon-cell classic-reveal-cell" style={{ animationDelay: "0ms" }}>
                          <img src={`/api/pokemon-image?id=${feedback.pokemon.id}&kind=icon`} alt="" draggable={false} />
                        </div>
                        <div className="guess-name classic-reveal-cell" style={{ animationDelay: `${CLASSIC_COLUMN_STAGGER_MS}ms` }}>
                          <span>{feedback.pokemon.name[language]}</span>
                        </div>
                        {cells.map((cell, cellIndex) => (
                          <div
                            className={`feedback-cell cell-${cell.state} classic-reveal-cell ${["STAGE", "HEIGHT", "WEIGHT", "GENERATION"].includes(cell.label) ? "numeric-text" : ""}`}
                            key={`${cell.label}-${cellIndex}`}
                            data-label={classicFieldLabel(cell.label, language)}
                            style={{ animationDelay: `${(cellIndex + 2) * CLASSIC_COLUMN_STAGGER_MS}ms` }}
                            title={`${cell.label}: ${translateFeedbackValue(cell.label, cell.value, language)}`}
                          >
                            <span>{translateFeedbackValue(cell.label, cell.value, language)}</span>
                            {cell.direction === "up" && <ArrowUp size={13} />}
                            {cell.direction === "down" && <ArrowDown size={13} />}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <div className="game-footer-note"><span className="tiny-lock">◈</span>{label(language, "Без лимита попыток · прогресс сохраняется автоматически", "Unlimited guesses · progress is saved automatically")}</div>
        </section>
      )}

      {screen === "stats" && (
        <StatsScreen
          language={language}
          stats={stats}
          progress={save.progress}
          onHome={() => { setGameType("daily"); setScreen("home"); }}
        />
      )}

      {screen === "settings" && (
        <SettingsScreen
          language={language}
          partialTypes={save.partialTypes}
          importMessage={importMessage}
          testResetEnabled={Boolean(puzzles?.testResetEnabled)}
          testResetBusy={busy}
          manualCardEditEnabled={Boolean(puzzles?.manualCardEditEnabled)}
          manualCardEditRequiresToken={Boolean(puzzles?.manualCardEditRequiresToken)}
          pokemonOptions={options}
          onManualCardAdded={() => {
            void Promise.all([
              loadPuzzles(language),
              fetch("/api/pokemon", { cache: "no-store" }).then(async (response) => {
                if (!response.ok) throw new Error("catalog-refresh");
                const catalog = await response.json() as { pokemon: PokemonOption[] };
                setOptions(catalog.pokemon);
              }),
            ]).catch(() => showToast(label(language, "Карточка сохранена, но данные интерфейса не удалось обновить.", "Card saved, but the interface data could not be refreshed.")));
          }}
          onTestReset={() => { void resetTodayForTesting(); }}
          onHome={() => { setGameType("daily"); setScreen("home"); }}
          onLanguage={changeLanguage}
          onTogglePartial={() => setSave((previous) => ({ ...previous, partialTypes: !previous.partialTypes }))}
          onExport={exportSave}
          onImport={(file) => { void importSave(file); }}
        />
      )}

      {screen === "game" && victoryModalOpen && modeProgress.solved && solution && (
        <div
          className="victory-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setVictoryModalOpen(false);
          }}
        >
          <section className="victory-modal" role="dialog" aria-modal="true" aria-labelledby="victory-modal-title">
            <button
              type="button"
              className="victory-modal-close"
              onClick={() => setVictoryModalOpen(false)}
              aria-label={label(language, "Закрыть", "Close")}
            >
              <X size={21} />
            </button>
            <div className="victory-check"><Check size={26} /></div>
            <div className="victory-modal-art"><img src={solution.artworkUrl} alt={solution.name[language]} /></div>
            <span className="victory-modal-kicker">{label(language, "ПОБЕДА! ПОКЕМОН НАЙДЕН", "VICTORY! POKÉMON FOUND")}</span>
            <h2 id="victory-modal-title">{solution.name[language]}</h2>
            <p>
              <span className="numeric-text">#{String(solution.nationalDex).padStart(3, "0")}</span>
              {" · "}<span className="numeric-text">{modeProgress.attempts.length}</span> {label(language, "попыток", "guesses")}
              {" · "}<span className="numeric-text">{formatDuration((modeProgress.completedAt ?? Date.now()) - (modeProgress.startedAt ?? Date.now()), language)}</span>
            </p>
            <div className="victory-modal-actions">
              <button
                className="primary-button"
                disabled={gameType === "daily" ? !nextMode : !nextMode && !endlessRoundComplete}
                onClick={() => {
                  setVictoryModalOpen(false);
                  setClassicRevealPending(false);
                  setSilhouetteRevealPending(false);
                  setSilhouetteRevealReady(false);
                  if (nextMode) {
                    setActiveMode(nextMode.id);
                    setScreen("game");
                  } else if (gameType === "endless" && endlessRoundComplete) {
                    void nextEndlessRound();
                  }
                }}
              >
                {nextMode
                  ? <>{label(language, "Следующий режим", "Next mode")}: {nextMode.title} <ChevronRight size={17} /></>
                  : gameType === "endless"
                    ? <>{label(language, "Следующий раунд", "Next round")} <ChevronRight size={17} /></>
                    : label(language, "Все режимы пройдены", "All modes cleared")}
              </button>
              <button
                className="secondary-button"
                onClick={() => {
                  setVictoryModalOpen(false);
                  setClassicRevealPending(false);
                  setSilhouetteRevealPending(false);
                  setSilhouetteRevealReady(false);
                  setScreen(gameType === "daily" ? "home" : "endless-menu");
                }}
              >
                {gameType === "daily" ? label(language, "На главную", "Back to home") : label(language, "К выбору режимов", "Choose a mode")}
              </button>
            </div>
          </section>
        </div>
      )}

      <footer className="site-footer"><span>POKEDLE © {new Date().getFullYear()}</span><span>{label(language, "Сделано для любителей Pokédex", "Made for Pokédex enthusiasts")}</span><span>UNOFFICIAL FAN PROJECT</span></footer>
      {toast && <div className="toast-message"><InfoIcon />{toast}</div>}
    </main>
  );
}

function InfoIcon() { return <span className="toast-dot"><Check size={13} /></span>; }
