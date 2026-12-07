import { useEffect, useState } from "react";
import { CircleStop, ExternalLink, HandHeart, Link2, Loader2, MoreHorizontal, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { eventImageUrl } from "@/lib/events";
import { CAMPAIGN_STATUS_LABEL, Campaign, campaignUrl, formatBRL, progressPct } from "@/lib/campaigns";
import { useToast } from "@/hooks/use-toast";
import PageHeader from "@/components/PageHeader";
import ResponsiveTable from "@/components/ResponsiveTable";
import CampaignFormDialog from "@/components/campaigns/CampaignFormDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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

/** Campanhas de arrecadação: lista com progresso da meta e ações */
export default function CampaignsPage() {
  const { toast } = useToast();
  const [items, setItems] = useState<Campaign[] | null>(null);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [toDelete, setToDelete] = useState<Campaign | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = () =>
    api.get<Campaign[]>("/api/campaigns").then(setItems).catch((e: Error) => {
      setItems([]);
      toast({ title: "Não foi possível carregar", description: e.message, variant: "destructive" });
    });

  useEffect(() => {
    load();
  }, []);

  const upsert = (c: Campaign) => setItems((list) => (list?.some((x) => x.id === c.id) ? list.map((x) => (x.id === c.id ? c : x)) : [c, ...(list || [])]));

  const openForm = (c: Campaign | null) => {
    setEditing(c);
    setFormOpen(true);
  };

  const toggleStatus = async (c: Campaign) => {
    const status = c.status === "active" ? "closed" : "active";
    setBusy(c.id);
    try {
      upsert(await api.patch<Campaign>(`/api/campaigns/${c.id}`, { status }));
      toast({ title: status === "active" ? "Campanha reativada" : "Campanha encerrada", description: status === "closed" ? "A página continua no ar, mas não recebe mais doações." : undefined });
    } catch (e: any) {
      toast({ title: "Não foi possível alterar", description: e.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    const c = toDelete;
    setToDelete(null);
    try {
      await api.delete(`/api/campaigns/${c.id}`);
      setItems((list) => list?.filter((x) => x.id !== c.id) || []);
      toast({ title: "Campanha removida" });
    } catch (e: any) {
      toast({ title: "Não foi possível remover", description: e.message, variant: "destructive" });
    }
  };

  const copyLink = async (c: Campaign) => {
    try {
      await navigator.clipboard.writeText(campaignUrl(c.slug));
      toast({ title: "Link copiado" });
    } catch {
      toast({ title: "Não foi possível copiar", description: campaignUrl(c.slug), variant: "destructive" });
    }
  };

  const active = items?.filter((c) => c.status === "active") || [];
  const totalRaised = active.reduce((n, c) => n + c.raised_cents, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campanhas"
        description="Arrecadações da igreja: cada campanha ganha uma página pública para as pessoas conhecerem a causa e contribuírem."
        actions={<Button onClick={() => openForm(null)}><Plus className="w-4 h-4 mr-2" />Nova campanha</Button>}
      />

      {items && items.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Campanhas ativas</p><p className="text-2xl font-semibold">{active.length}</p></CardContent></Card>
          <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">Arrecadado nas ativas</p><p className="text-2xl font-semibold text-success">{formatBRL(totalRaised)}</p></CardContent></Card>
        </div>
      )}

      {!items ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <HandHeart className="w-10 h-10 mx-auto text-muted-foreground" />
            <p className="font-medium">Nenhuma campanha ainda</p>
            <p className="text-sm text-muted-foreground">Crie a primeira para ajudar um irmão, uma obra ou um projeto missionário.</p>
            <Button onClick={() => openForm(null)}><Plus className="w-4 h-4 mr-2" />Nova campanha</Button>
          </CardContent>
        </Card>
      ) : (
        <ResponsiveTable>
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Campanha</th>
                <th className="px-4 py-3 font-medium">Meta</th>
                <th className="px-4 py-3 font-medium">Arrecadado</th>
                <th className="px-4 py-3 font-medium min-w-[160px]">Progresso</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((c) => {
                const pct = progressPct(c.raised_cents, c.goal_cents);
                const missing = Math.max(0, c.goal_cents - c.raised_cents);
                return (
                  <tr key={c.id} className="align-middle">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        {c.image_id ? (
                          <img src={eventImageUrl(c.image_id)} alt="" className="w-14 h-10 rounded object-cover border border-border shrink-0" />
                        ) : (
                          <div className="w-14 h-10 rounded bg-muted flex items-center justify-center shrink-0"><HandHeart className="w-4 h-4 text-muted-foreground" /></div>
                        )}
                        <div className="min-w-0">
                          <p className="font-medium truncate max-w-[220px]" title={c.title}>{c.title}</p>
                          <p className="text-xs text-muted-foreground">{c.supporters} {c.supporters === 1 ? "apoiador" : "apoiadores"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{formatBRL(c.goal_cents)}</td>
                    <td className="px-4 py-3 whitespace-nowrap font-medium text-success">{formatBRL(c.raised_cents)}</td>
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full bg-success transition-all" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-xs font-semibold w-9 text-right">{pct}%</span>
                        </div>
                        <p className="text-xs text-muted-foreground whitespace-nowrap">{missing > 0 ? `Faltam ${formatBRL(missing)}` : "Meta atingida 🎉"}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={c.status === "active" ? "text-success border-success/40" : "text-muted-foreground"}>
                        {CAMPAIGN_STATUS_LABEL[c.status]}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" title="Ver página da campanha" asChild>
                          <a href={`/campanha/${c.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="w-4 h-4" /></a>
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" title="Mais ações" disabled={busy === c.id}>
                              {busy === c.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <MoreHorizontal className="w-4 h-4" />}
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openForm(c)}><Pencil className="w-4 h-4 mr-2" />Editar</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => copyLink(c)}><Link2 className="w-4 h-4 mr-2" />Copiar link</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => toggleStatus(c)}>
                              {c.status === "active" ? <><CircleStop className="w-4 h-4 mr-2" />Encerrar campanha</> : <><Play className="w-4 h-4 mr-2" />Reativar campanha</>}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setToDelete(c)}>
                              <Trash2 className="w-4 h-4 mr-2" />Remover
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ResponsiveTable>
      )}

      <CampaignFormDialog open={formOpen} onOpenChange={setFormOpen} campaign={editing} onSaved={upsert} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover a campanha?</AlertDialogTitle>
            <AlertDialogDescription>
              "{toDelete?.title}" será apagada e o link da página deixa de funcionar. Campanhas que já receberam doações não podem ser removidas: nesse caso, encerre a campanha.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remover</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
