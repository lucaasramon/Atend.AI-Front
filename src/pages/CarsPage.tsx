/**
 * Placa no telão: tela feita para ser muito simples.
 * Escreve a placa → vê exatamente o que vai aparecer → toca em "Enviar para o telão" → a Mídia aprova.
 * Quem usa: quem está escalado no Estacionamento no dia e o admin.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Car, Clock, Loader2, MonitorOff, MonitorPlay, RotateCcw, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CarCall, PLATE_RE, carPreview, carsApi, cleanPlate, formatPlate } from "@/lib/cars";
import { ScreenRequest, requestStatusText, screenApi } from "@/lib/screen";

/** A lista se atualiza sozinha (outra pessoa da escala pode ter chamado) */
const REFRESH_MS = 10_000;
/** Com pedido esperando a Mídia, atualiza mais rápido */
const REFRESH_WAITING_MS = 3_000;

const errMsg = (e: unknown) => {
  const err = e as Error & { status?: number };
  return err.status ? err.message : "Sem internet neste aparelho. Tente de novo.";
};

const time = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export default function CarsPage() {
  const { toast } = useToast();
  const [calls, setCalls] = useState<CarCall[] | null>(null);
  const [requests, setRequests] = useState<(ScreenRequest & { payload: { plate: string } })[]>([]);
  const [screenEnabled, setScreenEnabled] = useState(false);
  const [callSeconds, setCallSeconds] = useState(60);
  const [loadError, setLoadError] = useState("");
  const [fetchedAt, setFetchedAt] = useState(Date.now());
  const [now, setNow] = useState(Date.now());

  const [plate, setPlate] = useState("");
  const [sending, setSending] = useState<string | null>(null); // placa indo, ou id da chamada saindo
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (quiet = false) => {
    try {
      const r = await carsApi.list();
      setCalls(r.calls);
      setRequests(r.requests || []);
      setScreenEnabled(r.screen_enabled);
      setCallSeconds(r.call_seconds);
      setFetchedAt(Date.now());
      setLoadError("");
    } catch (e) {
      if (!quiet) setLoadError(errMsg(e));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  const waiting = requests.some((r) => r.status === "pending");
  useEffect(() => {
    const t = window.setInterval(() => load(true), waiting ? REFRESH_WAITING_MS : REFRESH_MS);
    return () => window.clearInterval(t);
  }, [load, waiting]);

  // Relógio da contagem "some em X segundos"
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const leftSec = (c: CarCall) => (c.calling_left_sec ? Math.max(0, c.calling_left_sec - Math.floor((now - fetchedAt) / 1000)) : 0);
  const valid = PLATE_RE.test(plate);
  const minutes = Math.round(callSeconds / 60) || 1;

  const show = async (p: string) => {
    if (sending !== null) return;
    if (!PLATE_RE.test(p)) {
      toast({ title: "Confira a placa", description: "3 letras e 4 números. Ex.: ABC-1234 ou ABC1D23", variant: "destructive" });
      inputRef.current?.focus();
      return;
    }
    setSending(p);
    try {
      await carsApi.call(p);
      toast({ title: `Placa ${formatPlate(p)} enviada para a Mídia`, description: "Quando a Mídia aprovar, aparece no telão." });
      setPlate("");
      await load(true);
    } catch (e) {
      toast({ title: "Não foi possível enviar", description: errMsg(e), variant: "destructive" });
    } finally {
      setSending(null);
    }
  };

  const cancel = async (r: ScreenRequest) => {
    if (sending !== null) return;
    setSending(r.id);
    try {
      await screenApi.cancel(r.id);
      toast({ title: "Pedido cancelado" });
      await load(true);
    } catch (e) {
      toast({ title: "Não foi possível cancelar", description: errMsg(e), variant: "destructive" });
    } finally {
      setSending(null);
    }
  };

  const stop = async (c: CarCall) => {
    if (sending !== null) return;
    setSending(c.id);
    try {
      await carsApi.stop(c.id);
      toast({ title: `Placa ${formatPlate(c.plate)} saiu do telão` });
      await load(true);
    } catch (e) {
      toast({ title: "Não foi possível tirar do telão", description: errMsg(e), variant: "destructive" });
    } finally {
      setSending(null);
    }
  };

  if (loadError && !calls) {
    return <p className="text-lg text-destructive text-center py-10">{loadError}</p>;
  }
  if (!calls) {
    return <div className="flex justify-center py-10"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  const onScreen = calls.filter((c) => leftSec(c) > 0);
  const earlier = calls.filter((c) => leftSec(c) === 0);

  return (
    <div className="max-w-2xl mx-auto space-y-8 text-lg pb-10">
      {!screenEnabled && (
        <p className="rounded-lg bg-amber-500/10 border border-amber-500/40 p-3 text-base">
          O telão ainda não está ligado à plataforma. Avise o administrador.
        </p>
      )}

      {/* Escrever a placa */}
      <section className="space-y-4">
        <h2 className="flex items-center gap-3 text-xl font-bold">
          <Car className="w-7 h-7 text-primary" />Qual a placa do carro?
        </h2>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); show(plate); }}>
          <Input
            ref={inputRef}
            className="h-20 text-4xl font-black tracking-[0.2em] text-center uppercase"
            placeholder="ABC-1234"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
            value={formatPlate(plate)}
            onChange={(e) => setPlate(cleanPlate(e.target.value))}
          />

          {/* O que vai aparecer, igual ao telão */}
          {plate && (
            <div className="space-y-1.5">
              <p className="text-base font-medium">{valid ? "Vai aparecer no telão:" : "Continue escrevendo a placa…"}</p>
              <div className={`rounded-lg p-4 text-xl font-semibold text-center ${valid ? "bg-black text-white" : "bg-muted text-muted-foreground"}`}>
                {carPreview(plate)}
              </div>
            </div>
          )}

          <Button type="submit" className="w-full h-16 text-xl" disabled={!screenEnabled || sending !== null || !valid}>
            {sending === plate && plate ? <Loader2 className="w-6 h-6 mr-2 animate-spin" /> : <MonitorPlay className="w-6 h-6 mr-2" />}
            Enviar para o telão
          </Button>
          <p className="text-sm text-muted-foreground text-center">A Mídia aprova antes de aparecer. Depois, a placa some sozinha do telão em {minutes} minuto.</p>
        </form>
      </section>

      {/* Pedidos: esperando a Mídia, ou que não foram */}
      {requests.length > 0 && (
        <section className="space-y-3">
          {requests.map((r) => {
            const pendingNow = r.status === "pending";
            return (
              <div key={r.id} className={`rounded-xl border-2 p-4 space-y-3 ${pendingNow ? "border-dashed border-sky-500 bg-sky-500/10" : "border-border bg-card"}`}>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-3xl font-black tracking-wider">{formatPlate(r.payload.plate)}</span>
                  {pendingNow && <Clock className="w-6 h-6 text-sky-600 animate-pulse shrink-0" />}
                </div>
                <p className={`text-base font-semibold ${pendingNow ? "text-sky-700 dark:text-sky-400" : "text-destructive"}`}>{requestStatusText(r)}</p>
                {pendingNow ? (
                  <Button variant="outline" className="w-full h-14 text-lg" disabled={sending !== null} onClick={() => cancel(r)}>
                    {sending === r.id ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <X className="w-5 h-5 mr-2" />}Cancelar pedido
                  </Button>
                ) : (
                  r.status !== "cancelled" && (
                    <Button variant="secondary" className="w-full h-14 text-lg" disabled={!screenEnabled || sending !== null} onClick={() => show(r.payload.plate)}>
                      <RotateCcw className="w-5 h-5 mr-2" />Pedir de novo
                    </Button>
                  )
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* No telão agora */}
      {onScreen.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">No telão agora</h2>
          {onScreen.map((c) => (
            <div key={c.id} className="rounded-xl border-2 border-amber-500 bg-amber-500/10 p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-3xl font-black tracking-wider">{formatPlate(c.plate)}</span>
                <span className="flex items-center gap-1.5 text-base font-semibold text-amber-700 dark:text-amber-400">
                  <MonitorPlay className="w-5 h-5" />some em {leftSec(c)} s
                </span>
              </div>
              <Button variant="outline" className="w-full h-14 text-lg" disabled={sending !== null} onClick={() => stop(c)}>
                {sending === c.id ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <MonitorOff className="w-5 h-5 mr-2" />}
                Tirar do telão
              </Button>
            </div>
          ))}
        </section>
      )}

      {/* Chamadas de hoje: para chamar de novo se o dono não apareceu */}
      {earlier.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">Chamadas de hoje</h2>
          {earlier.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
              <div className="flex-1 min-w-0">
                <p className="text-2xl font-black tracking-wider">{formatPlate(c.plate)}</p>
                <p className="text-sm text-muted-foreground truncate">
                  {time(c.called_at)}{c.called_by_name && ` · ${c.called_by_name}`}
                </p>
              </div>
              <Button variant="secondary" className="h-14 text-base shrink-0" disabled={!screenEnabled || sending !== null} onClick={() => show(c.plate)}>
                {sending === c.plate ? <Loader2 className="w-5 h-5 mr-1.5 animate-spin" /> : <RotateCcw className="w-5 h-5 mr-1.5" />}
                Chamar de novo
              </Button>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
