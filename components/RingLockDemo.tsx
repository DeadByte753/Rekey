"use client";

import { type AnimationEvent, useState } from "react";
import { RingLock } from "./RingLock.tsx";
import styles from "./RingLockDemo.module.css";

/** The lock for visitors. One button stops the demo, or plays it again. */
export function RingLockDemo({ rings }: { rings: number }) {
  const [playing, setPlaying] = useState(true);

  // The swing of the whole lock is the last thing to stop.
  function onAnimationEnd(event: AnimationEvent) {
    if (event.animationName.endsWith("demo-swing")) setPlaying(false);
  }

  return (
    <div onAnimationEnd={onAnimationEnd}>
      <RingLock solved={Array<boolean>(rings).fill(false)} play={playing ? "demo" : "still"} />
      <button className={styles.replay} onClick={() => setPlaying(!playing)}>
        {playing ? "Stop the animation" : "Watch it open again"}
      </button>
    </div>
  );
}
