// Link de convite aberto: o admin (ou o líder, nas áreas dele) escolhe perfil, função e áreas e gera UM link
// que vale para várias pessoas. Quem abrir informa nome, e-mail, WhatsApp e senha e já entra com essas configurações.
// Quem já tem cadastro (mesmo e-mail ou WhatsApp) não consegue se cadastrar de novo.
import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Copy, Link2, Loader2, Send, X } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import ChipSelect from "@/components/events/ChipSelect";

interface Ministry {
  id: string;
  name: string;
  color: string | null;
}

interface InviteLink {
  id: string;
  link: string;
  label: string | null;
  role: "agenda" | "viewer";
  church_role: string | null;
  expires_at: string | null;
  uses: number;
  status: "active" | "expired";
  created_by_name: string | null;
  ministries: Ministry[];
}

// Link aberto nunca dá acesso de administrador
const ROLES = [
  { value: "viewer", label: "Visualizador", hint: "Vê a agenda, as escalas e o telão" },
  { value: "agenda", label: "Agenda", hint: "Também cria e edita eventos das áreas dele(a)" },
] as const;
const roleLabel = (r: string) => ROLES.find((x) => x.value === r)?.label || r;

const EXPIRY = [
  { value: "0", label: "Sem prazo (até eu desativar)" },
  { value: "7", label: "7 dias" },
  { value: "30", label: "30 dias" },
  { value: "90", label: "90 dias" },
];

const joinNames = (n: string[]) => (n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} e ${n[n.length - 1]}`);

/** Texto pronto para mandar no grupo do WhatsApp */
const shareText = (l: InviteLink) => {
  const areas = l.ministries.map((m) => m.name);
  return [
    `Olá! 👋 Você foi convidado(a) para a equipe${areas.length ? ` da *${joinNames(areas)}*` : ""} no *D.Sync*, a plataforma da agenda da igreja.`,
    "",
    "Faça o seu cadastro (nome, e-mail, WhatsApp e senha) por este link:",
    l.link,
  ].join("\n");
};

export default function InviteLinksPanel({
  ministries,
  churchRoles,
  leader = false,
}: {
  ministries: Ministry[];
  churchRoles: string[];
  /** Líder de área: link só como Visualizador, para as áreas que lidera (ministries já vem filtrado) */
  leader?: boolean;
}) {
  const { toast } = useToast();
  const [links, setLinks] = useState<InviteLink[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState<InviteLink | null>(null);
  const [toRevoke, setToRevoke] = useState<InviteLink | null>(null);
  const empty = () => ({
    label: "", role: "viewer", church_role: "", expires_days: "0",
    ministry_ids: leader && ministries.length === 1 ? [ministries[0].id] : ([] as string[]),
  });
  const [form, setForm] = useState(empty);

  const load = () => api.get<InviteLink[]>("/api/invites/links").then(setLinks).catch(() => {});

  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    if (leader && !form.ministry_ids.length) {
      toast({ title: "Escolha a área", description: "Para qual das suas áreas as pessoas vão servir?", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await api.post<InviteLink>("/api/invites/links", { ...form, expires_days: Number(form.expires_days) });
      setOpen(false);
      setShown(res);
      load();
    } catch (e: any) {
      toast({ title: "Não foi possível gerar o link", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const revoke = async () => {
    if (!toRevoke) return;
    try {
      await api.delete(`/api/invites/links/${toRevoke.id}`);
      toast({ title: "Link desativado", description: "Ninguém mais consegue se cadastrar por ele." });
      setToRevoke(null);
      load();
    } catch (e: any) {
      toast({ title: "Erro ao desativar", description: e.message, variant: "destructive" });
    }
  };

  const copy = async (text: string, ok: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: ok });
    } catch {
      toast({ title: "Não foi possível copiar", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Links de convite</h2>
          <p className="text-sm text-muted-foreground">
            Um link para várias pessoas: quem abrir faz o cadastro e já entra com o perfil, a função e as áreas escolhidas.
          </p>
        </div>
        <Button variant="outline" onClick={() => { setForm(empty()); setOpen(true); }}>
          <Link2 className="w-4 h-4 mr-2" />Gerar link
        </Button>
      </div>

      {links.length > 0 && (
        <div className="rounded-lg border border-border bg-card shadow-card divide-y divide-border">
          {links.map((l) => (
            <div key={l.id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-4 py-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-medium text-card-foreground">{l.label || `Link ${l.ministries.map((m) => m.name).join(", ") || "da equipe"}`}</p>
                  {l.status === "expired"
                    ? <Badge variant="outline" className="text-muted-foreground">Venceu</Badge>
                    : <Badge variant="outline" className="text-success border-success/30">Ativo</Badge>}
                  <Badge variant="secondary">{l.uses === 1 ? "1 cadastro" : `${l.uses} cadastros`}</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {[
                    l.church_role,
                    roleLabel(l.role),
                    l.ministries.map((m) => m.name).join(", ") || "sem área",
                    l.expires_at ? `até ${format(new Date(l.expires_at), "dd/MM/yyyy")}` : "sem prazo",
                    l.created_by_name && `criado por ${l.created_by_name}`,
                  ].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex gap-1">
                {l.status === "active" && (
                  <Button size="icon" variant="ghost" title="Ver e compartilhar o link" onClick={() => setShown(l)}>
                    <Copy className="w-4 h-4" />
                  </Button>
                )}
                <Button size="icon" variant="ghost" title="Desativar link" onClick={() => setToRevoke(l)}>
                  <X className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Novo link */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md max-h-[92dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Gerar link de convite</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="link_label">Nome do link</Label>
              <Input id="link_label" placeholder="Ex.: Equipe do Louvor" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
              <p className="text-xs text-muted-foreground">Só para você se organizar. Quem abrir não vê.</p>
            </div>
            {leader ? (
              <p className="text-xs text-muted-foreground rounded-md bg-muted p-2">
                Quem se cadastrar entra como <b className="text-foreground">Visualizador</b>: vê a agenda, as escalas e o telão.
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
                <p className="text-xs text-muted-foreground">
                  {ROLES.find((r) => r.value === form.role)?.hint}. Administrador só pelo convite individual.
                </p>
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
            <div className="space-y-2">
              <Label>Validade</Label>
              <Select value={form.expires_days} onValueChange={(v) => setForm({ ...form, expires_days: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EXPIRY.map((x) => <SelectItem key={x.value} value={x.value}>{x.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Link2 className="w-4 h-4 mr-2" />}Gerar link
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Link pronto para compartilhar */}
      <Dialog open={!!shown} onOpenChange={(o) => !o && setShown(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Link de convite</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Mande no grupo ou para quem quiser. Vale para quantas pessoas abrirem; quem já tem cadastro não consegue se cadastrar de novo.
          </p>
          <div className="flex gap-2">
            <Input readOnly value={shown?.link || ""} onFocus={(e) => e.target.select()} />
            <Button variant="outline" size="icon" title="Copiar link" onClick={() => copy(shown?.link || "", "Link copiado")}>
              <Copy className="w-4 h-4" />
            </Button>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <Button className="flex-1" asChild>
              <a href={`https://wa.me/?text=${encodeURIComponent(shown ? shareText(shown) : "")}`} target="_blank" rel="noreferrer">
                <Send className="w-4 h-4 mr-2" />Compartilhar no WhatsApp
              </a>
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => shown && copy(shareText(shown), "Mensagem copiada")}>
              <Copy className="w-4 h-4 mr-2" />Copiar mensagem
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Desativar */}
      <AlertDialog open={!!toRevoke} onOpenChange={(o) => !o && setToRevoke(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar este link?</AlertDialogTitle>
            <AlertDialogDescription>
              Ninguém mais consegue se cadastrar por ele. Quem já se cadastrou continua com acesso.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={revoke}>Desativar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
