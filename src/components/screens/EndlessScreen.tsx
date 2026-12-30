import { ArrowLeft, ChevronRight, Infinity as InfinityIcon, RefreshCw, Trophy } from "lucide-react";
import { MODES } from "@/config/game";
import type { GameMode, Language, ModeProgress } from "@/types/pokemon";

const t = (language: Language, ru: string, en: string) => language === "ru" ? ru : en;

export default function EndlessScreen({
  language, round, roundsCompleted, progress, busy, onOpenMode, onNextRound, onHome,
}: {
  language: Language;
  round: number;
  roundsCompleted: number;
  progress: Partial<Record<GameMode, ModeProgress>>;
  busy: boolean;
  onOpenMode: (mode: GameMode) => void;
  onNextRound: () => void;
  onHome: () => void;
}) {
  const completedCount = MODES.filter((mode) => progress[mode.id]?.solved).length;
  const roundComplete = completedCount === MODES.length;

  return (
    <section className="subpage endless-menu">
      <button className="back-link" onClick={onHome}><ArrowLeft size={17} /> {t(language, "На главную", "Back home")}</button>
      <div className="subpage-heading">
        <span className="eyebrow"><InfinityIcon size={15} /> {t(language, "БЕСКОНЕЧНЫЙ РЕЖИМ", "ENDLESS MODE")}</span>
        <h1>{t(language, "Продолжай охоту", "Keep hunting")}</h1>
        <p>{t(language, "Четыре режима, четыре новых цели в каждом раунде. После завершения всех режимов откроется следующий набор покемонов.", "Four modes, four new targets in every round. Clear all modes to unlock the next set of Pokémon.")}</p>
      </div>

      <div className="endless-progress-card">
        <div className="endless-progress-top">
          <span>{t(language, "ТЕКУЩИЙ РАУНД", "CURRENT ROUND")}</span>
          <strong className="numeric-text">#{String(round).padStart(3, "0")}</strong>
        </div>
        <div className="progress-track"><span style={{ width: `${completedCount * 25}%` }} /></div>
        <div className="endless-progress-bottom">
          <span>{t(language, "РЕЖИМОВ ЗАВЕРШЕНО", "MODES CLEARED")}</span>
          <b className="numeric-text">{completedCount} / 4</b>
          <span>{t(language, "Завершено раундов", "Rounds completed")}: <b className="numeric-text">{roundsCompleted}</b></span>
        </div>
      </div>

      <div className="mode-grid endless-mode-grid">
        {MODES.map((mode, index) => {
          const state = progress[mode.id];
          const solved = Boolean(state?.solved);
          const attempts = state?.attempts.length ?? 0;
          return (
            <button
              key={mode.id}
              className={`mode-card mode-${mode.accent} ${solved ? "mode-solved" : ""}`}
              onClick={() => onOpenMode(mode.id)}
            >
              <span className="mode-icon" aria-hidden="true">{mode.icon}</span>
              <span className="mode-card-body">
                <span className="mode-title-row"><strong>{mode.title}</strong><span className="mode-number numeric-text">0{index + 1}</span></span>
                <span className="mode-description">{mode.description[language]}</span>
                <span className="mode-card-bottom">
                  <span className={`status-dot ${solved ? "status-done" : attempts ? "status-live" : ""}`} />
                  <span className="mode-status">{solved ? t(language, "РАЗГАДАНО", "SOLVED") : attempts ? t(language, "В ПРОЦЕССЕ", "IN PROGRESS") : t(language, "НАЧАТЬ ИГРУ", "PLAY NOW")}</span>
                  {attempts > 0 && <span className="mode-result numeric-text">{attempts} {t(language, "поп.", "tries")}</span>}
                </span>
              </span>
              <span className="mode-arrow"><ChevronRight size={22} /></span>
            </button>
          );
        })}
      </div>

      {roundComplete ? (
        <div className="all-done-banner endless-complete-banner">
          <Trophy size={20} />
          <span>{t(language, "Все четыре режима завершены! Следующий раунд готов.", "All four modes cleared! The next round is ready.")}</span>
          <button disabled={busy} onClick={onNextRound}>{busy ? <RefreshCw size={15} className="spin" /> : t(language, "Следующий раунд", "Next round")}</button>
        </div>
      ) : (
        <p className="endless-footnote">{t(language, "Цели текущего раунда сохраняются, даже если закрыть страницу.", "Your current round is saved even when you leave the page.")}</p>
      )}
    </section>
  );
}
