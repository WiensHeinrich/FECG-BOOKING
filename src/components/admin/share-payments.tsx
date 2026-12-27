"use client";

import { useState } from "react";
import { CheckCircle, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { useReturnToList } from "@/components/admin/use-return-to-list";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { confirmSharePayment, revertSharePayment } from "@/lib/actions/admin";
import type { Payer, ReservationShare, ReservationStatus } from "@/lib/types/database";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";

/** Getrennt zahlen: beide Anteile mit eigenem Knopf zum Bestätigen und Zurücknehmen */
export function SharePayments({
  reservationId,
  status,
  shares,
}: {
  reservationId: string;
  status: ReservationStatus;
  shares: ReservationShare[];
}) {
  const returnToList = useReturnToList(reservationId);
  const [loading, setLoading] = useState(false);
  /** Familie, deren Zahlung zurückgenommen werden soll (Rückfrage offen) */
  const [revert, setRevert] = useState<Payer | null>(null);
  const canChange = status === "reserviert" || status === "bestaetigt";
  const paidCount = shares.filter((s) => s.paid_at).length;

  async function confirm(share: ReservationShare) {
    setLoading(true);
    const result = await confirmSharePayment(reservationId, share.payer);
    if (result.error) {
      toast.error(result.error);
      setLoading(false);
      return;
    }
    toast.success(
      result.booked
        ? "Beide Familien haben bezahlt. Das Haus ist jetzt fest gebucht."
        : `Zahlung von ${share.first_name} ${share.last_name} bestätigt. Der zweite Anteil fehlt noch.`
    );
    returnToList();
  }

  async function undo(payer: Payer) {
    setLoading(true);
    const result = await revertSharePayment(reservationId, payer);
    if (result.error) {
      toast.error(result.error);
      setLoading(false);
      return;
    }
    toast.success("Zahlung zurückgenommen.");
    returnToList();
  }

  return (
    <Card data-share-payments="">
      <CardHeader>
        <CardTitle className="text-base">Getrennte Zahlungen ({paidCount} von {shares.length} bezahlt)</CardTitle>
        <p className="text-sm text-muted-foreground">
          Zwei Familien teilen sich das Haus. Fest gebucht ist es erst, wenn beide bezahlt haben.
        </p>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2">
        {shares.map((s) => (
          <div key={s.payer} className="space-y-3 rounded-md border p-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  {s.first_name} {s.last_name}
                </p>
                <p className="text-muted-foreground [overflow-wrap:anywhere]">
                  {s.payer === 1 ? "Kontaktperson" : "Zweite Familie"} · {s.email}
                </p>
              </div>
              <Badge variant={s.paid_at ? "default" : "outline"}>{s.paid_at ? "Bezahlt" : "Offen"}</Badge>
            </div>
            <p className="text-xl font-semibold">{formatCurrency(s.amount)}</p>
            <p className="text-muted-foreground [overflow-wrap:anywhere]">
              Verwendungszweck: <span className="font-medium text-foreground">{s.payment_reference}</span>
            </p>
            {s.paid_at && <p className="text-muted-foreground">Bestätigt am {formatDateTime(s.paid_at)}</p>}

            {!s.paid_at && status === "reserviert" && (
              <Button onClick={() => confirm(s)} disabled={loading} className="w-full">
                <CheckCircle className="mr-2 h-4 w-4" />
                Zahlung bestätigen
              </Button>
            )}
            {s.paid_at && canChange && revert !== s.payer && (
              <Button variant="outline" onClick={() => setRevert(s.payer)} disabled={loading} className="w-full">
                <Undo2 className="mr-2 h-4 w-4" />
                Zahlung zurücknehmen
              </Button>
            )}
            {s.paid_at && canChange && revert === s.payer && (
              <div className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-3">
                <p className="text-amber-800">
                  Zahlung wirklich zurücknehmen?
                  {status === "bestaetigt" && " Das Haus ist dann nicht mehr fest gebucht, sondern nur reserviert."}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    className="border-amber-400 text-amber-800 hover:bg-amber-100"
                    onClick={() => undo(s.payer)}
                    disabled={loading}
                  >
                    Ja, zurücknehmen
                  </Button>
                  <Button variant="ghost" onClick={() => setRevert(null)} disabled={loading}>
                    Abbrechen
                  </Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
