"use client";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { MoreIcon } from "./icons";

export type MenuItem = { text: ReactNode; run: () => void };
/** The designed menu behind the "More" button. Arrow keys move, Escape closes and goes back to the button. */
export function MoreMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false), id = useId(), box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const close = () => { setOpen(false); button.current?.focus(); };
  return (
    <div className="more">
      <button ref={button} type="button" className="icon-btn" aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}><MoreIcon /></button>
      {open && (
        <div ref={box} id={id} className="menu" role="menu" aria-label={label} onKeyDown={(e) => {
          const all = [...box.current!.querySelectorAll<HTMLElement>('[role="menuitem"]')], at = all.indexOf(document.activeElement as HTMLElement);
          const to = { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key];
          if (to !== undefined) { e.preventDefault(); all[to]!.focus(); }
          else if (e.key === "Escape") { e.preventDefault(); close(); }
          else if (e.key === "Tab") setOpen(false);
        }}>
          {items.map((item, i) => <button key={i} type="button" role="menuitem" tabIndex={-1} onClick={() => { close(); item.run(); }}>{item.text}</button>)}
        </div>
      )}
    </div>
  );
}
