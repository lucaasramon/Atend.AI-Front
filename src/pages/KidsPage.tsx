/**
 * Sala das crianças: tela feita para ser muito simples (letra grande, botões grandes, poucos passos).
 * 1. Escolher o culto  2. Escrever o nome da criança (o código sai sozinho)  3. Chamar o responsável no telão
 * O telão mostra só o código da criança, nunca o nome.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock, Loader2, MonitorOff, MonitorPlay, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { KidChild, KidsEvent, callPreview, eventWhen, kidsApi } from "@/lib/kids";
import { requestStatusText } from "@/lib/screen";

const EVENT_KEY = "kids:event";
/** De quanto em quanto tempo a lista se atualiza (outra professora pode ter adicionado ou chamado) */
const REFRESH_MS = 10_000;
/** Com pedido esperando a Mídia, atualiza mais rápido para mostrar logo que aprovarem */
const REFRESH_WAITING_MS = 3_000;

const errMsg = (e: unknown) => {
  const err = e as Error & { status?: number };
  return err.status ? err.message : "Sem internet neste aparelho. Tente de novo.";
};

/** Evento que está acontecendo agora ou o próximo de hoje */
function pickToday(events: KidsEvent[]): KidsEvent | null {
  const today = new Date().toLocaleDateString("en-CA");
  const todays = events.filter((e) => new Date(e.starts_at).toLocaleDateString("en-CA") === today);
  if (!todays.length) return null;
  const now = Date.now();
  const running = todays.filter((e) => new Date(e.starts_at).getTime() <= now && (!e.ends_at || new Date(e.ends_at).getTime() >= now));
  if (running.length) return running[running.length - 1];
  return todays.find((e) => new Date(e.starts_at).getTime() > now) || todays[todays.length - 1];
}

const StepTitle = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <h2 className="flex items-center gap-3 text-xl font-bold">
    <span className="w-9 h-9 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-lg shrink-0">{n}</span>
    {children}
  </h2>
);

export default function KidsPage() {
  const { toast } = useToast();
  const [events, setEvents] = useState<KidsEvent[] | null>(null);
  const [screenEnabled, setScreenEnabled] = useState(false);
  const [callSeconds, setCallSeconds] = useState(60);
  const [eventId, setEventId] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [children, setChildren] = useState<KidChild[]>([]);
  const [loadingChildren, setLoadingChildren] = useState(false);
  const [fetchedAt, setFetchedAt] = useState(Date.now());
  const [now, setNow] = useState(Date.now());

  const [name, setName] = useState("");
  const [ownCode, setOwnCode] = useState(false);
  const [code, setCode] = useState("");
  const [adding, setAdding] = useState(false);
  const [lastAdded, setLastAdded] = useState<KidChild | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState("");
  const [toCall, setToCall] = useState<KidChild | null>(null);
  const [calling, setCalling] = useState<string | null>(null); // id da criança indo/saindo do telão
  const [toEdit, setToEdit] = useState<KidChild | null>(null);
  const [editName, setEditName] = useState("");
  const [editCode, setEditCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [toRemove, setToRemove] = useState<KidChild | null>(null);

  // Eventos: escolhe sozinho o culto de hoje (ou o último escolhido neste aparelho)
  useEffect(() => {
    kidsApi
      .events()
      .then((r) => {
        setEvents(r.events);
        setScreenEnabled(r.screen_enabled);
        setCallSeconds(r.call_seconds);
        let saved: string | null = null;
        try {
          saved = localStorage.getItem(EVENT_KEY);
        } catch {
          /* nada */
        }
        const today = pickToday(r.events);
        const chosen = today?.id || (saved && r.events.some((e) => e.id === saved) ? saved : null);
        setEventId(chosen);
        setChoosing(!chosen);
      })
      .catch((e) => setLoadError(errMsg(e)));
  }, []);

  const loadChildren = useCallback(async (id: string, quiet = false) => {
    if (!quiet) setLoadingChildren(true);
    try {
      setChildren(await kidsApi.children(id));
      setFetchedAt(Date.now());
    } catch (e) {
      if (!quiet) toast({ title: "Não foi possível carregar as crianças", description: errMsg(e), variant: "destructive" });
    } finally {
      setLoadingChildren(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!eventId) return;
    try {
      localStorage.setItem(EVENT_KEY, eventId);
    } catch {
      /* nada */
    }
    setChildren([]);
    setLastAdded(null);
    loadChildren(eventId);
  }, [eventId, loadChildren]);

  const waiting = children.some((c) => c.request?.status === "pending");
  useEffect(() => {
    if (!eventId) return;
    const t = window.setInterval(() => loadChildren(eventId, true), waiting ? REFRESH_WAITING_MS : REFRESH_MS);
    return () => window.clearInterval(t);
  }, [eventId, loadChildren, waiting]);

  // Relógio da contagem "some em X segundos"
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const event = events?.find((e) => e.id === eventId) || null;
  const leftSec = (c: KidChild) => (c.calling_left_sec ? Math.max(0, c.calling_left_sec - Math.floor((now - fetchedAt) / 1000)) : 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return children;
    return children.filter((c) => c.child_name.toLowerCase().includes(q) || c.code.toLowerCase() === q);
  }, [children, search]);

  const replaceChild = (c: KidChild) => {
    setChildren((list) => list.map((x) => (x.id === c.id ? c : x)));
    setFetchedAt(Date.now());
  };

  const add = async () => {
    if (!eventId || adding) return;
    if (name.trim().length < 2) {
      toast({ title: "Escreva o nome da criança", variant: "destructive" });
      nameRef.current?.focus();
      return;
    }
    setAdding(true);
    try {
      const child = await kidsApi.add(eventId, name.trim(), ownCode ? code.trim() : undefined);
      setLastAdded(child);
      setName("");
      setCode("");
      setOwnCode(false);
      await loadChildren(eventId, true);
      nameRef.current?.focus();
    } catch (e) {
      toast({ title: "Não foi possível adicionar", description: errMsg(e), variant: "destructive" });
    } finally {
      setAdding(false);
    }
  };

  const confirmCall = async () => {
    const child = toCall;
    if (!child) return;
    setToCall(null);
    setCalling(child.id);
    try {
      const r = await kidsApi.call(child.id);
      replaceChild(r.child);
      toast({ title: `Pedido enviado para a Mídia: código ${child.code}`, description: "Quando a Mídia aprovar, aparece no telão." });
    } catch (e) {
      toast({ title: "Não foi possível pedir", description: errMsg(e), variant: "destructive" });
    } finally {
      setCalling(null);
    }
  };

  const stopCall = async (child: KidChild) => {
    setCalling(child.id);
    try {
      const wasWaiting = child.request?.status === "pending" && !leftSec(child);
      const r = await kidsApi.stopCall(child.id);
      replaceChild(r.child);
      toast({ title: wasWaiting ? "Pedido cancelado" : "Aviso tirado do telão" });
    } catch (e) {
      toast({ title: "Não foi possível tirar do telão", description: errMsg(e), variant: "destructive" });
    } finally {
      setCalling(null);
    }
  };

  const openEdit = (c: KidChild) => {
    setToEdit(c);
    setEditName(c.child_name);
    setEditCode(c.code);
  };

  const saveEdit = async () => {
    if (!toEdit) return;
    setSaving(true);
    try {
      const c = await kidsApi.edit(toEdit.id, editName.trim(), editCode.trim());
      replaceChild(c);
      if (lastAdded?.id === c.id) setLastAdded(c);
      setToEdit(null);
      toast({ title: "Alteração salva" });
    } catch (e) {
      toast({ title: "Não foi possível salvar", description: errMsg(e), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const confirmRemove = async () => {
    const c = toRemove;
    if (!c) return;
    setToRemove(null);
    try {
      await kidsApi.remove(c.id);
      setChildren((list) => list.filter((x) => x.id !== c.id));
      if (lastAdded?.id === c.id) setLastAdded(null);
      toast({ title: `${c.child_name} saiu da lista` });
    } catch (e) {
      toast({ title: "Não foi possível remover", description: errMsg(e), variant: "destructive" });
    }
  };

  if (loadError) {
    return <p className="text-lg text-destructive text-center py-10">{loadError}</p>;
  }
  if (!events) {
    return <div className="flex justify-center py-10"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-8 text-lg pb-10">
      {/* 1. Culto */}
      <section className="space-y-3">
        <StepTitle n={1}>Qual culto?</StepTitle>
        {event && !choosing ? (
          <div className="flex items-center gap-3 rounded-xl border-2 border-primary bg-primary/5 p-4">
            <div className="flex-1 min-w-0">
              <p className="text-xl font-bold truncate">{event.title}</p>
              <p className="text-base text-muted-foreground">{eventWhen(event.starts_at)}</p>
            </div>
            <Button variant="outline" className="h-12 text-base px-4" onClick={() => setChoosing(true)}>Trocar</Button>
          </div>
        ) : events.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-5 text-center text-muted-foreground">
            Nenhum culto ou evento na agenda para os próximos dias.
          </p>
        ) : (
          <div className="space-y-2">
            {events.map((e) => (
              <button
                key={e.id}
                className={`w-full text-left rounded-xl border-2 p-4 transition-colors hover:border-primary hover:bg-primary/5 ${e.id === eventId ? "border-primary bg-primary/5" : "border-border"}`}
                onClick={() => { setEventId(e.id); setChoosing(false); }}
              >
                <p className="text-xl font-bold">{e.title}</p>
                <p className="text-base text-muted-foreground">
                  {eventWhen(e.starts_at)}
                  {e.children_count > 0 && ` · ${e.children_count} ${e.children_count === 1 ? "criança" : "crianças"}`}
                </p>
              </button>
            ))}
          </div>
        )}
      </section>

      {event && !choosing && (
        <>
          {/* 2. Adicionar */}
          <section className="space-y-3">
            <StepTitle n={2}>Adicionar criança</StepTitle>
            <form
              className="space-y-3"
              onSubmit={(e) => { e.preventDefault(); add(); }}
            >
              <Input
                ref={nameRef}
                className="h-14 text-xl"
                placeholder="Nome da criança"
                autoComplete="off"
                autoCapitalize="words"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              {ownCode ? (
                <div className="flex items-center gap-3">
                  <label htmlFor="kid-code" className="text-base font-medium shrink-0">Código:</label>
                  <Input
                    id="kid-code"
                    className="h-14 text-xl w-36 text-center font-bold uppercase"
                    placeholder="Ex.: 7"
                    autoComplete="off"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/[^0-9a-zA-Z]/g, "").toUpperCase())}
                  />
                  <button type="button" className="text-base text-muted-foreground underline" onClick={() => { setOwnCode(false); setCode(""); }}>
                    Usar código automático
                  </button>
                </div>
              ) : (
                <button type="button" className="text-base text-primary underline" onClick={() => setOwnCode(true)}>
                  Quero escolher o código
                </button>
              )}
              <Button type="submit" className="w-full h-14 text-xl" disabled={adding}>
                {adding ? <Loader2 className="w-6 h-6 mr-2 animate-spin" /> : <Plus className="w-6 h-6 mr-2" />}
                Adicionar
              </Button>
            </form>

            {/* O código fica bem grande para a professora anotar na etiqueta */}
            {lastAdded && (
              <div className="flex items-center gap-4 rounded-xl border-2 border-emerald-500 bg-emerald-500/10 p-4">
                <Check className="w-8 h-8 text-emerald-600 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-lg"><b>{lastAdded.child_name}</b> recebeu o código</p>
                  <p className="text-base text-muted-foreground">Anote na etiqueta da criança e entregue ao responsável.</p>
                </div>
                <span className="text-5xl font-black tabular-nums shrink-0">{lastAdded.code}</span>
              </div>
            )}
          </section>

          {/* 3. Lista e chamada */}
          <section className="space-y-3">
            <StepTitle n={3}>Crianças deste culto {children.length > 0 && <span className="text-muted-foreground font-normal">({children.length})</span>}</StepTitle>

            {!screenEnabled && (
              <p className="rounded-lg bg-amber-500/10 border border-amber-500/40 p-3 text-base">
                O telão ainda não está ligado à plataforma, por isso o botão de chamar não aparece. Avise o administrador.
              </p>
            )}

            {children.length > 8 && (
              <div className="relative">
                <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input className="h-14 text-xl pl-12" placeholder="Procurar pelo nome ou código" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
            )}

            {loadingChildren && !children.length ? (
              <div className="flex justify-center py-6"><Loader2 className="w-7 h-7 animate-spin text-primary" /></div>
            ) : children.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-5 text-center text-muted-foreground">
                Nenhuma criança ainda. Escreva o nome acima e toque em <b>Adicionar</b>.
              </p>
            ) : filtered.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">Ninguém com esse nome ou código.</p>
            ) : (
              <div className="space-y-3">
                {filtered.map((c) => {
                  const left = leftSec(c);
                  const onScreen = left > 0;
                  const busy = calling === c.id;
                  const waitingMedia = !onScreen && c.request?.status === "pending";
                  // Recusado, expirado ou falhou (e não está no telão): mostra o motivo
                  const notShown = !onScreen && c.request && ["rejected", "expired", "failed"].includes(c.request.status) ? c.request : null;
                  return (
                    <div key={c.id} className={`rounded-xl border-2 p-4 space-y-3 ${onScreen ? "border-amber-500 bg-amber-500/10" : waitingMedia ? "border-dashed border-sky-500 bg-sky-500/10" : "border-border bg-card"}`}>
                      <div className="flex items-center gap-4">
                        <span className="min-w-16 h-16 px-2 rounded-xl bg-primary text-primary-foreground flex items-center justify-center text-3xl font-black tabular-nums shrink-0">
                          {c.code}
                        </span>
                        <p className="flex-1 min-w-0 text-xl font-semibold break-words">{c.child_name}</p>
                      </div>

                      {onScreen && (
                        <p className="flex items-center gap-2 text-base font-semibold text-amber-700 dark:text-amber-400">
                          <MonitorPlay className="w-5 h-5" />No telão agora · some em {left} s
                        </p>
                      )}
                      {waitingMedia && (
                        <p className="flex items-center gap-2 text-base font-semibold text-sky-700 dark:text-sky-400">
                          <Clock className="w-5 h-5 animate-pulse" />Esperando a Mídia aprovar…
                        </p>
                      )}
                      {notShown && (
                        <p className="text-base text-destructive">{requestStatusText(notShown)}</p>
                      )}

                      <div className="flex flex-wrap gap-2">
                        {screenEnabled && (onScreen || waitingMedia ? (
                          <Button variant="outline" className="h-14 text-lg flex-1 min-w-[12rem]" disabled={busy} onClick={() => stopCall(c)}>
                            {busy ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <MonitorOff className="w-5 h-5 mr-2" />}
                            {onScreen ? "Parar de chamar" : "Cancelar pedido"}
                          </Button>
                        ) : (
                          <Button className="h-14 text-lg flex-1 min-w-[12rem]" disabled={busy} onClick={() => setToCall(c)}>
                            {busy ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <MonitorPlay className="w-5 h-5 mr-2" />}
                            Chamar responsável no telão
                          </Button>
                        ))}
                        <Button variant="ghost" className="h-14 text-base" onClick={() => openEdit(c)}>
                          <Pencil className="w-5 h-5 mr-1.5" />Alterar
                        </Button>
                        <Button variant="ghost" className="h-14 text-base text-destructive hover:text-destructive" onClick={() => setToRemove(c)}>
                          <Trash2 className="w-5 h-5 mr-1.5" />Remover
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Confirmar a chamada: mostra exatamente o que vai aparecer no telão */}
      <Dialog open={!!toCall} onOpenChange={(o) => !o && setToCall(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl">Chamar o responsável?</DialogTitle>
            <DialogDescription className="text-base">
              {toCall?.child_name} · código <b>{toCall?.code}</b>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <p className="text-base font-medium">Vai para a Mídia aprovar. Depois aparece no telão:</p>
            <div className="rounded-lg bg-black text-white p-4 text-lg font-semibold text-center leading-snug">
              {toCall && callPreview(toCall.code)}
            </div>
            <p className="text-sm text-muted-foreground">O nome da criança não aparece. O aviso some sozinho em {Math.round(callSeconds / 60) || 1} minuto.</p>
          </div>
          <DialogFooter className="gap-2 flex-col-reverse sm:flex-row">
            <Button variant="outline" className="h-14 text-lg" onClick={() => setToCall(null)}>Não, voltar</Button>
            <Button className="h-14 text-lg" onClick={confirmCall}><MonitorPlay className="w-5 h-5 mr-2" />Sim, chamar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Alterar nome ou código */}
      <Dialog open={!!toEdit} onOpenChange={(o) => !o && setToEdit(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl">Alterar</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); saveEdit(); }}>
            <div className="space-y-1.5">
              <label htmlFor="edit-name" className="text-base font-medium">Nome da criança</label>
              <Input id="edit-name" className="h-14 text-xl" maxLength={80} value={editName} onChange={(e) => setEditName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="edit-code" className="text-base font-medium">Código</label>
              <Input
                id="edit-code"
                className="h-14 text-xl w-36 text-center font-bold uppercase"
                maxLength={6}
                value={editCode}
                onChange={(e) => setEditCode(e.target.value.replace(/[^0-9a-zA-Z]/g, "").toUpperCase())}
              />
            </div>
            <DialogFooter className="gap-2 flex-col-reverse sm:flex-row">
              <Button type="button" variant="outline" className="h-14 text-lg" onClick={() => setToEdit(null)}>Cancelar</Button>
              <Button type="submit" className="h-14 text-lg" disabled={saving}>
                {saving && <Loader2 className="w-5 h-5 mr-2 animate-spin" />}Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Remover */}
      <Dialog open={!!toRemove} onOpenChange={(o) => !o && setToRemove(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl">Remover da lista?</DialogTitle>
            <DialogDescription className="text-lg">
              <b>{toRemove?.child_name}</b> (código {toRemove?.code}) sai da lista deste culto.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 flex-col-reverse sm:flex-row">
            <Button variant="outline" className="h-14 text-lg" onClick={() => setToRemove(null)}>Não, voltar</Button>
            <Button variant="destructive" className="h-14 text-lg" onClick={confirmRemove}><Trash2 className="w-5 h-5 mr-2" />Sim, remover</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
