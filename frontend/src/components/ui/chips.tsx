import styles from "./chips.module.css";

export interface ChipOption {
  /** What the chip selects; null is the "All" chip. */
  value: string | null;
  label: string;
}

interface ChipsProps {
  /** Names the group for screen readers, such as "Category". */
  label: string;
  options: ChipOption[];
  value: string | null;
  onChange: (value: string | null) => void;
}

/** A row of toggle buttons where exactly one is on, for picking a filter. */
export function Chips({ label, options, value, onChange }: ChipsProps) {
  return (
    <div className={styles.chips} role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value ?? ""}
          type="button"
          className={styles.chip}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
