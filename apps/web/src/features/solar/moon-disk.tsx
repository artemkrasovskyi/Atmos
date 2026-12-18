import { useId } from "react";
import { cn } from "../../lib/cn";
import type { MoonPhaseId } from "./types";

const RADIUS = 40;

/**
 * Waxing-oriented illuminated path. Waning phases mirror it horizontally so the
 * lit side and terminator bulge agree with the supplied phase orientation.
 */
function waxingLitPath(fraction: number): string {
  if (fraction <= 0.004) return "";
  if (fraction >= 0.996) {
    return `M 50 ${50 - RADIUS} A ${RADIUS} ${RADIUS} 0 1 1 ${50 - 0.01} ${50 - RADIUS} Z`;
  }
  const rx = RADIUS * Math.abs(1 - 2 * fraction);
  const sweep = fraction >= 0.5 ? 1 : 0;
  return [
    `M 50 ${50 - RADIUS}`,
    `A ${RADIUS} ${RADIUS} 0 0 1 50 ${50 + RADIUS}`,
    `A ${rx.toFixed(3)} ${RADIUS} 0 0 ${sweep} 50 ${50 - RADIUS}`,
    "Z",
  ].join(" ");
}

export interface MoonDiskProps {
  phase: MoonPhaseId;
  phaseName: string;
  illumination: number | null;
  waxing: boolean;
  className?: string;
}

export function MoonDisk({ phase, phaseName, illumination, waxing, className }: MoonDiskProps) {
  const patternId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const clipId = `${patternId}-clip`;
  const unknown = illumination === null;
  const percent = unknown ? null : Math.round(illumination * 100);
  const path = unknown ? "" : waxingLitPath(illumination);
  const label = `${phaseName} moon phase, ${
    unknown ? "illumination unavailable" : `${percent}% illuminated`
  }`;

  return (
    <svg
      data-testid="saa-moon-disk"
      data-phase={phase}
      data-waxing={String(waxing)}
      data-illumination={unknown ? "unavailable" : String(illumination)}
      data-lit-fraction={unknown ? "unavailable" : String(illumination)}
      role="img"
      aria-label={label}
      viewBox="0 0 100 100"
      className={cn("shrink-0", className)}
    >
      <defs>
        <pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(135)">
          <rect width="8" height="8" fill="#1a2740" />
          <line x1="0" y1="0" x2="0" y2="8" stroke="#3b4d6d" strokeWidth="2" />
        </pattern>
        {!unknown && path && (
          <clipPath id={clipId}>
            <path d={path} transform={waxing ? undefined : "translate(100 0) scale(-1 1)"} />
          </clipPath>
        )}
      </defs>
      <circle
        cx="50"
        cy="50"
        r={RADIUS}
        fill={unknown ? `url(#${patternId})` : "#1e2b44"}
        stroke={unknown ? "#4a5d7d" : "#3a4b68"}
        strokeWidth="1.5"
        strokeDasharray={unknown ? "4 3" : undefined}
      />
      {!unknown && path && (
        <g data-testid="saa-moon-lit" data-lit-fraction={String(illumination)}>
          <path
            data-testid="saa-moon-lit-path"
            d={path}
            fill="#dbe4f4"
            transform={waxing ? undefined : "translate(100 0) scale(-1 1)"}
          />
          <g clipPath={`url(#${clipId})`} opacity="0.32" fill="#8ea3c2">
            <circle cx="38" cy="34" r="6" />
            <circle cx="64" cy="57" r="8" />
            <circle cx="42" cy="68" r="4" />
            <circle cx="71" cy="31" r="3" />
          </g>
        </g>
      )}
      {!unknown && !path && (
        <g data-testid="saa-moon-lit" data-lit-fraction="0">
          <circle cx="50" cy="50" r={RADIUS} fill="none" />
        </g>
      )}
    </svg>
  );
}
