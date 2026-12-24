import { useSyncExternalStore } from "react";

import { Icon } from "@/components/ui/icon";
import { dismissToast, getToasts, subscribeToToasts } from "@/lib/toast";

import styles from "./toaster.module.css";

/** Shows the toasts from toast(), bottom left. Put it once in the layout. */
export function Toaster() {
  const toasts = useSyncExternalStore(subscribeToToasts, getToasts);
  return (
    <div className={styles.region} role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={styles.toast}>
          <Icon name="check" />
          <span>{t.message}</span>
          <button className={styles.close} aria-label="Dismiss" onClick={() => dismissToast(t.id)}>
            <Icon name="close" />
          </button>
        </div>
      ))}
    </div>
  );
}
