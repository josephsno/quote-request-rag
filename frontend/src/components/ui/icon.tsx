import { ICON_SHAPES, type IconName } from "@/components/ui/icon-shapes";

import styles from "./icon.module.css";

/**
 * One icon, in the size and colour of the text around it. Screen readers skip it, so what it
 * means must also be in words: in text beside it, or in its button's aria-label.
 */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {ICON_SHAPES[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
