import { Link, type LinkProps } from "react-router";

import type { ButtonVariant } from "./button";
import styles from "./button.module.css";

interface ButtonLinkProps extends LinkProps {
  variant?: ButtonVariant;
  size?: "md" | "sm";
}

/** A link that looks like a button: for going somewhere, such as "Edit" or "+ Add product". */
export function ButtonLink({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: ButtonLinkProps) {
  const classes = [styles.btn, styles[variant], size === "sm" && styles.sm, className];
  return <Link className={classes.filter(Boolean).join(" ")} {...props} />;
}
