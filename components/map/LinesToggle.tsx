"use client";

import { useEffect, useState } from "react";
import { LINES_KEY as KEY } from "@/lib/map/lines";
import styles from "./LinesToggle.module.css";

/** Show or hide the connection lines everywhere. Remembered in this browser. */
export function LinesToggle() {
  const [on, setOn] = useState(true);

  useEffect(() => {
    setOn(document.documentElement.dataset.lines !== "off");
  }, []);

  const flip = () => {
    const next = !on;
    setOn(next);
    if (next) delete document.documentElement.dataset.lines;
    else document.documentElement.dataset.lines = "off";
    try {
      localStorage.setItem(KEY, next ? "on" : "off");
    } catch {
      // Private browsing: the choice just won't be remembered.
    }
  };

  return (
    <button type="button" role="switch" aria-checked={on} onClick={flip} className={styles.toggle}>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.knob} />
      </span>
      Connection lines
    </button>
  );
}
