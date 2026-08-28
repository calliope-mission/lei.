import { PHASES, phaseRanges, type Phase } from '@lei/core/cycle';

/**
 * The cycle dial: four arcs proportional to the phase ranges, a gold marker at
 * his day. Inline SVG rather than a CSS conic-gradient because the arcs are
 * then real elements — proportional, testable, and animatable one by one.
 *
 * Takes a day and a phase, never a percentage: it shows where he is in her
 * cycle, not how much of anything (docs/brand.md § The ring).
 */

const C = 50;
const R = 42;
const WIDTH = 11;

const STROKE: Record<Phase, string> = {
  menstrual: 'var(--ember)',
  follicular: 'var(--gold)',
  ovulation: 'var(--oxblood)',
  luteal: 'var(--ink-tint)',
};

const point = (deg: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [+(C + R * Math.cos(a)).toFixed(2), +(C + R * Math.sin(a)).toFixed(2)];
};

function arc(from: number, to: number): string {
  const [x0, y0] = point(from);
  const [x1, y1] = point(to);
  return `M${x0} ${y0} A${R} ${R} 0 ${to - from > 180 ? 1 : 0} 1 ${x1} ${y1}`;
}

export interface DialProps {
  cycleLen: number;
  periodLen: number;
  /** `null` = no marker and no number (unset, stale). */
  day: number | null;
  phaseLabel: string;
  dim?: boolean;
}

export function Dial({ cycleLen, periodLen, day, phaseLabel, dim }: DialProps) {
  const ranges = phaseRanges(cycleLen, periodLen);
  const total = ranges.luteal.to;
  const deg = (d: number) => (d / total) * 360;
  // A late day sits past the end; the marker stays at the top instead of lapping.
  const marker = day === null ? null : point(Math.min(day / total, 1) * 360);

  return (
    <div className={dim ? 'dial dial-dim' : 'dial'}>
      <svg viewBox="0 0 100 100" aria-hidden="true" data-testid="dial" data-day={day ?? ''}>
        {PHASES.map((phase) => (
          <path
            key={phase}
            className={`dial-arc dial-${phase}`}
            d={arc(deg(ranges[phase].from - 1), deg(ranges[phase].to))}
            stroke={STROKE[phase]}
            strokeWidth={WIDTH}
            fill="none"
          />
        ))}
        {marker && (
          <circle className="dial-marker" cx={marker[0]} cy={marker[1]} r="5" stroke="var(--ink-deep)" strokeWidth="2.5" fill="var(--gold)" />
        )}
      </svg>
      <div className="dial-centre">
        {day !== null && <div className="dial-day mono">{day}</div>}
        {phaseLabel && <div className="dial-phase mono">{phaseLabel}</div>}
      </div>
    </div>
  );
}
