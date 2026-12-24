import styles from "./skeleton.module.css";

/** A grey placeholder bar shown while data loads. Width is a CSS length, such as "60%". */
export function Skeleton({ width = "100%" }: { width?: string }) {
  return <div className={styles.skeleton} style={{ width }} aria-hidden="true" />;
}
