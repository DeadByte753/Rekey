"use client";

import { useState } from "react";
import { RingLock } from "./RingLock.tsx";
import styles from "./RingLockDemo.module.css";

/** The lock for visitors, with a button to watch it spell the password again. */
export function RingLockDemo({ rings }: { rings: number }) {
  const [run, setRun] = useState(0);
  return (
    <div>
      {/* A new key starts the CSS animations from the beginning. */}
      <RingLock key={run} solved={Array<boolean>(rings).fill(false)} play="demo" />
      <button className={styles.replay} onClick={() => setRun(run + 1)}>
        Watch it open again
      </button>
    </div>
  );
}
