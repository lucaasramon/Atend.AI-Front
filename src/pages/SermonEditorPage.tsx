import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { format, isPast } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, BookMarked, Check, CloudOff, Copy, Loader2, MonitorOff, MonitorPlay, Plus, Presentation, Quote, Sparkles, StickyNote, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { cap } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { EventItem } from "@/lib/events";
import { clearScreen, screenErrorMessage, showOnScreen } from "@/lib/holyrics";
import {
  BLOCK_COLOR,
  BLOCK_LABEL,
  BlockKind,
  ImportSummary,
  Sermon,
  SermonBlock,
  cacheSermon,
  clock,
  minutesLabel,
  newBlock,
  plannedMinutes,
  projectionSlides,
  projectionText,
} from "@/lib/sermons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const NO_EVENT = "none";
type SaveState = "saved" | "pending" | "saving" | "error";

export default function SermonEditorPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  // Resumo do que a IA montou, quando a pregação acabou de ser importada de um arquivo
  const [imported, setImported] = useState<ImportSummary | null>((location.state as { imported?: ImportSummary } | null)?.imported || null);
  const [sermon, setSermon] = useState<Sermon | null>(null);
  const [error, setError] = useState("");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [save, setSave] = useState<SaveState>("saved");
  const [onScreen, setOnScreen] = useState<string | null>(null); // frase que este aparelho pôs no telão
  const [screenBusy, setScreenBusy] = useState(false);
  const timer = useRef<number>();
  const latest = useRef<Sermon | null>(null);

  useEffect(() => {
    api.get<Sermon>(`/api/sermons/${id}`)
      .then((s) => {
        setSermon(s);
        if (s.can_edit) cacheSermon(s);
      })
      .catch((e: Error) => setError(e.message));
    api.get<EventItem[]>("/api/events").then(setEvents).catch(() => {});
  }, [id]);

  // Salva sozinho 1,5s depois da última alteração
  const persist = async () => {
    const s = latest.current;
    if (!s) return;
    setSave("saving");
    try {
      const saved = await api.put<Sermon>(`/api/sermons/${s.id}`, s);
      cacheSermon(saved);
      setSave(latest.current === s ? "saved" : "pending");
    } catch {
      cacheSermon(s); // sem internet: pelo menos fica no aparelho
      setSave("error");
    }
  };

  const change = (patch: Partial<Sermon>) => {
    setSermon((s) => {
      if (!s) return s;
      const next = { ...s, ...patch };
      latest.current = next;
      return next;
    });
    setSave("pending");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(persist, 1500);
  };

  // Ao sair da tela, salva o que estiver pendente
  useEffect(() => () => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      persist();
    }
  }, []);

  if (error) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" asChild><Link to="/admin/pregacoes"><ArrowLeft className="w-4 h-4 mr-2" />Pregações</Link></Button>
        <p className="text-muted-foreground">{error}</p>
      </div>
    );
  }
  if (!sermon) return <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;

  const edit = sermon.can_edit;
  const blocks = sermon.blocks;
  const setBlocks = (b: SermonBlock[]) => change({ blocks: b });
  const updateBlock = (i: number, patch: Partial<SermonBlock>) => setBlocks(blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  const move = (i: number, d: -1 | 1) => {
    const next = [...blocks];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setBlocks(next);
  };
  const addBlock = (kind: BlockKind) => {
    const points = blocks.filter((b) => b.kind === "point").length;
    setBlocks([...blocks, newBlock(kind, kind === "point" ? `Ponto ${points + 1}` : BLOCK_LABEL[kind], kind === "point" ? 8 : 5)]);
  };

  const upcoming = events.filter((e) => e.status !== "rejected" && (!isPast(new Date(e.starts_at)) || e.id === sermon.event_id));
  const slides = projectionSlides(blocks);
  const phraseCount = slides.filter((s) => s.kind === "phrase").length;

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `${what} copiado` });
    } catch {
      toast({ title: "Não foi possível copiar", variant: "destructive" });
    }
  };
  const verseText = (v: { ref: string; text: string }) => [v.text.trim(), v.ref && `(${v.ref})`].filter(Boolean).join(" ");
  // Testar a frase no telão (Holyrics) antes do culto
  const toggleScreen = async (text: string) => {
    const t = text.trim();
    const removing = onScreen === t;
    setScreenBusy(true);
    try {
      if (removing) {
        await clearScreen(sermon.id);
        setOnScreen(null);
        toast({ title: "Frase tirada do telão" });
      } else {
        await showOnScreen(sermon.id, t);
        setOnScreen(t);
        toast({ title: "Frase enviada para a Mídia aprovar", description: "Quando aprovarem, aparece no telão. Toque de novo no botão para tirar ou cancelar." });
      }
    } catch (e) {
      toast({ title: removing ? "Não foi possível tirar do telão" : "A frase não foi para o telão", description: screenErrorMessage(e), variant: "destructive" });
    } finally {
      setScreenBusy(false);
    }
  };
  const screenButton = (text: string) => {
    if (!sermon.screen_enabled) return null;
    const showing = !!text.trim() && onScreen === text.trim();
    return (
      <Button
        size="icon"
        variant={showing ? "default" : "ghost"}
        className="h-8 w-8 shrink-0"
        title={showing ? "No telão agora · toque para tirar" : "Mostrar no telão"}
        disabled={!text.trim() || screenBusy || save !== "saved"}
        onClick={() => toggleScreen(text)}
      >
        {showing ? <MonitorOff className="w-3.5 h-3.5" /> : <MonitorPlay className="w-3.5 h-3.5 text-primary" />}
      </Button>
    );
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" className="-ml-2" onClick={() => navigate("/admin/pregacoes")}><ArrowLeft className="w-4 h-4 mr-2" />Pregações</Button>
        <div className="flex items-center gap-3">
          {edit && (
            <span className="text-xs text-muted-foreground flex items-center gap-1">
              {save === "saving" || save === "pending" ? <><Loader2 className="w-3 h-3 animate-spin" />Salvando…</>
                : save === "error" ? <span className="text-warning flex items-center gap-1"><CloudOff className="w-3 h-3" />Sem conexão: salvo só no aparelho</span>
                : <><Check className="w-3 h-3 text-success" />Salvo</>}
            </span>
          )}
          {edit && <Button size="sm" onClick={() => navigate(`/pulpito/${sermon.id}`)}><MonitorPlay className="w-4 h-4 mr-1.5" />Abrir no púlpito</Button>}
        </div>
      </div>

      {/* Resultado da importação pela IA */}
      {imported && (
        <Card className={imported.phrases ? "border-primary/40 bg-primary/5" : "border-warning/50 bg-warning/5"}>
          <CardContent className="p-4 flex items-start gap-3 text-sm">
            {imported.phrases ? <Sparkles className="w-5 h-5 text-primary shrink-0 mt-0.5" /> : <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-0.5" />}
            <div className="flex-1 space-y-1">
              <p className="font-medium">
                A IA montou a pregação{imported.filename ? <> a partir de "{imported.filename}"</> : null}: {imported.blocks} bloco(s), {imported.verses} versículo(s) e {imported.phrases} frase(s) para o telão.
              </p>
              {imported.phrases > 0 ? (
                imported.projection_markers && <p className="text-muted-foreground">Frases do telão encontradas por: {imported.projection_markers}.</p>
              ) : (
                <p className="text-muted-foreground">
                  Nenhuma frase marcada para o telão foi encontrada no arquivo. Para a IA achar, escreva <b>TELÃO:</b> antes da frase (ou use marca-texto no Word), ou adicione as frases aqui nos blocos.
                </p>
              )}
              {imported.dropped_phrases > 0 && (
                <p className="text-muted-foreground">{imported.dropped_phrases} frase(s) sugerida(s) pela IA foram descartadas porque não estavam escritas no arquivo.</p>
              )}
              <p className="text-muted-foreground">Confira os textos, versículos e tempos antes do culto. Versículos que o arquivo só citava vêm sem o texto: cole o texto se quiser projetar.</p>
            </div>
            <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" title="Fechar" onClick={() => setImported(null)}><X className="w-4 h-4" /></Button>
          </CardContent>
        </Card>
      )}

      {/* Dados gerais */}
      <Card>
        <CardContent className="p-4 space-y-3">
          {edit ? (
            <>
              <div className="space-y-1.5">
                <Label>Título da pregação</Label>
                <Input className="text-lg font-semibold" value={sermon.title} onChange={(e) => change({ title: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Texto base</Label>
                  <Input placeholder="Ex.: Romanos 8" value={sermon.bible_text || ""} onChange={(e) => change({ bible_text: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Culto / evento</Label>
                  <Select value={sermon.event_id || NO_EVENT} onValueChange={(v) => change({ event_id: v === NO_EVENT ? null : v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NO_EVENT}>Sem evento definido</SelectItem>
                      {upcoming.map((e) => (
                        <SelectItem key={e.id} value={e.id}>{cap(format(new Date(e.starts_at), "EEE dd/MM HH:mm", { locale: ptBR }))} — {e.title}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </>
          ) : (
            <div>
              <h1 className="text-xl font-semibold">{sermon.title}</h1>
              <p className="text-sm text-muted-foreground">
                {[sermon.author_name, sermon.bible_text, sermon.event_starts_at && `${cap(format(new Date(sermon.event_starts_at), "EEE dd/MM HH:mm", { locale: ptBR }))} · ${sermon.event_title}`].filter(Boolean).join(" · ")}
              </p>
            </div>
          )}
          <p className="text-sm text-muted-foreground">
            {blocks.length} blocos · tempo planejado <b className="text-foreground">{minutesLabel(plannedMinutes(blocks))}</b>
            {sermon.preached_at && <> · pregada em {format(new Date(sermon.preached_at), "dd/MM/yyyy")} em <b className="text-foreground">{clock(sermon.duration_sec || 0)}</b></>}
          </p>
        </CardContent>
      </Card>

      {/* Projeção: versículos e frases do telão, na ordem da pregação */}
      {slides.length > 0 && (
        <Card className="border-primary/40">
          <CardContent className="p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="font-medium flex items-center gap-2"><Presentation className="w-4 h-4 text-primary" />Para a projeção</p>
                <p className="text-xs text-muted-foreground">
                  {slides.length - phraseCount} versículo(s) e {phraseCount} frase(s), na ordem da pregação.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => copy(projectionText(slides), "Texto da projeção")}><Copy className="w-4 h-4 mr-1.5" />Copiar tudo</Button>
                <Button size="sm" onClick={() => window.open(`/projecao/${sermon.id}`, "_blank")}><Presentation className="w-4 h-4 mr-1.5" />Abrir projeção</Button>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              "Abrir projeção" mostra um slide por versículo/frase em tela cheia: abra no computador ligado ao telão e passe com as setas, espaço ou o passador de slides.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Blocos */}
      <div className="space-y-3">
        {blocks.map((b, i) => {
          const real = sermon.block_times?.find((t) => t.id === b.id)?.seconds;
          return (
            <Card key={b.id} className="border-l-4" style={{ borderLeftColor: BLOCK_COLOR[b.kind] }}>
              <CardContent className="p-4 space-y-3">
                {edit ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Select value={b.kind} onValueChange={(v) => updateBlock(i, { kind: v as BlockKind })}>
                      <SelectTrigger className="w-36 h-9"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(Object.keys(BLOCK_LABEL) as BlockKind[]).map((k) => <SelectItem key={k} value={k}>{BLOCK_LABEL[k]}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <Input className="flex-1 min-w-[10rem] h-9 font-medium" value={b.title} placeholder="Título do bloco" onChange={(e) => updateBlock(i, { title: e.target.value })} />
                    <div className="flex items-center gap-1 text-sm">
                      <Input type="number" min={0} step={0.5} className="w-16 h-9" value={b.minutes} onChange={(e) => updateBlock(i, { minutes: Number(e.target.value) })} />min
                    </div>
                    <div className="flex">
                      <Button size="icon" variant="ghost" disabled={i === 0} onClick={() => move(i, -1)} title="Subir"><ArrowUp className="w-4 h-4" /></Button>
                      <Button size="icon" variant="ghost" disabled={i === blocks.length - 1} onClick={() => move(i, 1)} title="Descer"><ArrowDown className="w-4 h-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => setBlocks(blocks.filter((_, j) => j !== i))} title="Remover bloco"><Trash2 className="w-4 h-4 text-destructive" /></Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-semibold">
                      <span className="text-xs uppercase tracking-wide mr-2" style={{ color: BLOCK_COLOR[b.kind] }}>{BLOCK_LABEL[b.kind]}</span>
                      {b.title !== BLOCK_LABEL[b.kind] && b.title}
                    </p>
                    <span className="text-xs text-muted-foreground shrink-0">{b.minutes} min</span>
                  </div>
                )}
                {real !== undefined && (
                  <p className="text-xs text-muted-foreground">Na pregação: {clock(real)} (planejado {b.minutes} min)</p>
                )}

                {edit ? (
                  <Textarea rows={4} placeholder="Texto principal do bloco (o que você vai falar)" value={b.text} onChange={(e) => updateBlock(i, { text: e.target.value })} />
                ) : (
                  b.text && <p className="text-sm whitespace-pre-line">{b.text}</p>
                )}

                {/* Versículos */}
                <div className="space-y-2">
                  {b.verses.map((v, vi) => (
                    <div key={vi} className="rounded-md bg-muted/60 p-2 space-y-1.5">
                      {edit ? (
                        <>
                          <div className="flex gap-2">
                            <Input className="h-8 w-40 font-medium" placeholder="Rm 8:28" value={v.ref} onChange={(e) => updateBlock(i, { verses: b.verses.map((x, k) => (k === vi ? { ...x, ref: e.target.value } : x)) })} />
                            <Button size="icon" variant="ghost" className="h-8 w-8 ml-auto" title="Remover versículo" onClick={() => updateBlock(i, { verses: b.verses.filter((_, k) => k !== vi) })}>
                              <Trash2 className="w-3.5 h-3.5 text-destructive" />
                            </Button>
                          </div>
                          <Textarea rows={2} className="text-sm" placeholder="Cole aqui o texto do versículo" value={v.text} onChange={(e) => updateBlock(i, { verses: b.verses.map((x, k) => (k === vi ? { ...x, text: e.target.value } : x)) })} />
                        </>
                      ) : (
                        <div className="flex items-start gap-2">
                          <p className="text-sm flex-1"><b>{v.ref}</b>{v.text && <> — {v.text}</>}</p>
                          <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" title="Copiar" onClick={() => copy(verseText(v), v.ref || "Versículo")}><Copy className="w-3.5 h-3.5" /></Button>
                        </div>
                      )}
                    </div>
                  ))}
                  {edit && (
                    <Button size="sm" variant="ghost" className="h-8" onClick={() => updateBlock(i, { verses: [...b.verses, { ref: "", text: "" }] })}>
                      <BookMarked className="w-4 h-4 mr-1.5" />Adicionar versículo
                    </Button>
                  )}
                </div>

                {/* Frases para a projeção */}
                <div className="space-y-2">
                  {(b.phrases || []).map((ph, pi) => (
                    <div key={pi} className="rounded-md border border-primary/30 bg-primary/5 p-2">
                      {edit ? (
                        <div className="flex gap-2 items-start">
                          <Quote className="w-4 h-4 text-primary mt-2 shrink-0" />
                          <Textarea
                            rows={2}
                            className="text-sm bg-background"
                            placeholder="Frase que vai aparecer no telão"
                            value={ph}
                            onChange={(e) => updateBlock(i, { phrases: (b.phrases || []).map((x, k) => (k === pi ? e.target.value : x)) })}
                          />
                          {screenButton(ph)}
                          <Button size="icon" variant="ghost" className="h-8 w-8 shrink-0" title="Remover frase" onClick={() => updateBlock(i, { phrases: (b.phrases || []).filter((_, k) => k !== pi) })}>
                            <Trash2 className="w-3.5 h-3.5 text-destructive" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-start gap-2">
                          <Quote className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                          <p className="text-sm flex-1 font-medium">{ph}</p>
                          {screenButton(ph)}
                          <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" title="Copiar" onClick={() => copy(ph, "Frase")}><Copy className="w-3.5 h-3.5" /></Button>
                        </div>
                      )}
                    </div>
                  ))}
                  {edit && (
                    <Button size="sm" variant="ghost" className="h-8" onClick={() => updateBlock(i, { phrases: [...(b.phrases || []), ""] })}>
                      <Quote className="w-4 h-4 mr-1.5" />Adicionar frase para a projeção
                    </Button>
                  )}
                </div>

                {/* Anotações */}
                {edit ? (
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground flex items-center gap-1"><StickyNote className="w-3 h-3" />Anotações</Label>
                    <Textarea rows={2} className="text-sm" placeholder="Lembretes, ilustrações, perguntas…" value={b.notes} onChange={(e) => updateBlock(i, { notes: e.target.value })} />
                  </div>
                ) : (
                  b.notes && <p className="text-xs text-muted-foreground whitespace-pre-line rounded-md border border-dashed border-border p-2">{b.notes}</p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {edit && (
        <div className="flex flex-wrap gap-2">
          {(["intro", "point", "illustration", "appeal", "conclusion", "free"] as BlockKind[]).map((k) => (
            <Button key={k} size="sm" variant="outline" onClick={() => addBlock(k)}><Plus className="w-4 h-4 mr-1" />{BLOCK_LABEL[k]}</Button>
          ))}
        </div>
      )}
    </div>
  );
}
