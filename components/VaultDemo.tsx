"use client";

import { useState } from "react";
import { Vault } from "./Vault.tsx";
import styles from "./VaultDemo.module.css";

/** The vault for visitors, with a button to watch it open again. */
export function VaultDemo({ bolts }: { bolts: number }) {
  const [run, setRun] = useState(0);
  return (
    <div className={styles.demo}>
      {/* A new key starts the CSS animations from the beginning. */}
      <Vault key={run} solved={Array<boolean>(bolts).fill(false)} demo />
      <button className={styles.replay} onClick={() => setRun(run + 1)}>
        Watch it open again
      </button>
    </div>
  );
}
