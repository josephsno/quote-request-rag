import type { HTMLAttributes } from "react";

import styles from "./card.module.css";

type DivProps = HTMLAttributes<HTMLDivElement>;

const join = (...classes: (string | undefined)[]) => classes.filter(Boolean).join(" ");

/** A white panel with a border. Put CardHead, CardBody and CardFoot inside, in that order. */
export function Card({ className, ...props }: DivProps) {
  return <div className={join(styles.card, className)} {...props} />;
}

export function CardHead({ className, ...props }: DivProps) {
  return <div className={join(styles.head, className)} {...props} />;
}

export function CardBody({ className, ...props }: DivProps) {
  return <div className={join(styles.body, className)} {...props} />;
}

export function CardFoot({ className, ...props }: DivProps) {
  return <div className={join(styles.foot, className)} {...props} />;
}
