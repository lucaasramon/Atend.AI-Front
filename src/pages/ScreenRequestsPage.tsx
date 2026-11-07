/**
 * Telão (Mídia): pedidos esperando aprovação e o que foi pedido hoje.
 * O aviso em tela cheia (ScreenApprovalAlert) aparece em qualquer tela; aqui fica o histórico.
 */
import { useCallback, useEffect, useState } from "react";
import { Baby, BookOpen, Car, Check, Loader2, MonitorPlay, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { KIND_LABEL, RequestKind, RequestStatus, ScreenRequest, screenApi } from "@/lib/screen";

const KIND_ICON: Record<RequestKind, typeof Baby> = { kid: Baby, car: Car, phrase: BookOpen };
const STATUS: Record<RequestStatus, { label: string; cls: string }> = {
  pending: { label: "Esperando", cls: "bg-red-600 text-white" },
  approved: { label: "Aprovado", cls: "bg-green-600 text-white" },
  rejected: { label: "Recusado", cls: "bg-muted text-foreground" },
  expired: { label: "Expirou", cls: "bg-muted text-muted-foreground" },
  failed: { label: "Telão falhou", cls: "bg-destructive text-destructive-foreground" },
  cancelled: { label: "Cancelado", cls: "bg-muted text-muted-foreground" },
};
const time = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export default function ScreenRequestsPage() {
  const { toast } = useToast();
  const [list, setList] = useState<ScreenRequest[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => screenApi.today().then(setList).catch(() => setList((l) => l || [])), []);
  useEffect(() => {
    load();
    const t = window.setInterval(load, 5000);
    return () => window.clearInterval(t);
  }, [load]);

  const decide = async (r: ScreenRequest, approve: boolean) => {
    setBusy(r.id);
    try {
      await (approve ? screenApi.approve(r.id) : screenApi.reject(r.id));
      toast({ title: approve ? "No telão!" : "Pedido recusado" });
    } catch (e) {
      toast({ title: "Não foi possível", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
      load();
    }
  };

  if (!list) return <div className="flex justify-center py-10"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  const pending = list.filter((r) => r.status === "pending");
  const done = list.filter((r) => r.status !== "pending");

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <p className="text-sm text-muted-foreground">
        Nada vai para o telão sem alguém da Mídia aprovar. Quando chega um pedido, ele aparece em tela cheia (com som) em qualquer tela da plataforma.
      </p>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold flex items-center gap-2"><MonitorPlay className="w-5 h-5 text-red-600" />Esperando aprovação</h2>
        {pending.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-muted-foreground">Nenhum pedido esperando.</p>
        ) : (
          pending.map((r) => {
            const Icon = KIND_ICON[r.kind];
            return (
              <div key={r.id} className="rounded-xl border-2 border-red-500 p-4 space-y-3">
                <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                  <Icon className="w-4 h-4" />{KIND_LABEL[r.kind]}{r.requested_by_name && ` · ${r.requested_by_name}`} · {time(r.requested_at)}
                </p>
                <div className="rounded-lg bg-black text-white p-4 text-lg font-bold text-center">{r.screen_text}</div>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="outline" className="h-12" disabled={!!busy} onClick={() => decide(r, false)}><X className="w-5 h-5 mr-1.5" />Recusar</Button>
                  <Button className="h-12 bg-green-600 hover:bg-green-700 text-white" disabled={!!busy} onClick={() => decide(r, true)}>
                    {busy === r.id ? <Loader2 className="w-5 h-5 mr-1.5 animate-spin" /> : <Check className="w-5 h-5 mr-1.5" />}Aprovar e mostrar
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </section>

      {done.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Hoje</h2>
          {done.map((r) => {
            const Icon = KIND_ICON[r.kind];
            const st = STATUS[r.status];
            return (
              <div key={r.id} className="flex items-start gap-3 rounded-lg border border-border bg-card p-3">
                <Icon className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium break-words">{r.screen_text}</p>
                  <p className="text-xs text-muted-foreground">
                    {time(r.requested_at)}{r.requested_by_name && ` · pedido por ${r.requested_by_name}`}
                    {r.decided_by_name && ` · ${r.status === "rejected" ? "recusado" : "aprovado"} por ${r.decided_by_name}`}
                  </p>
                  {r.status === "failed" && r.error && <p className="text-xs text-destructive">{r.error}</p>}
                </div>
                <Badge className={`${st.cls} shrink-0`}>{st.label}</Badge>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
