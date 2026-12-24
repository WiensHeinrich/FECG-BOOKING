"use client";

import { X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface RulesPopupProps {
  /** Überschrift im Fenster und zugleich der anklickbare Text */
  title: string;
  children: React.ReactNode;
}

/**
 * Anklickbares Wort, das den zugehörigen Text in einem Fenster öffnet.
 * Die Anmeldung bleibt dahinter stehen, alle Angaben bleiben erhalten.
 * Schließt sich beim Klick daneben, mit Escape, über das Kreuz oder den Knopf unten.
 */
export function RulesPopup({ title, children }: RulesPopupProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="text-link cursor-pointer text-[15px]">
          {title}
        </button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        data-rules-popup=""
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden rounded-2xl border-border bg-card p-0 sm:max-w-[640px]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-5 py-3 wide:px-6">
          <DialogTitle className="text-[20px] font-semibold leading-[1.3]">{title}</DialogTitle>
          <DialogClose
            aria-label="Schließen"
            className="-mr-1.5 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <X className="h-[18px] w-[18px]" aria-hidden="true" />
          </DialogClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 wide:px-6" tabIndex={0}>
          {children}
        </div>
        <div className="shrink-0 border-t border-border px-5 py-3 wide:px-6">
          <DialogClose className="btn-primary w-full cursor-pointer">Schließen</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}
