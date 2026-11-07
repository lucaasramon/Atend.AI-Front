/**
 * Aviso para a Mídia: alguém pediu para mostrar algo no telão.
 * Fica por cima de qualquer tela (inclusive a projeção), com som repetido, vibração, título da aba piscando
 * e notificação do sistema, até alguém da Mídia aprovar ou recusar. Some sozinho quando outra pessoa responder.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Bell, Check, Loader2, MonitorPlay, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { KIND_LABEL, ScreenRequest, screenApi } from "@/lib/screen";

/** De quanto em quanto tempo pergunta se há pedido novo */
const POLL_MS = 4000;
/** Intervalo do som enquanto houver pedido esperando */
const BEEP_EVERY_MS = 3000;
const ALERT_TITLE = "🔴 TELÃO: aprovar!";

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
const ago = (iso: string) => {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  return s < 60 ? `há ${s} s` : `há ${Math.floor(s / 60)} min`;
};

/** Som de alerta (o navegador só deixa tocar depois de um toque na página: destrava no primeiro toque) */
function useBeep() {
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => {
    const unlock = () => {
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!ctx.current && AC) ctx.current = new AC();
        ctx.current?.resume().catch(() => {});
      } catch {
        /* sem som neste aparelho */
      }
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);
  return useCallback(() => {
    const ac = ctx.current;
    if (!ac || ac.state !== "running") return;
    // Dois toques agudos: "pi-pi"
    [0, 0.22].forEach((offset, i) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "square";
      osc.frequency.value = i === 0 ? 1046 : 1318;
      gain.gain.setValueAtTime(0.0001, ac.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.35, ac.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + offset + 0.18);
      osc.connect(gain).connect(ac.destination);
      osc.start(ac.currentTime + offset);
      osc.stop(ac.currentTime + offset + 0.2);
    });
  }, []);
}

/** Notificação do sistema (Windows/celular), mesmo com a plataforma em outra aba */
async function systemNotify(r: ScreenRequest) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const title = `📺 Pedido para o telão · ${KIND_LABEL[r.kind]}`;
  const options = {
    body: `“${r.screen_text}”${r.requested_by_name ? `\nPedido por ${r.requested_by_name}` : ""}\nToque para aprovar ou recusar.`,
    tag: `telao-${r.id}`,
    requireInteraction: true,
    icon: "/icons/icon-192.png",
    data: { url: "/admin/telao" },
  } as NotificationOptions;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) return void (await reg.showNotification(title, options));
    new Notification(title, options);
  } catch {
    /* navegador sem notificação */
  }
}

export default function ScreenApprovalAlert() {
  const { user } = useAuth();
  const { toast } = useToast();
  const location = useLocation();
  const beep = useBeep();
  const [pending, setPending] = useState<ScreenRequest[]>([]);
  const [hidden, setHidden] = useState<Set<string>>(new Set()); // pedidos que a pessoa escondeu por enquanto
  const [busy, setBusy] = useState<string | null>(null);
  const [perm, setPerm] = useState<NotificationPermission | "unsupported">(() => ("Notification" in window ? Notification.permission : "unsupported"));
  const [, tick] = useState(0);
  const seen = useRef<Set<string>>(new Set());
  const media = !!user?.media_access;

  // Pergunta ao servidor se há pedido novo
  useEffect(() => {
    if (!media) return;
    let stop = false;
    let running = false;
    const load = async () => {
      if (running) return;
      running = true;
      try {
        const list = await screenApi.pending();
        if (stop) return;
        setPending(list);
        for (const r of list) {
          if (!seen.current.has(r.id)) {
            seen.current.add(r.id);
            systemNotify(r);
            navigator.vibrate?.([300, 150, 300, 150, 300]);
          }
        }
      } catch {
        /* sem internet: tenta na próxima */
      } finally {
        running = false;
      }
    };
    load();
    const t = window.setInterval(load, POLL_MS);
    return () => {
      stop = true;
      window.clearInterval(t);
    };
  }, [media]);

  const visible = pending.filter((r) => !hidden.has(r.id));
  const any = pending.length > 0;

  // Som repetido e título da aba piscando enquanto houver pedido esperando
  useEffect(() => {
    if (!any) return;
    beep();
    const original = document.title.replace(ALERT_TITLE, "").trim() || "D.Sync";
    let on = false;
    const s = window.setInterval(beep, BEEP_EVERY_MS);
    const t = window.setInterval(() => {
      on = !on;
      document.title = on ? ALERT_TITLE : original;
      tick((n) => n + 1); // atualiza "há X s" e o tempo para expirar
    }, 1000);
    return () => {
      window.clearInterval(s);
      window.clearInterval(t);
      document.title = original;
    };
  }, [any, beep]);

  const decide = async (r: ScreenRequest, approve: boolean) => {
    setBusy(r.id);
    try {
      await (approve ? screenApi.approve(r.id) : screenApi.reject(r.id));
      toast({ title: approve ? "No telão!" : "Pedido recusado", description: approve ? `“${r.screen_text}”` : undefined });
    } catch (e) {
      toast({ title: approve ? "Não foi para o telão" : "Não foi possível recusar", description: (e as Error).message, variant: "destructive" });
    } finally {
      setPending((list) => list.filter((x) => x.id !== r.id));
      setBusy(null);
    }
  };

  const askPermission = async () => {
    if (!("Notification" in window)) return;
    setPerm(await Notification.requestPermission());
  };

  // O navegador só deixa pedir a permissão depois de um toque: pede sozinho no primeiro toque da pessoa da Mídia
  // (o botão "Ativar avisos" fica só se ela fechar a janelinha sem responder)
  useEffect(() => {
    if (!media || perm !== "default") return;
    const once = () => {
      window.removeEventListener("pointerdown", once);
      Notification.requestPermission().then(setPerm).catch(() => {});
    };
    window.addEventListener("pointerdown", once);
    return () => window.removeEventListener("pointerdown", once);
  }, [media]);

  if (!media) return null;

  // No púlpito, quem prega não é interrompido pela tela cheia: só o aviso no canto
  const quiet = location.pathname.startsWith("/pulpito");
  const main = quiet ? undefined : visible[0];

  return (
    <>
      {/* Ativar notificações do sistema neste aparelho (uma vez) */}
      {perm === "default" && (
        <button
          onClick={askPermission}
          className="fixed bottom-4 left-4 z-[190] flex items-center gap-2 rounded-full bg-primary text-primary-foreground px-4 py-2.5 text-sm font-medium shadow-lg hover:opacity-90"
        >
          <Bell className="w-4 h-4" />Ativar avisos do telão neste aparelho
        </button>
      )}

      {/* Escondido (ou no púlpito): botão vermelho piscando no canto */}
      {any && !main && (
        <button
          onClick={() => setHidden(new Set())}
          className="fixed bottom-4 right-4 z-[190] flex items-center gap-2 rounded-full bg-red-600 text-white px-5 py-3 text-base font-bold shadow-2xl animate-pulse ring-4 ring-red-400/60"
        >
          <MonitorPlay className="w-5 h-5" />
          {pending.length === 1 ? "1 pedido para o telão" : `${pending.length} pedidos para o telão`}
        </button>
      )}

      {/* Tela cheia: impossível não ver */}
      {main && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/85 backdrop-blur-sm p-4" role="alertdialog" aria-modal="true" aria-labelledby="telao-title">
          <div className="absolute inset-0 pointer-events-none border-[10px] border-red-600 animate-pulse" />
          <div className="relative w-full max-w-xl rounded-2xl bg-background shadow-2xl overflow-hidden">
            <div className="bg-red-600 text-white px-5 py-4 flex items-center gap-3">
              <MonitorPlay className="w-8 h-8 shrink-0 animate-pulse" />
              <div className="min-w-0 flex-1">
                <p id="telao-title" className="text-xl sm:text-2xl font-black uppercase tracking-wide">Pedido para o telão</p>
                <p className="text-sm opacity-90">
                  {KIND_LABEL[main.kind]}
                  {main.requested_by_name && ` · ${main.requested_by_name}`} · {ago(main.requested_at)}
                </p>
              </div>
              {pending.length > 1 && <span className="rounded-full bg-white text-red-600 font-bold px-3 py-1 text-sm shrink-0">+{pending.length - 1}</span>}
            </div>

            <div className="p-5 space-y-4">
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1.5">Vai aparecer no telão:</p>
                <div className="rounded-xl bg-black text-white p-5 text-xl sm:text-2xl font-bold text-center leading-snug break-words">{main.screen_text}</div>
              </div>
              <p className="text-sm text-muted-foreground text-center">
                Se ninguém da Mídia responder, o pedido expira em <b className="tabular-nums">{clock(Math.max(0, main.expires_in_sec))}</b>.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Button variant="outline" className="h-16 text-lg order-2 sm:order-1" disabled={!!busy} onClick={() => decide(main, false)}>
                  <X className="w-6 h-6 mr-2" />Recusar
                </Button>
                <Button className="h-16 text-lg bg-green-600 hover:bg-green-700 text-white order-1 sm:order-2" disabled={!!busy} onClick={() => decide(main, true)}>
                  {busy === main.id ? <Loader2 className="w-6 h-6 mr-2 animate-spin" /> : <Check className="w-6 h-6 mr-2" />}
                  Aprovar e mostrar
                </Button>
              </div>
              <button className="w-full text-sm text-muted-foreground underline" onClick={() => setHidden(new Set(pending.map((r) => r.id)))}>
                Esconder por enquanto (fica um aviso vermelho no canto)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
