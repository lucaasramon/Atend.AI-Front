// Convites para a equipe: o admin informa nome, WhatsApp, perfil, função e áreas; o robô manda o link
// e a pessoa completa o cadastro (nome, e-mail e senha) em /convite.
import { useEffect, useState } from "react";
import { Copy, Loader2, MailPlus, RotateCw, Send, X } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ChipSelect from "@/components/events/ChipSelect";

interface Ministry {
  id: string;
  name: string;
  color: string | null;
  is_media?: boolean;
}

interface Invite {
  id: string;
  full_name: string;
  whatsapp: string;
  role: string;
  church_role: string | null;
  status: "pending" | "expired" | "accepted";
  sent_at: string | null;
  send_error: string | null;
  accepted_at: string | null;
  accepted_email: string | null;
  expires_at: string;
  ministries: { id: string; name: string; color: string | null }[];
}

type Created = Invite & { link: string; message: string; sending: boolean };

const ROLES = [
  { value: "viewer", label: "Visualizador", hint: "Vê a agenda, as escalas e o telão" },
  { value: "agenda", label: "Agenda", hint: "Também cria e edita eventos das áreas dele(a)" },
  { value: "admin", label: "Administrador", hint: "Acesso total, inclusive cadastro de usuários" },
] as const;
const roleLabel = (r: string) => ROLES.find((x) => x.value === r)?.label || r;

const formatPhone = (n: string) => {
  const d = n.replace(/^55/, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return n;
};

export default function InvitesPanel({
  ministries,
  churchRoles,
  onAccepted,
  leader = false,
}: {
  ministries: Ministry[];
  churchRoles: string[];
  /** Alguém aceitou desde a última carga: recarrega a lista de usuários */
  onAccepted: () => void;
  /** Líder de área: convida só como Visualizador, para as áreas que lidera (ministries já vem filtrado) */
  leader?: boolean;
}) {
  const { toast } = useToast();
  const [invites, setInvites] = useState<Invite[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const mediaIds = ministries.filter((m) => m.is_media).map((m) => m.id);
  const empty = () => ({
    full_name: "", whatsapp: "", role: "viewer", church_role: "",
    ministry_ids: leader ? (ministries.length === 1 ? [ministries[0].id] : []) : mediaIds,
  });
  const [form, setForm] = useState(empty);

  const load = () =>
    api.get<Invite[]>("/api/invites")
      .then((list) => {
        setInvites((prev) => {
          const before = new Set(prev.filter((i) => i.status === "accepted").map((i) => i.id));
          if (prev.length && list.some((i) => i.status === "accepted" && !before.has(i.id))) onAccepted();
          return list;
        });
      })
      .catch(() => {});

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000); // vê quem completou o cadastro
    return () => clearInterval(t);
  }, []);

  const openNew = () => {
    setForm(empty());
    setOpen(true);
  };

  const save = async () => {
    if (!form.full_name.trim() || !form.whatsapp.trim()) {
      toast({ title: "Preencha nome e WhatsApp", variant: "destructive" });
      return;
    }
    if (leader && !form.ministry_ids.length) {
      toast({ title: "Escolha a área", description: "Para qual das suas áreas a pessoa vai servir?", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await api.post<Created>("/api/invites", form);
      toast({ title: "Convite criado", description: `O robô vai mandar o link para ${res.full_name.split(" ")[0]} no WhatsApp.` });
      setOpen(false);
      load();
    } catch (e: any) {
      toast({ title: "Não foi possível convidar", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const resend = async (inv: Invite, send: boolean) => {
    try {
      const res = await api.post<Created>(`/api/invites/${inv.id}/resend`, { send });
      if (send) toast({ title: "Convite reenviado", description: "Link novo enviado pelo robô. O anterior deixou de valer." });
      else setCreated(res);
      load();
    } catch (e: any) {
      toast({ title: "Erro ao reenviar", description: e.message, variant: "destructive" });
    }
  };

  const cancel = async (inv: Invite) => {
    try {
      await api.delete(`/api/invites/${inv.id}`);
      toast({ title: "Convite cancelado" });
      load();
    } catch (e: any) {
      toast({ title: "Erro ao cancelar", description: e.message, variant: "destructive" });
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Mensagem copiada" });
    } catch {
      toast({ title: "Não foi possível copiar", variant: "destructive" });
    }
  };

  const status = (i: Invite) => {
    if (i.status === "accepted") return <Badge className="bg-success/15 text-success border-success/30" variant="outline">Completou o cadastro</Badge>;
    if (i.status === "expired") return <Badge variant="outline" className="text-muted-foreground">Expirou</Badge>;
    if (i.send_error) return <Badge variant="outline" className="text-destructive border-destructive/40">Não foi enviado</Badge>;
    if (!i.sent_at) return <Badge variant="outline">Enviando…</Badge>;
    return <Badge variant="outline" className="text-warning border-warning/40">Aguardando cadastro</Badge>;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Convites</h2>
          <p className="text-sm text-muted-foreground">O robô manda o link e a pessoa completa nome, e-mail e senha.</p>
        </div>
        <Button variant="outline" onClick={openNew}><MailPlus className="w-4 h-4 mr-2" />Convidar</Button>
      </div>

      {invites.length > 0 && (
        <div className="rounded-lg border border-border bg-card shadow-card divide-y divide-border">
          {invites.map((i) => (
            <div key={i.id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-medium text-card-foreground">{i.full_name}</p>
                  {status(i)}
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {i.church_role ? `${i.church_role} · ` : ""}{roleLabel(i.role)} · WhatsApp {formatPhone(i.whatsapp)}
                  {i.accepted_email ? ` · ${i.accepted_email}` : ""}
                  {i.ministries.length ? ` · ${i.ministries.map((m) => m.name).join(", ")}` : ""}
                </p>
                {i.send_error && i.status === "pending" && <p className="text-[11px] text-destructive mt-0.5">{i.send_error}</p>}
              </div>
              {i.status !== "accepted" && (
                <div className="flex gap-1">
                  <Button size="icon" variant="ghost" title="Reenviar pelo robô (link novo)" onClick={() => resend(i, true)}>
                    <RotateCw className="w-4 h-4" />
                  </Button>
                  <Button size="icon" variant="ghost" title="Gerar link para eu enviar" onClick={() => resend(i, false)}>
                    <Copy className="w-4 h-4" />
                  </Button>
                  <Button size="icon" variant="ghost" title="Cancelar convite" onClick={() => cancel(i)}>
                    <X className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Novo convite */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md max-h-[92dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Convidar para a equipe</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="inv_name">Nome *</Label>
              <Input id="inv_name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              <p className="text-xs text-muted-foreground">A pessoa pode corrigir ao completar o cadastro.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="inv_whatsapp">WhatsApp *</Label>
              <Input id="inv_whatsapp" inputMode="tel" placeholder="(85) 9 9999-9999" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
            </div>
            {leader ? (
              <p className="text-xs text-muted-foreground rounded-md bg-muted p-2">
                A pessoa entra como <b className="text-foreground">Visualizador</b>: vê a agenda, as escalas e o telão. Para outro perfil, fale com o administrador.
              </p>
            ) : (
            <div className="space-y-2">
              <Label>Perfil *</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">{ROLES.find((r) => r.value === form.role)?.hint}</p>
            </div>
            )}
            <div className="space-y-2">
              <Label>Função na igreja</Label>
              <Select value={form.church_role || "none"} onValueChange={(v) => setForm({ ...form, church_role: v === "none" ? "" : v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Não informada</SelectItem>
                  {churchRoles.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Áreas{leader ? " *" : ""}</Label>
              <ChipSelect options={ministries} value={form.ministry_ids} onChange={(ids) => setForm({ ...form, ministry_ids: ids })} empty="Nenhuma área cadastrada" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}Enviar convite pelo robô
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Link para o admin mandar do próprio WhatsApp */}
      <Dialog open={!!created} onOpenChange={(o) => !o && setCreated(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Convite de {created?.full_name.split(" ")[0]}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Mande esta mensagem pelo seu WhatsApp. O link anterior deixou de valer.</p>
          <pre className="whitespace-pre-wrap [overflow-wrap:anywhere] font-sans text-sm rounded-md bg-muted p-3 max-h-64 overflow-y-auto">{created?.message}</pre>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button className="flex-1" asChild>
              <a href={`https://wa.me/${created?.whatsapp || ""}?text=${encodeURIComponent(created?.message || "")}`} target="_blank" rel="noreferrer">
                <Send className="w-4 h-4 mr-2" />Abrir no meu WhatsApp
              </a>
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => copy(created?.message || "")}>
              <Copy className="w-4 h-4 mr-2" />Copiar mensagem
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
