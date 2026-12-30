import { ArrowLeft, Check, Flame, Sparkles, Target, Trophy } from "lucide-react";
import { MODES } from "@/config/game";
import type { GameMode, Language, SaveData } from "@/types/pokemon";

const t = (language: Language, ru: string, en: string) => language === "ru" ? ru : en;
export interface StatsSummary {
  total: number;
  average: string;
  firstTry: number;
  winsByMode: Record<GameMode, number>;
  best: number;
  current: number;
  completedDays: number;
}

export default function StatsScreen({ language, stats, progress, onHome }: {
  language: Language;
  stats: StatsSummary;
  progress: SaveData["progress"];
  onHome: () => void;
}) {
  return (
    <section className="subpage">
      <button className="back-link" onClick={onHome}><ArrowLeft size={17} /> {t(language, "На главную", "Back home")}</button>
      <div className="subpage-heading"><span className="eyebrow">YOUR DEX RECORD</span><h1>{t(language, "Статистика", "Statistics")}</h1><p>{t(language, "Твоя история ежедневных испытаний.", "Your daily challenge history.")}</p></div>
      <div className="stat-grid">
        <div className="stat-card stat-large"><span><Trophy size={18} /></span><strong>{stats.total}</strong><small>{t(language, "РЕШЁННЫХ ЗАДАНИЙ", "PUZZLES SOLVED")}</small></div>
        <div className="stat-card"><span><Target size={18} /></span><strong>{stats.average}</strong><small>{t(language, "СРЕДНЕЕ ПОПЫТОК", "AVG. GUESSES")}</small></div>
        <div className="stat-card"><span><Flame size={18} /></span><strong>{stats.current}</strong><small>{t(language, "ТЕКУЩАЯ СЕРИЯ ДНЕЙ", "CURRENT STREAK")}</small></div>
        <div className="stat-card"><span><Sparkles size={18} /></span><strong>{stats.best}</strong><small>{t(language, "ЛУЧШАЯ СЕРИЯ ДНЕЙ", "BEST STREAK")}</small></div>
        <div className="stat-card"><span><Check size={18} /></span><strong>{stats.firstTry}</strong><small>{t(language, "С ПЕРВОЙ ПОПЫТКИ", "FIRST-GUESS WINS")}</small></div>
      </div>
      <div className="history-card">
        <div className="history-title"><h3>{t(language, "Победы по режимам", "Wins by mode")}</h3><span>{stats.total} {t(language, "всего", "total")}</span></div>
        {MODES.map((mode) => <div className="mode-stat-row" key={mode.id}><span className={`mini-mode-icon mini-${mode.accent}`}>{mode.icon}</span><b>{mode.title}</b><div className="mini-track"><span style={{ width: `${stats.total ? (stats.winsByMode[mode.id] / Math.max(1, stats.total)) * 100 : 0}%` }} /></div><strong>{stats.winsByMode[mode.id]}</strong></div>)}
      </div>
      <div className="history-card recent-history">
        <div className="history-title"><h3>{t(language, "Последние дни", "Recent days")}</h3><span>{t(language, "История на этом устройстве", "History on this device")}</span></div>
        {Object.entries(progress).sort(([a], [b]) => b.localeCompare(a)).slice(0, 10).map(([historyDate, modes]) => {
          const solved = MODES.filter((mode) => modes[mode.id]?.solved).length;
          const guesses = MODES.reduce((sum, mode) => sum + (modes[mode.id]?.attempts.length ?? 0), 0);
          return <div className="history-day" key={historyDate}><span>{historyDate}</span><div className="history-dots">{MODES.map((mode) => <i key={mode.id} className={modes[mode.id]?.solved ? "history-dot done" : "history-dot"} />)}</div><b>{solved}/4</b><small>{guesses} {t(language, "поп.", "guesses")}</small></div>;
        })}
        {Object.keys(progress).length === 0 && <p className="empty-state">{t(language, "История появится после первых побед.", "Your history will appear after your first wins.")}</p>}
      </div>
    </section>
  );
}
