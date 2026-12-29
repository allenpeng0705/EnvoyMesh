import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { useT } from "../../context/I18nContext.js";
import { CloseIcon } from "../../icons.js";
import { ModalPortal } from "../ModalPortal.js";

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function EnvoyAiModal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const t = useT();
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const node = panel.current;
    if (node && !node.contains(document.activeElement)) node.focus();
    return () => before?.focus?.();
  }, []);

  // Bring focus back after a nested dialog closes.
  useEffect(() => {
    const node = panel.current;
    if (node && document.activeElement === document.body) node.focus();
  });

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const node = panel.current;
    // Nested dialogs render elsewhere but still bubble through React.
    if (!node || !node.contains(e.target as Node)) return;
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const items = [...node.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === node)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <ModalPortal>
      <div className="modal-overlay" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        <section ref={panel} tabIndex={-1} className="modal-panel envoy-ai-modal" role="dialog" aria-modal="true" aria-label={title} onKeyDown={onKeyDown}>
          <header className="modal-header">
            <h2>{title}</h2>
            <button type="button" className="modal-close" aria-label={t("common.close")} onClick={onClose}>
              <CloseIcon size={16} />
            </button>
          </header>
          {children}
        </section>
      </div>
    </ModalPortal>
  );
}
