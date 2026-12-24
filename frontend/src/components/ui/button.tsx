import type { ComponentProps } from "react";

import styles from "./button.module.css";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant;
  size?: "md" | "sm";
  /** Shows a spinner and blocks clicks while an action runs. */
  loading?: boolean;
}

/** A button that does something. To go somewhere, use ButtonLink. */
export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  className,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  const classes = [
    styles.btn,
    styles[variant],
    size === "sm" && styles.sm,
    loading && styles.loading,
    className,
  ];
  return (
    <button
      type={type}
      className={classes.filter(Boolean).join(" ")}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    />
  );
}
