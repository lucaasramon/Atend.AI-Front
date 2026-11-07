/**
 * Músicas do louvor de um culto.
 * Busca na biblioteca do Holyrics (só nome e artista, sem letra); se não achar, cria no Holyrics só com o nome.
 * Cada música adicionada vai sozinha para a lista de mídia do culto no Holyrics.
 * Remover/reordenar: a API do Holyrics não faz; a tela mostra o que a Mídia precisa ajustar lá (e ela é avisada no WhatsApp).
 */
import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Loader2, Music, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { LibrarySong, WorshipEvent, worshipApi } from "@/lib/worship";

interface Props {
  eventId: string | null;
  onOpenChange: (open: boolean) => void;
  /** A lista mudou (para atualizar a contagem nos cartões da escala) */
  onChanged?: (eventId: string, count: number) => void;
}

const errMsg = (e: unknown) => {
  const err = e as Error & { status?: number };
  return err.status ? err.message : "Sem internet neste aparelho. Tente de novo.";
};

export default function WorshipSongsDialog({ eventId, onOpenChange, onChanged }: Props) {
  const { toast } = useToast();
  const [data, setData] = useState<WorshipEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<LibrarySong[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newArtist, setNewArtist] = useState("");
  const searchSeq = useRef(0);

  useEffect(() => {
    setData(null);
    setQ("");
    setResults(null);
    setCreating(false);
    if (!eventId) return;
    worshipApi.get(eventId).then(setData).catch((e) => {
      toast({ title: "Não foi possível abrir as músicas", description: errMsg(e), variant: "destructive" });
      onOpenChange(false);
    });
  }, [eventId]);

  // Busca enquanto digita (espera parar de digitar)
  useEffect(() => {
    const text = q.trim();
    setCreating(false);
    if (text.length < 2 || !data?.can_edit) {
      setResults(null);
      return;
    }
    const seq = ++searchSeq.current;
    setSearching(true);
    const t = window.setTimeout(() => {
      worshipApi
        .search(text)
        .then((r) => seq === searchSeq.current && setResults(r))
        .catch((e) => seq === searchSeq.current && (setResults([]), toast({ title: "A busca no Holyrics falhou", description: errMsg(e), variant: "destructive" })))
        .finally(() => seq === searchSeq.current && setSearching(false));
    }, 400);
    return () => window.clearTimeout(t);
  }, [q, data?.can_edit]);

  const apply = (d: WorshipEvent) => {
    setData(d);
    onChanged?.(d.event.id, d.songs.length);
    if (d.sync.error) toast({ title: "Salvo aqui, mas não foi para o Holyrics", description: d.sync.error, variant: "destructive" });
  };

  const run = async (fn: () => Promise<WorshipEvent>, ok?: string) => {
    setBusy(true);
    try {
      apply(await fn());
      if (ok) toast({ title: ok });
      return true;
    } catch (e) {
      toast({ title: "Não foi possível salvar", description: errMsg(e), variant: "destructive" });
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!eventId) return null;
  const songs = data?.songs || [];
  const inList = new Set(songs.map((s) => s.holyrics_id));
  const edit = !!data?.can_edit;

  const addFromLibrary = async (s: LibrarySong) => {
    if (await run(() => worshipApi.add(eventId, s), `"${s.title}" adicionada`)) setQ("");
  };
  const createNew = async () => {
    if (newTitle.trim().length < 2) return;
    if (await run(() => worshipApi.create(eventId, newTitle.trim(), newArtist.trim()), `"${newTitle.trim()}" criada no Holyrics`)) {
      setQ("");
      setNewTitle("");
      setNewArtist("");
      setCreating(false);
    }
  };
  const move = (i: number, d: -1 | 1) => {
    const ids = songs.map((s) => s.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    run(() => worshipApi.order(eventId, ids));
  };

  return (
    <Dialog open={!!eventId} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Music className="w-5 h-5 text-primary" />Músicas do louvor</DialogTitle>
          {data && (
            <DialogDescription>
              {data.event.title} · {format(new Date(data.event.starts_at), "EEEE, dd/MM 'às' HH:mm", { locale: ptBR })}
            </DialogDescription>
          )}
        </DialogHeader>

        {!data ? (
          <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : (
          <div className="space-y-4">
            {/* Situação no Holyrics */}
            {!data.holyrics_enabled ? (
              <p className="rounded-md bg-muted p-2.5 text-sm text-muted-foreground">O Holyrics ainda não está ligado à plataforma: as músicas ficam só aqui.</p>
            ) : data.sync.error ? (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-sm space-y-2">
                <p className="flex items-start gap-2"><AlertTriangle className="w-4 h-4 text-destructive shrink-0 mt-0.5" /><span><b>Não foi para o Holyrics:</b> {data.sync.error}</span></p>
                {edit && (
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => worshipApi.sync(eventId), "Enviado ao Holyrics")}>
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />Tentar de novo
                  </Button>
                )}
              </div>
            ) : songs.length > 0 && songs.every((s) => s.in_holyrics) ? (
              <p className="flex items-center gap-2 rounded-md bg-success/10 p-2.5 text-sm"><CheckCircle2 className="w-4 h-4 text-success" />Na lista de mídia deste culto no Holyrics</p>
            ) : null}

            {/* Ajuste que a Mídia precisa fazer à mão */}
            {data.holyrics_enabled && (data.adjust.remove.length > 0 || data.adjust.order_changed) && (
              <div className="rounded-md border border-warning/50 bg-warning/10 p-2.5 text-sm space-y-1.5">
                <p className="font-medium flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-warning" />Ajustar no Holyrics (a Mídia é avisada no WhatsApp)</p>
                {data.adjust.remove.length > 0 && <p>Tirar da lista: <b>{data.adjust.remove.map((s) => s.title).join(", ")}</b></p>}
                {data.adjust.order_changed && <p>A ordem mudou: deixe igual à lista abaixo.</p>}
                <Button size="sm" variant="outline" disabled={busy} onClick={() => run(() => worshipApi.adjusted(eventId), "Pronto, Holyrics ajustado")}>
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />Já ajustei no Holyrics
                </Button>
              </div>
            )}

            {/* Lista do culto */}
            {songs.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-3">Nenhuma música escolhida ainda.</p>
            ) : (
              <ol className="space-y-1.5">
                {songs.map((s, i) => (
                  <li key={s.id} className="flex items-center gap-2 rounded-md border border-border p-2">
                    <span className="w-6 text-center text-sm font-semibold text-muted-foreground shrink-0">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{s.title}</p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {s.artist && <span className="text-xs text-muted-foreground truncate">{s.artist}</span>}
                        {s.lyrics_pending && <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-warning text-warning">falta a letra</Badge>}
                      </div>
                    </div>
                    {edit && (
                      <div className="flex shrink-0">
                        <Button size="icon" variant="ghost" className="h-8 w-8" title="Subir" disabled={busy || i === 0} onClick={() => move(i, -1)}><ArrowUp className="w-4 h-4" /></Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" title="Descer" disabled={busy || i === songs.length - 1} onClick={() => move(i, 1)}><ArrowDown className="w-4 h-4" /></Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" title="Tirar do louvor" disabled={busy} onClick={() => run(() => worshipApi.remove(eventId, s.id))}>
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ol>
            )}
            {songs.some((s) => s.lyrics_pending) && (
              <p className="text-xs text-muted-foreground">"Falta a letra": a música foi criada no Holyrics só com o nome. A Mídia completa a letra pela busca do próprio Holyrics.</p>
            )}

            {/* Buscar e adicionar */}
            {edit && (
              <div className="space-y-2 border-t border-border pt-4">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input className="pl-9" placeholder="Buscar música no Holyrics (nome ou artista)" value={q} onChange={(e) => setQ(e.target.value)} disabled={!data.holyrics_enabled} />
                  {searching && <Loader2 className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-muted-foreground" />}
                </div>

                {results && results.length > 0 && (
                  <ul className="max-h-56 overflow-y-auto rounded-md border border-border divide-y divide-border">
                    {results.map((r) => {
                      const already = inList.has(r.id);
                      return (
                        <li key={r.id} className="flex items-center gap-2 px-2.5 py-1.5">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm truncate">{r.title}</p>
                            {r.artist && <p className="text-xs text-muted-foreground truncate">{r.artist}</p>}
                          </div>
                          <Button size="sm" variant={already ? "ghost" : "secondary"} className="h-8 shrink-0" disabled={busy || already} onClick={() => addFromLibrary(r)}>
                            {already ? "Na lista" : <><Plus className="w-3.5 h-3.5 mr-1" />Adicionar</>}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {/* Não achou: cria no Holyrics só com o nome */}
                {results && !searching && q.trim().length >= 2 && (
                  creating ? (
                    <div className="rounded-md border border-border p-3 space-y-2">
                      <p className="text-sm font-medium">Nova música no Holyrics</p>
                      <Input placeholder="Nome da música" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} maxLength={200} />
                      <Input placeholder="Artista ou ministério (opcional)" value={newArtist} onChange={(e) => setNewArtist(e.target.value)} maxLength={200} />
                      <p className="text-xs text-muted-foreground">Vai só o nome, sem a letra. A Mídia completa a letra no Holyrics.</p>
                      <div className="flex gap-2 justify-end">
                        <Button size="sm" variant="ghost" onClick={() => setCreating(false)}>Cancelar</Button>
                        <Button size="sm" disabled={busy || newTitle.trim().length < 2} onClick={createNew}>
                          {busy && <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />}Criar e adicionar
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="text-muted-foreground">{results.length ? "Não é nenhuma dessas?" : `Não achei "${q.trim()}" no Holyrics.`}</span>
                      <Button size="sm" variant="outline" onClick={() => { setCreating(true); setNewTitle(q.trim()); }}>
                        <Plus className="w-3.5 h-3.5 mr-1" />Criar no Holyrics
                      </Button>
                    </div>
                  )
                )}
              </div>
            )}
            {busy && <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="w-3.5 h-3.5 animate-spin" />Salvando e enviando ao Holyrics…</p>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
