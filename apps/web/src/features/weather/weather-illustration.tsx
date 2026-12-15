import { useId } from "react";
import type { ConditionArt } from "./condition";

/**
 * Soft, semi-3D condition illustration (gradient sun, cloud, precipitation). Decorative: the
 * condition text sits next to it, so it is hidden from assistive technology.
 */
export function WeatherIllustration({ art, className }: { art: ConditionArt; className?: string }) {
  const id = useId().replace(/:/g, "");
  const sun = `${id}-sun`;
  const cloud = `${id}-cloud`;
  const shade = `${id}-shade`;
  const showSun = art === "sun" || art === "partly";
  const showCloud = art !== "sun";

  return (
    <svg aria-hidden viewBox="0 0 120 120" className={className} fill="none">
      <defs>
        <radialGradient id={sun} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff2b3" />
          <stop offset="0.55" stopColor="#f7c85a" />
          <stop offset="1" stopColor="#e9962f" />
        </radialGradient>
        <linearGradient id={cloud} x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#b9c9e4" />
        </linearGradient>
        <radialGradient id={shade} cx="50%" cy="100%" r="70%">
          <stop offset="0" stopColor="#6f86ad" stopOpacity="0.55" />
          <stop offset="1" stopColor="#6f86ad" stopOpacity="0" />
        </radialGradient>
      </defs>

      {showSun && (
        <circle
          cx={art === "sun" ? 60 : 78}
          cy={art === "sun" ? 60 : 44}
          r={art === "sun" ? 34 : 26}
          fill={`url(#${sun})`}
        />
      )}

      {showCloud && (
        <g
          transform={
            art === "partly"
              ? "translate(0 8)"
              : art === "cloud" || art === "unknown"
                ? "translate(0 -4)"
                : "translate(0 -10)"
          }
        >
          <path d="M34 86a20 20 0 0 1 3-39.7A26 26 0 0 1 87 50a18 18 0 0 1-1 36Z" fill={`url(#${cloud})`} />
          <path d="M34 86h52a18 18 0 0 0 4-1.5V78H30v6a20 20 0 0 0 4 2Z" fill={`url(#${shade})`} />
        </g>
      )}

      {art === "rain" && (
        <g stroke="#6aa5ff" strokeWidth="5" strokeLinecap="round">
          <path d="M42 90l-5 12M60 90l-5 12M78 90l-5 12" />
        </g>
      )}
      {art === "snow" && (
        <g fill="#e6f1ff">
          <circle cx="40" cy="96" r="4" />
          <circle cx="60" cy="102" r="4" />
          <circle cx="80" cy="96" r="4" />
        </g>
      )}
      {art === "hail" && (
        <g fill="#cfe3ff" stroke="#8fb4ea" strokeWidth="1.5">
          <circle cx="42" cy="96" r="4.5" />
          <circle cx="62" cy="103" r="4.5" />
          <circle cx="80" cy="96" r="4.5" />
        </g>
      )}
      {art === "storm" && (
        <path
          d="M64 78 52 98h10l-5 16 18-24H66l5-12Z"
          fill="#ffd25a"
          stroke="#e9962f"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {art === "fog" && (
        <g stroke="#9fb3d3" strokeWidth="5" strokeLinecap="round">
          <path d="M30 94h52M40 105h52" />
        </g>
      )}
      {art === "unknown" && (
        <text x="60" y="68" textAnchor="middle" fontSize="26" fontWeight="700" fill="#6f86ad">
          ?
        </text>
      )}
    </svg>
  );
}
