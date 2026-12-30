import { Clock3, Copy, Flame, Target, Trophy, ChevronRight, Infinity as InfinityIcon } from "lucide-react";
import { MODES } from "@/config/game";
import type { GameMode, Language, ModeProgress } from "@/types/pokemon";

const t = (language: Language, ru: string, en: string) => language === "ru" ? ru : en;

export default function HomeScreen({
  language, gameNumber, countdown, completedCount, solvedAll, dayProgress, totalAttempts, currentStreak, endlessRound, endlessCompletedCount, onOpenMode, onOpenEndless, onShare,
}: {
  language: Language;
  gameNumber: number;
  countdown: string;
  completedCount: number;
  solvedAll: boolean;
  dayProgress: Partial<Record<GameMode, ModeProgress>>;
  totalAttempts: number;
  currentStreak: number;
  endlessRound: number;
  endlessCompletedCount: number;
  onOpenMode: (mode: GameMode) => void;
  onOpenEndless: () => void;
  onShare: () => void;
}) {
  return (
    <>
      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><span className="live-dot" /> {t(language, "ЕЖЕДНЕВНЫЙ ВЫПУСК", "DAILY EDITION")}</div>
          <h1>{t(language, "Ежедневно угадывай покемона!", "Guess a Pokémon every day!")}</h1>
          <p>{t(language, "Четыре режима. Четыре загадки. Начни свою охоту!", "Four modes. Four mysteries. Start your hunt!")}</p>
          <div className="hero-meta">
            <div className="day-pill"><span className="day-spark">✦</span><span>{t(language, "ВЫПУСК", "EDITION")} <b className="numeric-text">#{String(gameNumber).padStart(3, "0")}</b></span></div>
            <div className="reset-timer"><Clock3 size={16} /><span>{t(language, "НОВЫЕ ЗАГАДКИ ЧЕРЕЗ · МСК", "NEW PUZZLES IN · MSK")}</span><b className="numeric-text">{countdown}</b></div>
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="orbit orbit-a" /><div className="orbit orbit-b" />
          <div className="hero-sigil"><span>?</span><i className="sigil-star star-a">✦</i><i className="sigil-star star-b">✧</i></div>
          <div className="float-chip chip-a">DEX</div><div className="float-chip chip-b">POKÉMON</div>
        </div>
      </section>

      <section className="progress-overview" aria-label={t(language, "Прогресс дня", "Daily progress")}>
        <div className="progress-copy"><span>{t(language, "СЕГОДНЯ РЕШЕНО", "SOLVED TODAY")}</span><strong className="numeric-text">{completedCount}<small> / 4</small></strong></div>
        <div className="progress-track"><span style={{ width: `${completedCount * 25}%` }} /></div>
        <div className="progress-label">{solvedAll ? t(language, "Все загадки разгаданы!", "Every mystery solved!") : t(language, "Каждый режим — новая загадка", "Every mode is a new mystery")}</div>
      </section>

      <section className="mode-section">
        <div className="section-heading">
          <div><span className="eyebrow">CHOOSE YOUR GAME</span><h2>{t(language, "Выбери режим", "Pick a mode")}</h2></div>
          <div className="section-note">{t(language, "4 загадки на сегодня", "4 puzzles today")} <span>✦</span></div>
        </div>
        <div className="mode-grid">
          {MODES.map((mode, index) => {
            const modeState = dayProgress[mode.id];
            const isSolved = Boolean(modeState?.solved);
            const tries = modeState?.attempts.length ?? 0;
            return (
              <button key={mode.id} className={`mode-card mode-${mode.accent} ${isSolved ? "mode-solved" : ""}`} onClick={() => onOpenMode(mode.id)}>
                <span className="mode-icon" aria-hidden="true">{mode.icon}</span>
                <span className="mode-card-body">
                  <span className="mode-title-row"><strong>{mode.title}</strong><span className="mode-number numeric-text">0{index + 1}</span></span>
                  <span className="mode-description">{mode.description[language]}</span>
                  <span className="mode-card-bottom">
                    <span className={`status-dot ${isSolved ? "status-done" : tries ? "status-live" : ""}`} />
                    <span className="mode-status">{isSolved ? t(language, "РАЗГАДАНО", "SOLVED") : tries ? t(language, "В ПРОЦЕССЕ", "IN PROGRESS") : t(language, "НАЧАТЬ ИГРУ", "PLAY NOW")}</span>
                    {isSolved && <span className="mode-result numeric-text">{tries} {t(language, "поп.", "tries")}</span>}
                  </span>
                </span>
                <span className="mode-arrow"><ChevronRight size={22} /></span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="endless-entry-card">
        <div className="endless-entry-copy">
          <span className="eyebrow"><InfinityIcon size={15} /> {t(language, "БЕСКОНЕЧНЫЙ РЕЖИМ", "ENDLESS MODE")}</span>
          <h2>{t(language, "Охота без конца", "The hunt never ends")}</h2>
          <p>{t(language, "Угадывай покемонов в четырёх режимах. Заверши раунд и получи новые цели.", "Guess Pokémon in all four modes. Clear a round to get a new set of targets.")}</p>
        </div>
        <div className="endless-entry-meta">
          <span>{t(language, "РАУНД", "ROUND")} <b className="numeric-text">#{String(endlessRound).padStart(3, "0")}</b></span>
          <span>{t(language, "ГОТОВО", "CLEARED")} <b className="numeric-text">{endlessCompletedCount}/4</b></span>
        </div>
        <button className="primary-button endless-entry-button" onClick={onOpenEndless}>{t(language, "Играть бесконечно", "Play endless")} <ChevronRight size={17} /></button>
      </section>

      <section className="bottom-strip">
        <div className="bottom-strip-title">{t(language, "ТВОЯ ОХОТА СЕГОДНЯ", "YOUR HUNT TODAY")}</div>
        <div className="bottom-stats-row">
          <div className="bottom-stat"><span className="strip-icon"><Target size={20} /></span><div><b className="numeric-text">{totalAttempts}</b><small>{t(language, "ПОПЫТОК", "GUESSES")}</small></div></div>
          <div className="strip-divider" />
          <div className="bottom-stat"><span className="strip-icon streak-icon"><Flame size={20} /></span><div><b className="numeric-text">{currentStreak}</b><small>{t(language, "ДНЕЙ СЕРИИ", "DAY STREAK")}</small></div></div>
        </div>
        <button className="share-button" onClick={onShare}><Copy size={17} /> {t(language, "Скопировать результат", "Copy result")}</button>
      </section>

      {solvedAll && <div className="all-done-banner"><Trophy size={20} /><span>{t(language, "Все четыре задания дня выполнены! До встречи завтра.", "All four daily challenges cleared! See you tomorrow.")}</span><button onClick={onShare}>{t(language, "Поделиться", "Share")}</button></div>}
    </>
  );
}
