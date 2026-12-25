"use client";

import { useRef, useState } from "react";
import { X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";

interface ConsentFieldProps {
  /** Kennung der Zustimmung, z. B. "datenschutz" */
  name: string;
  /** Überschrift im Fenster und zugleich der anklickbare Text */
  title: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  /** Rest des Satzes nach dem anklickbaren Text */
  after: string;
  /** Wird im Fenster direkt über dem Zustimmungsknopf wiederholt */
  summary?: string;
  /** Vollständiger Text im Fenster */
  children: React.ReactNode;
}

/**
 * Zustimmung mit Lesefenster: Der Haken lässt sich nicht direkt setzen. Ein Klick auf das
 * Kästchen oder den Text öffnet das Fenster, erst "Gelesen, ich stimme zu" setzt den Haken.
 * Schließen ohne Zustimmung lässt das Kästchen leer. Wegnehmen geht direkt am Kästchen.
 */
export function ConsentField({
  name,
  title,
  checked,
  onCheckedChange,
  after,
  summary,
  children,
}: ConsentFieldProps) {
  const [open, setOpen] = useState(false);
  // Beim Öffnen festgehalten, damit der Knopf beim Ausblenden nicht umspringt
  const [askConsent, setAskConsent] = useState(true);
  const checkboxRef = useRef<HTMLInputElement>(null);

  function openWindow() {
    setAskConsent(!checked);
    setOpen(true);
  }

  return (
    <div>
      <label className="flex items-start gap-[9px] text-[15px]">
        <input
          ref={checkboxRef}
          type="checkbox"
          className="mt-0.5 h-[17px] w-[17px] shrink-0 accent-primary"
          checked={checked}
          onChange={(e) => {
            if (e.target.checked) openWindow();
            else onCheckedChange(false);
          }}
          data-consent={name}
          required
        />
        <span>
          Ich akzeptiere die{" "}
          <button
            type="button"
            className="text-link cursor-pointer text-[15px]"
            aria-haspopup="dialog"
            onClick={openWindow}
          >
            {title}
          </button>
          {after}
        </span>
      </label>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          aria-describedby={undefined}
          data-rules-popup={name}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            checkboxRef.current?.focus();
          }}
          className="flex max-h-[84dvh] flex-col gap-0 overflow-hidden rounded-2xl border-border bg-card p-0 sm:max-w-[640px]"
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-2 wide:px-6">
            <DialogTitle className="text-[20px] font-semibold leading-[1.3]">{title}</DialogTitle>
            <DialogClose
              aria-label={askConsent ? "Schließen ohne Zustimmung" : "Schließen"}
              className="-mr-2.5 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-foreground hover:bg-muted"
            >
              <X className="h-[22px] w-[22px]" aria-hidden="true" />
            </DialogClose>
          </div>
          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 wide:px-6"
            tabIndex={0}
          >
            {children}
          </div>
          <div className="shrink-0 border-t border-border px-5 py-3 wide:px-6">
            {askConsent ? (
              <>
                {summary && <p className="mb-2.5 text-[14px] leading-snug">{summary}</p>}
                <button
                  type="button"
                  className="btn-primary w-full cursor-pointer"
                  data-consent-accept=""
                  onClick={() => {
                    onCheckedChange(true);
                    setOpen(false);
                  }}
                >
                  Gelesen, ich stimme zu
                </button>
              </>
            ) : (
              <DialogClose className="btn-primary w-full cursor-pointer">Schließen</DialogClose>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
