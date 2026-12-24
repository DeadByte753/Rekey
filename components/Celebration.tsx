"use client";

import Link from "next/link";
import { type CSSProperties, useEffect, useRef } from "react";
import styles from "./Celebration.module.css";
import { RingLock } from "./RingLock.tsx";

type Props = {
  /** Which rings are set, the latest included. */
  rings: boolean[];
  latest: number;
  gained: number;
  total: number;
};

/** Plays where the flag form was: the new ring snaps home and the points go up. */
export function Unlock({ rings, latest, gained, total }: Props) {
  return (
    <div className={styles.unlock}>
      <div className={styles.lock}>
        <RingLock solved={rings} play="unlock" latest={latest} />
        <Burst pieces={14} />
      </div>
      <Points gained={gained} total={total} />
    </div>
  );
}

/** Fills the window once, when the tenth ring is set. */
export function Finale({ rings, latest, gained, total, onClose }: Props & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
    // Not the first link: a second press of Enter would follow it and skip the show.
    dialog.current?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className={styles.finale}
      aria-labelledby="finale-title"
      onClose={onClose}
    >
      <div className={styles.scene}>
        <h2 id="finale-title" className={styles.title}>
          Open sesame
        </h2>
        <div className={styles.lock}>
          <RingLock solved={rings} play="finale" latest={latest} />
          <Burst pieces={48} />
        </div>
        <div className={styles.after}>
          <Points gained={gained} total={total} />
          <p>You solved all ten challenges this week. New flags arrive on Monday.</p>
          <form method="dialog" className={styles.actions}>
            <Link className="button" href="/leaderboard">
              See the leaderboard
            </Link>
            <button className="button button-quiet">Close</button>
          </form>
        </div>
      </div>
    </dialog>
  );
}

/** The new total, counted up in CSS. */
function Points({ gained, total }: { gained: number; total: number }) {
  const style = { "--from": total - gained, "--to": total } as CSSProperties;
  return (
    <p className={styles.points}>
      <span className="visually-hidden">{total} points this week</span>
      <span aria-hidden="true">
        <span className={styles.count} style={style} /> points
      </span>
      <span className={styles.gain} aria-hidden="true">
        +{gained}
      </span>
    </p>
  );
}

/** Small tiles that fly out from the middle. Invisible unless they move. */
function Burst({ pieces }: { pieces: number }) {
  return (
    <div className={styles.burst} aria-hidden="true">
      {Array.from({ length: pieces }, (_, i) => {
        const angle = i * 2.4; // the golden angle spreads any number evenly
        const reach = 0.55 + ((i * 7) % 10) / 20;
        const style = {
          "--x": (Math.cos(angle) * reach).toFixed(3),
          "--y": (Math.sin(angle) * reach).toFixed(3),
          "--spin": `${(i % 2 ? 1 : -1) * (180 + ((i * 53) % 360))}deg`,
        } as CSSProperties;
        return <span key={i} style={style} />;
      })}
    </div>
  );
}
