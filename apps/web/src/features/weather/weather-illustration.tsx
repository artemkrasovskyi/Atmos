import { useId } from "react";
import type { ConditionArt } from "./condition";

const CLOUD_PATH =
  "M29 90C18 90 10 83 10 73C10 63 18 56 29 55C32 41 44 31 59 31C76 31 89 42 92 56C102 57 110 64 110 74C110 83 103 90 93 90Z";
const CLOUD_HIGHLIGHT = "M34 55C38 44 47 38 58 37";
const SUN_ARTS = new Set<ConditionArt>(["sun", "partly"]);
const NO_CLOUD_ARTS = new Set<ConditionArt>(["sun", "unknown"]);
const RAIN_COLOR = "#8CCFF3";
const ICE_COLOR = "#CDE8FF";

function Sun({ cx, cy, gradientId }: { cx: number; cy: number; gradientId: string }) {
  const highlightX = cx - 10;
  const highlightY = cy - 12;
  return (
    <g>
      <circle cx={cx} cy={cy} r={30} fill={`url(#${gradientId})`} />
      <ellipse
        cx={highlightX}
        cy={highlightY}
        rx={9}
        ry={6}
        fill="#FFFFFF"
        fillOpacity="0.5"
        transform={`rotate(-35 ${highlightX} ${highlightY})`}
      />
    </g>
  );
}

function Cloud({ gradientId, shadeId, clipId }: { gradientId: string; shadeId: string; clipId: string }) {
  return (
    <>
      <path d={CLOUD_PATH} fill={`url(#${gradientId})`} />
      <g clipPath={`url(#${clipId})`}>
        <ellipse cx={86} cy={88} rx={50} ry={28} fill={`url(#${shadeId})`} />
      </g>
      <path
        d={CLOUD_HIGHLIGHT}
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.65"
        strokeWidth={4}
        strokeLinecap="round"
      />
    </>
  );
}

/**
 * Soft, semi-3D condition illustration (gradient sun, cloud, precipitation) in the approved
 * 120-unit coordinate space. Decorative: condition text sits next to it, so it is hidden from
 * assistive technology. Every instance owns independent gradient and clip identifiers.
 */
export function WeatherIllustration({ art, className }: { art: ConditionArt; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const sun = `${uid}-sun`;
  const cloud = `${uid}-cloud`;
  const shade = `${uid}-shade`;
  const snow = `${uid}-snow`;
  const cloudClip = `${uid}-cloud-clip`;
  const partly = art === "partly";
  const showSun = SUN_ARTS.has(art);
  const showCloud = !NO_CLOUD_ARTS.has(art);
  const snowFill = `url(#${snow})`;

  return (
    <svg aria-hidden="true" data-art={art} viewBox="0 0 120 120" className={className} fill="none">
      <defs>
        <radialGradient id={sun} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#FFF2BA" />
          <stop offset="0.55" stopColor="#F6D680" />
          <stop offset="1" stopColor="#E5A54F" />
        </radialGradient>
        <linearGradient id={cloud} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FAFCFF" />
          <stop offset="0.55" stopColor="#DDE8F3" />
          <stop offset="1" stopColor="#A3B5CB" />
        </linearGradient>
        <radialGradient id={shade} cx="75%" cy="85%" r="70%">
          <stop offset="0" stopColor="#7D93B0" stopOpacity="0.55" />
          <stop offset="1" stopColor="#7D93B0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={snow} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#EDF7FF" />
          <stop offset="0.55" stopColor="#EDF7FF" />
          <stop offset="1" stopColor="#ACCAE4" />
        </radialGradient>
        <clipPath id={cloudClip}>
          <path d={CLOUD_PATH} />
        </clipPath>
      </defs>

      {(showSun || showCloud) && (
        <g transform={partly ? "translate(0 8)" : undefined}>
          {showSun && <Sun cx={partly ? 80 : 60} cy={partly ? 37.5 : 60} gradientId={sun} />}
          {showCloud && <Cloud gradientId={cloud} shadeId={shade} clipId={cloudClip} />}
        </g>
      )}

      {art === "fog" && (
        <g stroke="#A8BED6" strokeWidth={5} strokeLinecap="round">
          <path d="M29 100h64M43 111h48" />
        </g>
      )}
      {art === "drizzle" && (
        <g stroke={RAIN_COLOR} strokeWidth={5} strokeLinecap="round">
          <path d="M46 94l-4 10M76 94l-4 10" />
        </g>
      )}
      {art === "freezing-drizzle" && (
        <>
          <g stroke={RAIN_COLOR} strokeWidth={5} strokeLinecap="round">
            <path d="M46 94l-4 10" />
          </g>
          <path d="M76 93l6.5 7-6.5 7-6.5-7Z" fill={ICE_COLOR} />
        </>
      )}
      {art === "rain" && (
        <g stroke={RAIN_COLOR} strokeWidth={5} strokeLinecap="round">
          <path d="M44 92l-6 22M64 92l-6 22M84 92l-6 22" />
        </g>
      )}
      {art === "freezing-rain" && (
        <>
          <g stroke={RAIN_COLOR} strokeWidth={5} strokeLinecap="round">
            <path d="M42 92l-6 22M64 92l-6 22" />
          </g>
          <path d="M84 94l7 8-7 8-7-8Z" fill={ICE_COLOR} />
        </>
      )}
      {art === "rain-showers" && (
        <g stroke={RAIN_COLOR} strokeWidth={5} strokeLinecap="round">
          <path d="M42 92l-4 10M68 92l-4 10M55 104l-4 10M81 104l-4 10" />
        </g>
      )}
      {art === "snow" && (
        <g fill={snowFill}>
          <circle cx={40} cy={101} r={6} />
          <circle cx={60} cy={107} r={6} />
          <circle cx={80} cy={101} r={6} />
        </g>
      )}
      {art === "snow-grains" && (
        <g fill={snowFill}>
          <circle cx={42} cy={100} r={3.5} />
          <circle cx={60} cy={106} r={3.5} />
          <circle cx={78} cy={100} r={3.5} />
        </g>
      )}
      {art === "snow-showers" && (
        <g fill={snowFill}>
          <circle cx={40} cy={98} r={6} />
          <circle cx={64} cy={98} r={6} />
          <circle cx={52} cy={108} r={6} />
          <circle cx={78} cy={108} r={6} />
        </g>
      )}
      {art === "storm" && (
        <path
          d="M64 92L50 106h10l-5 12 19-17H64l5-9Z"
          fill="#FFD56A"
          stroke="#E7A846"
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
      )}
      {art === "hail" && (
        <>
          <path
            d="M64 92L50 106h10l-5 12 19-17H64l5-9Z"
            fill="#FFD56A"
            stroke="#E7A846"
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
          <g fill={ICE_COLOR}>
            <circle cx={38} cy={104} r={4.5} />
            <circle cx={82} cy={104} r={4.5} />
          </g>
        </>
      )}
      {art === "unknown" && (
        <g stroke="#9DB1C8" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <circle cx={60} cy={60} r={34} />
          <path d="M49 48c0-12 21-12 21 0 0 9-10 10-10 20" />
          <path d="M60 83v2" />
        </g>
      )}
    </svg>
  );
}
