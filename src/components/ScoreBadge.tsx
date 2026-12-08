import type { ScoreResult } from '../types';
import { getScoreStyling } from '../utils/scoringEngine';

interface ScorePillProps {
  score: number;
  size?: 'sm' | 'md' | 'lg';
  showMax?: boolean;
}

export function ScorePill({ score, size = 'md', showMax = false }: ScorePillProps) {
  const style = getScoreStyling(score);

  const sizeClasses =
    size === 'sm'
      ? 'px-2 py-0.5 text-xs font-bold'
      : size === 'lg'
        ? 'px-3 py-1 text-base font-extrabold'
        : 'px-2.5 py-0.5 text-sm font-bold';

  return (
    <span
      className={`inline-flex items-baseline gap-0.5 rounded-lg border font-mono tabular-nums tracking-tight ${style.bgClass} ${style.borderClass} ${style.colorClass} ${sizeClasses}`}
    >
      <span>{score.toFixed(1)}</span>
      {showMax && <span className="text-[0.72em] opacity-70">/10</span>}
    </span>
  );
}

interface ScoreRingProps {
  result: ScoreResult;
  size?: 'md' | 'lg';
  accentHex?: string;
}

/**
 * High-contrast flat numeric score tile (Dribbble matte dashboard aesthetic).
 */
export function ScoreRing({ result, size = 'lg', accentHex }: ScoreRingProps) {
  const pct = Math.min(100, Math.max(0, (result.overall / 10) * 100));

  return (
    <div
      className={`flex flex-col justify-between rounded-xl border bg-[#161616] shrink-0 ${result.borderClass} ${
        size === 'lg' ? 'min-w-[106px] px-3.5 py-2.5' : 'min-w-[88px] px-3 py-2'
      }`}
    >
      <div className="flex items-baseline justify-between gap-1">
        <span
          className={`font-mono font-extrabold tabular-nums leading-none ${
            size === 'lg' ? 'text-3xl' : 'text-2xl'
          } ${result.colorClass}`}
        >
          {result.overall.toFixed(1)}
        </span>
        <span className="font-mono text-xs text-zinc-500">/10</span>
      </div>
      <div className="mt-2 h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{
            width: `${pct}%`,
            backgroundColor: accentHex ?? result.hexColor,
          }}
        />
      </div>
    </div>
  );
}

interface ScoreBarProps {
  score: number;
  highlight?: boolean;
  accentHex?: string;
}

export function ScoreBar({ score, highlight = false, accentHex }: ScoreBarProps) {
  const style = getScoreStyling(score);
  const pct = Math.min(100, Math.max(0, (score / 10) * 100));

  return (
    <div className="h-2 w-full rounded-full bg-zinc-800/90 overflow-hidden">
      <div
        className="h-full rounded-full"
        style={{
          width: `${pct}%`,
          backgroundColor: accentHex ?? (highlight ? '#10b981' : style.hexColor),
        }}
      />
    </div>
  );
}
