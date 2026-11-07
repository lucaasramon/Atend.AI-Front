/**
 * Mensagens automáticas (admin): tudo o que a plataforma envia sozinha pelo WhatsApp.
 * Lista por área, com quando é enviada e para quem; ao abrir uma mensagem: liga/desliga, quem recebe
 * (nas que dá para escolher), exemplo do texto e atalho para onde se ajusta o texto e o horário.
 */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  AlertTriangle, CalendarDays, Clapperboard, ExternalLink, KeyRound, Loader2, Lock, Music, PartyPopper,
  Search, User, Users, UsersRound,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import PageHeader from "@/components/PageHeader";
import { CHANNEL_LABEL, GROUP_LABEL, Notice, NoticeGroup, TeamPerson, namesLine, noticesApi } from "@/lib/notices";

const GROUP_ICON: Record<NoticeGroup, typeof CalendarDays> = {
  agenda: CalendarDays,
  escalas: UsersRound,
  midia: Clapperboard,
  louvor: Music,
  pessoas: PartyPopper,
  acesso: KeyRound,
};
const GROUP_ORDER: NoticeGroup[] = ["agenda", "escalas", "midia", "louvor", "pessoas", "acesso"];
type Filter = "all" | "on" | "off";

/** "Para: ..." de cada mensagem */
function recipientsLine(n: Notice) {
  if (!n.recipients_editable) return n.audience;
  if (n.custom_recipients) return namesLine(n.custom_recipients);
  return `${n.audience} (${n.default_recipients.length})`;
}

export default function NoticesPage() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState<Notice[] | null>(null);
  const [people, setPeople] = useState<TeamPerson[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    noticesApi
      .list()
      .then((r) => {
        setItems(r.messages);
        setPeople(r.people);
      })
      .catch((e) => toast({ title: "Não foi possível carregar", description: (e as Error).message, variant: "destructive" }));
  }, []);

  const replace = (n: Notice) => setItems((list) => (list || []).map((x) => (x.key === n.key ? n : x)));

  const toggle = async (n: Notice, enabled: boolean) => {
    setBusy(n.key);
    replace({ ...n, enabled }); // responde na hora; volta se der erro
    try {
      replace(await noticesApi.setEnabled(n.key, enabled));
      toast({ title: enabled ? `“${n.title}” ligada` : `“${n.title}” desligada`, description: enabled ? undefined : "A plataforma não envia mais esta mensagem." });
    } catch (e) {
      replace(n);
      toast({ title: "Não foi possível alterar", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const shown = useMemo(() => {
    const text = q.trim().toLowerCase();
    return (items || []).filter(
      (n) =>
        (filter === "all" || (filter === "on" ? n.enabled : !n.enabled)) &&
        (!text || [n.title, n.when, n.audience, recipientsLine(n)].some((s) => s.toLowerCase().includes(text)))
    );
  }, [items, filter, q]);

  if (!items) {
    return <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  const onCount = items.filter((n) => n.enabled).length;
  const open = items.find((n) => n.key === openKey) || null;

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Mensagens automáticas"
        description="Tudo o que a plataforma envia sozinha pelo WhatsApp. Ligue, desligue e escolha quem recebe."
      />

      {/* Resumo + filtros */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          <b className="text-foreground">{onCount}</b> de {items.length} mensagens ligadas
        </p>
        <div className="flex gap-2">
          <div className="inline-flex rounded-md border border-border p-0.5 bg-muted">
            {([["all", "Todas"], ["on", "Ligadas"], ["off", "Desligadas"]] as [Filter, string][]).map(([v, label]) => (
              <button
                key={v}
                onClick={() => setFilter(v)}
                className={`rounded px-3 py-1 text-sm ${filter === v ? "bg-background shadow-sm font-medium" : "text-muted-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 sm:w-56">
            <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8 h-9" placeholder="Procurar" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>
      </div>

      {shown.length === 0 && <p className="text-center text-muted-foreground py-10">Nenhuma mensagem encontrada.</p>}

      {GROUP_ORDER.map((g) => {
        const list = shown.filter((n) => n.group === g);
        if (!list.length) return null;
        const Icon = GROUP_ICON[g];
        return (
          <section key={g} className="space-y-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground uppercase tracking-wide">
              <Icon className="w-4 h-4" />{GROUP_LABEL[g]}
            </h2>
            <div className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
              {list.map((n) => (
                <div
                  key={n.key}
                  role="button"
                  tabIndex={0}
                  onClick={() => setOpenKey(n.key)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setOpenKey(n.key)}
                  className="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-muted/50 focus-visible:outline-none focus-visible:bg-muted/50"
                >
                  <div className={`flex-1 min-w-0 ${n.enabled ? "" : "opacity-50"}`}>
                    <p className="font-medium flex items-center gap-2">
                      <span className="truncate">{n.title}</span>
                      {n.custom_recipients && <Badge variant="secondary" className="text-[10px] shrink-0">personalizada</Badge>}
                    </p>
                    <p className="text-sm text-muted-foreground flex items-center gap-1.5 min-w-0">
                      {n.channel === "private" ? <User className="w-3.5 h-3.5 shrink-0" /> : <Users className="w-3.5 h-3.5 shrink-0" />}
                      <span className="truncate">Para: {recipientsLine(n)}</span>
                    </p>
                  </div>
                  <Badge variant="outline" className="hidden sm:inline-flex shrink-0 font-normal">{CHANNEL_LABEL[n.channel]}</Badge>
                  {n.essential ? (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground shrink-0 w-[4.5rem] justify-end" title="Sempre ligada">
                      <Lock className="w-3.5 h-3.5" />Sempre
                    </span>
                  ) : (
                    <div className="shrink-0 w-[4.5rem] flex justify-end" onClick={(e) => e.stopPropagation()}>
                      <Switch checked={n.enabled} disabled={busy === n.key} onCheckedChange={(v) => toggle(n, v)} aria-label={`Ligar ${n.title}`} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}

      <NoticeSheet
        notice={open}
        people={people}
        busy={!!open && busy === open.key}
        onClose={() => setOpenKey(null)}
        onToggle={toggle}
        onSaved={replace}
        onConfigure={(path) => navigate(path)}
      />
    </div>
  );
}

/* ---------------- Detalhes de uma mensagem ---------------- */

interface SheetProps {
  notice: Notice | null;
  people: TeamPerson[];
  busy: boolean;
  onClose: () => void;
  onToggle: (n: Notice, enabled: boolean) => void;
  onSaved: (n: Notice) => void;
  onConfigure: (path: string) => void;
}

function NoticeSheet({ notice: n, people, busy, onClose, onToggle, onSaved, onConfigure }: SheetProps) {
  const { toast } = useToast();
  const [mode, setMode] = useState<"default" | "custom">("default");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  // Ao abrir: começa com o que está salvo
  useEffect(() => {
    if (!n) return;
    setMode(n.custom_recipients ? "custom" : "default");
    setPicked(new Set((n.custom_recipients || n.default_recipients).map((p) => p.id)));
    setSearch("");
  }, [n?.key]);

  if (!n) return <Sheet open={false} onOpenChange={() => onClose()}><SheetContent /></Sheet>;

  const savedIds = n.custom_recipients ? n.custom_recipients.map((p) => p.id).sort().join(",") : null;
  const nowIds = mode === "custom" ? [...picked].sort().join(",") : null;
  const changed = savedIds !== nowIds;
  const filteredPeople = people.filter((p) => !search.trim() || p.name.toLowerCase().includes(search.trim().toLowerCase()));
  const noWhatsapp = mode === "custom" ? people.filter((p) => picked.has(p.id) && !p.has_whatsapp) : n.default_recipients.filter((p) => !p.has_whatsapp);

  const save = async () => {
    if (mode === "custom" && !picked.size) {
      toast({ title: "Escolha pelo menos uma pessoa", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      onSaved(await noticesApi.setRecipients(n.key, mode === "custom" ? [...picked] : null));
      toast({ title: "Quem recebe foi atualizado" });
    } catch (e) {
      toast({ title: "Não foi possível salvar", description: (e as Error).message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const togglePerson = (id: string, on: boolean) =>
    setPicked((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader className="text-left">
          <SheetTitle className="pr-6">{n.title}</SheetTitle>
          <SheetDescription>{GROUP_LABEL[n.group]} · {CHANNEL_LABEL[n.channel]}</SheetDescription>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Liga/desliga */}
          <div className={`flex items-center justify-between gap-3 rounded-lg border p-3 ${n.enabled ? "border-success/40 bg-success/5" : "border-border bg-muted/40"}`}>
            <div>
              <p className="font-medium">{n.enabled ? "Ligada" : "Desligada"}</p>
              <p className="text-xs text-muted-foreground">
                {n.essential ? "Sempre ligada: sem ela ninguém consegue entrar na plataforma." : n.enabled ? "A plataforma envia esta mensagem." : "A plataforma não envia esta mensagem."}
              </p>
            </div>
            {n.essential ? <Lock className="w-5 h-5 text-muted-foreground" /> : <Switch checked={n.enabled} disabled={busy} onCheckedChange={(v) => onToggle(n, v)} />}
          </div>

          {/* Quando */}
          <section className="space-y-1">
            <h3 className="text-sm font-semibold">Quando é enviada</h3>
            <p className="text-sm text-muted-foreground">{n.when}</p>
            {n.note && <p className="text-xs text-muted-foreground italic">{n.note}</p>}
          </section>

          {/* Quem recebe */}
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Quem recebe</h3>
            {!n.recipients_editable ? (
              <div className="rounded-lg bg-muted/50 p-3 text-sm space-y-1">
                <p className="font-medium">{n.audience}</p>
                <p className="text-xs text-muted-foreground">Quem recebe depende de cada envio (o evento, a escala, a tarefa…), por isso não dá para trocar aqui.</p>
              </div>
            ) : (
              <div className="space-y-2">
                <label className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer ${mode === "default" ? "border-primary bg-primary/5" : "border-border"}`}>
                  <input type="radio" className="mt-1 accent-[hsl(var(--primary))]" checked={mode === "default"} onChange={() => setMode("default")} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Padrão: {n.audience}</p>
                    <p className="text-xs text-muted-foreground">{n.default_recipients.length ? n.default_recipients.map((p) => p.name).join(", ") : "Ninguém hoje"}</p>
                  </div>
                </label>
                <label className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer ${mode === "custom" ? "border-primary bg-primary/5" : "border-border"}`}>
                  <input type="radio" className="mt-1 accent-[hsl(var(--primary))]" checked={mode === "custom"} onChange={() => setMode("custom")} />
                  <div>
                    <p className="text-sm font-medium">Só as pessoas que eu escolher</p>
                    <p className="text-xs text-muted-foreground">{mode === "custom" ? `${picked.size} escolhida(s)` : "Adicione ou remova pessoas"}</p>
                  </div>
                </label>

                {mode === "custom" && (
                  <div className="rounded-lg border border-border">
                    <div className="p-2 border-b border-border">
                      <Input className="h-8" placeholder="Procurar pessoa" value={search} onChange={(e) => setSearch(e.target.value)} />
                    </div>
                    <div className="max-h-64 overflow-y-auto divide-y divide-border">
                      {filteredPeople.map((p) => (
                        <label key={p.id} className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-muted/50">
                          <Checkbox checked={picked.has(p.id)} onCheckedChange={(v) => togglePerson(p.id, v === true)} />
                          <span className="flex-1 min-w-0 text-sm truncate">{p.name}</span>
                          {!p.has_whatsapp && <span className="text-[11px] text-warning shrink-0">sem WhatsApp</span>}
                        </label>
                      ))}
                      {!filteredPeople.length && <p className="p-3 text-sm text-muted-foreground">Ninguém com esse nome.</p>}
                    </div>
                  </div>
                )}

                {noWhatsapp.length > 0 && (
                  <p className="flex items-start gap-1.5 text-xs text-warning">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    {noWhatsapp.map((p) => p.name).join(", ")} não {noWhatsapp.length > 1 ? "recebem" : "recebe"}: sem WhatsApp no cadastro (ajuste em Usuários).
                  </p>
                )}

                {changed && (
                  <div className="flex gap-2 justify-end">
                    <Button variant="ghost" size="sm" onClick={() => { setMode(n.custom_recipients ? "custom" : "default"); setPicked(new Set((n.custom_recipients || n.default_recipients).map((p) => p.id))); }}>
                      Cancelar
                    </Button>
                    <Button size="sm" disabled={saving} onClick={save}>
                      {saving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}Salvar quem recebe
                    </Button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Exemplo */}
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">Exemplo da mensagem</h3>
            <div className="rounded-lg bg-[#e7f8dc] dark:bg-[#144d37] text-[#111] dark:text-[#e9edef] p-3 text-sm whitespace-pre-line shadow-sm max-w-[95%]">
              {n.example}
            </div>
          </section>

          {/* Texto e horário */}
          {n.configure && (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Texto e horário</h3>
              <Button variant="outline" className="w-full justify-between" onClick={() => onConfigure(n.configure!.path)}>
                Ajustar em {n.configure.label}<ExternalLink className="w-4 h-4" />
              </Button>
            </section>
          )}

          {n.updated_at && (
            <p className="text-xs text-muted-foreground">
              Alterada{n.updated_by_name ? ` por ${n.updated_by_name}` : ""} em {format(new Date(n.updated_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
