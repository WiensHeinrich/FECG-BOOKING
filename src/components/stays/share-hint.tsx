import type { ReactNode } from "react";
import { Users } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Hinweis, dass sich mehrere Familien jede Unterkunft teilen können.
 * Steht auf der Startseite, bei den Unterkünften, am Lageplan und in der Anmeldung.
 */
export function ShareHint({
  children,
  className,
  splitPayment = false,
}: {
  children?: ReactNode;
  className?: string;
  /** Getrennt zahlen ist freigeschaltet (Migration 018) */
  splitPayment?: boolean;
}) {
  return (
    <div
      data-share-hint=""
      className={cn(
        "flex items-start gap-3 rounded-xl border border-[#cfd9c6] bg-sage px-4 py-[14px] text-[15px] leading-[1.6] wide:px-5",
        className
      )}
    >
      <Users className="mt-[3px] h-[20px] w-[20px] shrink-0 text-primary" aria-hidden="true" />
      <p>
        <strong className="font-semibold">Unterkunft teilen:</strong> Jede Unterkunft könnt ihr euch
        mit anderen teilen und gemeinsam buchen, egal ob zwei Familien oder mehr. Entscheidend ist nur,
        dass die Personenzahl zur Unterkunft passt. Eine Person meldet alle an.{" "}
        {splitPayment
          ? "Den Betrag überweist ihr zusammen oder zwei Familien zahlen getrennt."
          : "Sie überweist auch den Betrag."}
        {children && <> {children}</>}
      </p>
    </div>
  );
}
