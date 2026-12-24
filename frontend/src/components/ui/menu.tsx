import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import type { IconName } from "@/components/ui/icon-shapes";

import styles from "./menu.module.css";

/** Space between the menu and its button, and between the menu and the window's edge. */
const GAP = 4;

interface MenuItem {
  label: string;
  icon: IconName;
  /** For something that removes data, such as Delete. */
  danger?: boolean;
  onSelect: () => void;
}

interface MenuProps {
  /** Read out for the button, which only shows three dots: "Actions for Air Compressor 100". */
  label: string;
  items: MenuItem[];
}

/**
 * A three-dots button that opens a short list of actions. The arrow keys, Home and End move
 * through them. Escape, Tab, scrolling or a click elsewhere closes the menu.
 */
export function Menu({ label, items }: MenuProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const id = useId();

  // Under the button with their right edges in line, or above it when there's no room.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!open || !menu || !buttonRef.current) return;
    const button = buttonRef.current.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = menu;
    const above = button.bottom + GAP + height > window.innerHeight && button.top > height + GAP;
    menu.style.left = `${Math.max(GAP, button.right - width)}px`;
    menu.style.top = `${above ? button.top - height - GAP : button.bottom + GAP}px`;
    menu.style.transformOrigin = above ? "100% 100%" : "100% 0";
    menu.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const hide = () => setOpen(false);
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      // The button closes the menu itself; closing here too would open it again.
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) hide();
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [open]);

  /** Focus goes back to the button first, so a dialog the action opens returns it there too. */
  function close() {
    buttonRef.current?.focus({ preventScroll: true });
    setOpen(false);
  }

  function onKeyDown(event: ReactKeyboardEvent) {
    const options = [...menuRef.current!.querySelectorAll<HTMLElement>("[role=menuitem]")];
    const current = options.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: (current + 1) % options.length,
      ArrowUp: (current - 1 + options.length) % options.length,
      Home: 0,
      End: options.length - 1,
    }[event.key];
    if (next !== undefined) {
      event.preventDefault();
      options[next]?.focus();
    } else if (event.key === "Escape" || event.key === "Tab") {
      close(); // Tab then moves on from the button, as if the menu weren't there
    }
  }

  return (
    <>
      <Button
        ref={buttonRef}
        variant="ghost"
        size="sm"
        className={styles.button}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown") return;
          event.preventDefault();
          setOpen(true);
        }}
      >
        <Icon name="more" />
      </Button>
      {open &&
        // In the body, so a scrolling table can't cut it off.
        createPortal(
          <div
            ref={menuRef}
            id={id}
            role="menu"
            aria-label={label}
            className={styles.menu}
            onKeyDown={onKeyDown}
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                tabIndex={-1}
                className={`${styles.item} ${item.danger ? styles.danger : ""}`}
                onClick={() => {
                  close();
                  item.onSelect();
                }}
              >
                <Icon name={item.icon} />
                {item.label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
