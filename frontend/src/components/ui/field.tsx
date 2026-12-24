import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/components/ui/icon-shapes";

import styles from "./field.module.css";

interface FieldProps {
  label: string;
  /** The id of the input inside, so the label and messages point at it. */
  htmlFor: string;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** A label, an input, and a hint or an error under it. The error replaces the hint. */
export function Field({ label, htmlFor, hint, error, className, children }: FieldProps) {
  return (
    <div className={[styles.field, className].filter(Boolean).join(" ")}>
      <label className={styles.label} htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <span className={styles.error} id={`${htmlFor}-message`} role="alert">
          {error}
        </span>
      ) : (
        hint && (
          <span className={styles.hint} id={`${htmlFor}-message`}>
            {hint}
          </span>
        )
      )}
    </div>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  mono?: boolean;
  /** Shown inside the input, on the left. */
  icon?: IconName;
}

export function Input({ invalid, mono, icon, className, ...props }: InputProps) {
  const input = (
    <input
      className={[styles.input, invalid && styles.invalid, mono && styles.mono, className]
        .filter(Boolean)
        .join(" ")}
      aria-invalid={invalid || undefined}
      aria-describedby={props.id ? `${props.id}-message` : undefined}
      {...props}
    />
  );
  if (!icon) return input;
  return (
    <div className={styles.withIcon}>
      <span className={styles.icon} aria-hidden="true">
        <Icon name={icon} />
      </span>
      {input}
    </div>
  );
}

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}

export function Textarea({ invalid, className, ...props }: TextareaProps) {
  return (
    <textarea
      className={[styles.textarea, invalid && styles.invalid, className].filter(Boolean).join(" ")}
      aria-invalid={invalid || undefined}
      aria-describedby={props.id ? `${props.id}-message` : undefined}
      {...props}
    />
  );
}
