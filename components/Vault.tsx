import type { CSSProperties } from "react";
import styles from "./Vault.module.css";

const CENTRE = "400 400";
const STEP = 0.2; // seconds between one bolt and the next
const spokes = [0, 72, 144, 216, 288];

type Props = {
  /** One entry per challenge, in display order. */
  solved: boolean[];
  /** Plays the whole story once, from locked to open and back, for visitors. */
  demo?: boolean;
};

/**
 * A round vault door with one bolt per challenge. It is drawn in its final
 * state, and CSS animates towards that, so it is right without JavaScript and
 * under reduced motion.
 */
export function Vault({ solved, demo = false }: Props) {
  const count = solved.filter(Boolean).length;
  const open = count === solved.length;
  const place = (i: number) => `rotate(${(i + 0.5) * (360 / solved.length)} ${CENTRE})`;
  /** Drawn bolts move in turn, without waiting for the ones that stay put. */
  const turn = (i: number) =>
    ({ "--order": demo ? i : solved.slice(0, i).filter(Boolean).length }) as CSSProperties;

  const label = demo
    ? "A round vault door held shut by ten bolts"
    : `A round vault door. ${count} of ${solved.length} bolts drawn.${open ? " The door is open." : ""}`;

  return (
    <div
      className={`${styles.vault} ${demo ? styles.demo : ""} ${open ? styles.open : ""}`}
      role="img"
      aria-label={label}
      style={
        {
          "--step": `${STEP}s`,
          "--turning": `${count * STEP + 0.4}s`,
          "--wheel": `${count * 72}deg`,
          "--ring": `${count * -47}deg`,
        } as CSSProperties
      }
    >
      <svg viewBox="0 0 800 800" aria-hidden="true">
        <defs>
          <linearGradient id="vault-frame" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8d6a72" />
            <stop offset="1" stopColor="#57303a" />
          </linearGradient>
          <radialGradient id="vault-glow">
            <stop offset="0" stopColor="#fff3e8" />
            <stop offset="1" stopColor="#ffb59c" />
          </radialGradient>
        </defs>
        <circle cx="400" cy="400" r="392" fill="#250610" />
        <circle cx="400" cy="400" r="380" fill="url(#vault-frame)" stroke="#b7969c" strokeWidth="3" />
        {/* The room behind the door */}
        <circle cx="400" cy="400" r="322" fill="#6d2430" />
        <circle cx="400" cy="400" r="276" fill="#a5463f" />
        <circle cx="400" cy="400" r="228" fill="#df7b66" />
        <circle cx="400" cy="400" r="178" fill="url(#vault-glow)" />
        <ellipse cx="380" cy="496" rx="62" ry="12" fill="#e58d76" />
        <rect x="364" y="284" width="9" height="214" rx="4" fill="#3b0b18" />
        <path
          className={styles.flag}
          d="M373 292C410 272 440 318 494 292V372C440 398 410 352 373 372Z"
          fill="#d42a3f"
        />
        {/* One lamp per bolt */}
        {solved.map((isSolved, i) => (
          <g key={i} transform={place(i)} style={turn(i)}>
            <circle cx="400" cy="36" r="7" fill="#250610" />
            {(isSolved || demo) && (
              <circle className={styles.lamp} cx="400" cy="36" r="7" fill="#ffb59c" />
            )}
          </g>
        ))}
      </svg>

      <svg className={styles.door} viewBox="0 0 800 800" aria-hidden="true">
        <defs>
          <linearGradient id="vault-steel" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#eef0f2" />
            <stop offset="1" stopColor="#9aa1aa" />
          </linearGradient>
          <linearGradient id="vault-bevel" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#aab1ba" />
            <stop offset="1" stopColor="#dfe3e7" />
          </linearGradient>
        </defs>
        {solved.map((isSolved, i) => (
          <g key={i} transform={place(i)}>
            <g className={isSolved ? styles.drawn : styles.bolt} style={turn(i)}>
              <rect x="378" y="50" width="44" height="86" rx="7" fill="#c3c9d0" />
              <rect x="378" y="50" width="14" height="86" rx="7" fill="#f3f5f6" />
              <rect x="412" y="50" width="10" height="86" rx="5" fill="#868e98" />
            </g>
          </g>
        ))}
        <circle cx="400" cy="400" r="318" fill="#69717b" />
        <circle cx="396" cy="396" r="312" fill="url(#vault-steel)" />
        <circle cx="400" cy="400" r="272" fill="url(#vault-bevel)" />
        {/* Twenty rivets */}
        <circle
          cx="400"
          cy="400"
          r="292"
          fill="none"
          stroke="#69717b"
          strokeWidth="13"
          strokeLinecap="round"
          pathLength="20"
          strokeDasharray="0.001 0.999"
        />
        <g className={styles.ring}>
          <circle cx="400" cy="400" r="240" fill="#2f353d" />
          <circle
            cx="400"
            cy="400"
            r="224"
            fill="none"
            stroke="#eef0f2"
            strokeWidth="16"
            pathLength="60"
            strokeDasharray="0.13 0.87"
          />
          <rect x="396.5" y="168" width="7" height="28" fill="#ff7a66" />
        </g>
        <circle cx="400" cy="400" r="192" fill="url(#vault-steel)" />
        <circle cx="400" cy="400" r="176" fill="none" stroke="#a4abb4" strokeWidth="2" />
        <g className={styles.wheel}>
          {spokes.map((angle) => (
            <g key={angle} transform={`rotate(${angle} ${CENTRE})`}>
              <rect x="393" y="236" width="26" height="164" rx="12" fill="#7c848e" />
              <rect x="386" y="232" width="26" height="168" rx="12" fill="#3b424b" />
              <circle cx="402" cy="232" r="29" fill="#7c848e" />
              <circle cx="399" cy="228" r="28" fill="#c22a3d" />
              <circle cx="391" cy="219" r="8" fill="#ff9d8c" />
            </g>
          ))}
        </g>
        <circle cx="404" cy="405" r="74" fill="#7c848e" />
        <circle cx="400" cy="400" r="74" fill="#2f353d" />
        <circle cx="400" cy="400" r="62" fill="#3b0b18" />
        {demo ? (
          <path d="M400 366a19 19 0 0 1 10 35l7 33h-34l7-33a19 19 0 0 1 10-35Z" fill="#ffe6d8" />
        ) : (
          <text className={styles.count} x="400" y="421" textAnchor="middle" fill="#fff">
            {count}
          </text>
        )}
      </svg>
    </div>
  );
}
