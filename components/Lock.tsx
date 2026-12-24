import type { CSSProperties } from "react";
import type { ChallengeSummary } from "../lib/types.ts";
import { pinLength, pinPath } from "./Pin.tsx";

// A pin-tumbler lock cut down the middle. All numbers are viewBox units.
const SHEAR = 160; // where the plug meets the housing
const FLOOR = 270; // bottom of a chamber, where an unsolved pin rests
const CEILING = 22; // top of a chamber
const DRIVER = 90; // length of the steel driver pins
const GAP = 3; // pins stop this far from the joint, so the shear line shows through
const BODY = { left: 165, right: 1010, top: 10, bottom: 334 };
const PINS = { left: 200, right: 975 };
const BLADE = { top: 278, bottom: 312 };
const FLAT = 14; // half the width of a cut in the key

type LockPin = Pick<ChallengeSummary, "slug" | "category" | "points"> & { solved: boolean };

function springPath(cx: number, length: number): string {
  const turns = 8;
  let d = `M${cx} 0`;
  for (let i = 1; i < turns; i++) {
    d += `L${cx + (i % 2 ? 11 : -11)} ${(length * i) / turns}`;
  }
  return `${d}L${cx} ${length}`;
}

/** One outline: bow, stop, a flat under each pin, tip, back, and the hole in the bow. */
function keyPath(cuts: { x: number; y: number }[]): string {
  const { top, bottom } = BLADE;
  return [
    `M20 262L40 242H96L116 262V${top}H140V264H153V${top}H190`,
    ...cuts.map(({ x, y }) => `L${x - FLAT} ${y}H${x + FLAT}`),
    `L984 ${top}L996 ${(top + bottom) / 2}L984 ${bottom}`,
    `H153V326H140V${bottom}H116V322L96 342H40L20 322Z`,
    "M46 268L38 276V308L46 316H54L62 308V276L54 268Z",
  ].join("");
}

export function Lock({ pins }: { pins: LockPin[] }) {
  const pitch = (PINS.right - PINS.left) / pins.length;
  const solvedCount = pins.filter((pin) => pin.solved).length;
  const open = solvedCount === pins.length;

  const chambers = pins.map((pin, i) => {
    const x = Math.round((PINS.left + pitch * (i + 0.5)) * 100) / 100;
    const length = pinLength(pin.points);
    const tip = pin.solved ? SHEAR + length : FLOOR;
    return {
      ...pin,
      x,
      tip,
      joint: tip - length,
      drop: FLOOR - SHEAR - length, // how far a set pin was lifted
      order: pins.slice(0, i).filter((p) => p.solved).length,
    };
  });

  return (
    <svg
      className="lock"
      viewBox="0 0 1080 350"
      role="img"
      aria-label={
        `Cutaway of a lock. ${solvedCount} of ${pins.length} pins set.` +
        (open ? " The lock is open." : "")
      }
    >
      <rect
        className="lock-housing"
        x={BODY.left}
        y={BODY.top}
        width={BODY.right - BODY.left}
        height={BODY.bottom - BODY.top}
        rx="4"
      />
      <rect
        className="lock-plug"
        x={BODY.left}
        y={SHEAR}
        width={BODY.right - BODY.left}
        height={BODY.bottom - SHEAR}
        rx="4"
      />
      <rect className="lock-keyway" x={BODY.left} y="186" width="837" height="136" />

      {chambers.map(({ slug, x }) => (
        <rect
          key={slug}
          className="lock-chamber"
          x={x - 20}
          y={CEILING}
          width="40"
          height={FLOOR - CEILING}
        />
      ))}

      <path className="lock-shear" d={`M${BODY.left - 14} ${SHEAR}H${BODY.right + 14}`} />

      {chambers.map(({ slug, category, x, tip, joint, drop, solved, order }) => {
        const springLength = joint - DRIVER - CEILING;
        const style = {
          "--drop": `${drop}px`,
          "--stretch": (springLength + drop) / springLength,
          "--order": order,
        } as CSSProperties;
        return (
          <g key={slug} style={solved ? style : undefined}>
            <g transform={`translate(0 ${CEILING})`}>
              <path
                className={solved ? "lock-spring lock-spring-set" : "lock-spring"}
                d={springPath(x, springLength)}
              />
            </g>
            <g className={solved ? "lock-stack-set" : undefined}>
              <rect
                className="lock-driver"
                x={x - 17}
                y={joint - DRIVER}
                width="34"
                height={DRIVER - GAP}
                rx="2"
              />
              <path className={`pin pin-${category}`} d={pinPath(x, joint + GAP, tip)} />
            </g>
          </g>
        );
      })}

      <path
        className="lock-key"
        fillRule="evenodd"
        d={keyPath(chambers.map(({ x, tip, solved }) => ({ x, y: solved ? tip : BLADE.top })))}
      />

      {/* The bolt reaches into the strike plate until every pin is set. */}
      <path className="lock-strike" d="M1040 176H1074V284H1040V256H1062V204H1040Z" />
      <rect className="lock-bolt" x="1010" y="208" width={open ? 8 : 48} height="44" />
    </svg>
  );
}
