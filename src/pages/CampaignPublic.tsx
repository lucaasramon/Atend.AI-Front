import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { HandHeart, Loader2, Share2, Users } from "lucide-react";
import { api } from "@/lib/api";
import { eventImageUrl } from "@/lib/events";
import { PublicCampaign, campaignUrl, formatBRL, progressPct } from "@/lib/campaigns";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

/** Página pública da campanha (sem login): história, meta, arrecadado e botões de ajudar/compartilhar */
export default function CampaignPublic() {
  const { slug = "" } = useParams();
  const { toast } = useToast();
  const [c, setC] = useState<PublicCampaign | null>(null);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    api.get<PublicCampaign>(`/api/public/campaigns/${encodeURIComponent(slug)}`).then(setC).catch((e: Error) => setError(e.message));
  }, [slug]);

  useEffect(() => {
    if (c) document.title = c.title;
  }, [c]);

  const share = async () => {
    if (!c) return;
    const url = campaignUrl(c.slug);
    if (navigator.share) {
      try {
        await navigator.share({ title: c.title, text: `Ajude na campanha: ${c.title}`, url });
        return;
      } catch {
        /* cancelou: cai no copiar */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Link copiado", description: "Cole no WhatsApp ou nas redes para compartilhar." });
    } catch {
      toast({ title: "Copie o link", description: url });
    }
  };

  if (error || !c) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-muted">
        {error ? <p className="text-sm text-destructive text-center">{error}</p> : <Loader2 className="w-6 h-6 animate-spin text-primary" />}
      </div>
    );
  }

  const pct = progressPct(c.raised_cents, c.goal_cents);
  const closed = c.status === "closed";
  const longText = (c.description || "").length > 280;

  return (
    <div className="min-h-screen bg-muted px-4 py-6 sm:py-10">
      <div className="mx-auto max-w-5xl grid gap-5 md:grid-cols-[minmax(0,1fr)_320px] items-start">
        {/* História */}
        <article className="rounded-xl bg-card border border-border p-4 sm:p-5 space-y-4">
          {c.image_id ? (
            <img src={eventImageUrl(c.image_id)} alt="" className="w-full aspect-[16/9] object-cover rounded-lg" />
          ) : (
            <div className="w-full aspect-[16/9] rounded-lg bg-primary/10 flex items-center justify-center">
              <HandHeart className="w-16 h-16 text-primary/60" />
            </div>
          )}
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Campanha</p>
            <h1 className="text-2xl sm:text-3xl font-bold leading-tight">{c.title}</h1>
            <p className="text-xs text-muted-foreground">Criada em {format(new Date(c.created_at), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}</p>
          </div>
          {c.description && (
            <div className="text-sm leading-relaxed text-foreground/90">
              <p className={`whitespace-pre-line ${!expanded && longText ? "line-clamp-4" : ""}`}>{c.description}</p>
              {longText && (
                <button className="mt-1 font-semibold text-primary hover:underline" onClick={() => setExpanded((v) => !v)}>
                  {expanded ? "ver menos" : "ver tudo"}
                </button>
              )}
            </div>
          )}
        </article>

        {/* Arrecadação */}
        <aside className="rounded-xl bg-card border border-border p-5 space-y-4 md:sticky md:top-6">
          <div className="h-1.5 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-success transition-all" style={{ width: `${pct}%` }} />
          </div>

          <div>
            <p className="font-semibold">Arrecadado</p>
            <p className="text-3xl font-bold text-success leading-tight">{formatBRL(c.raised_cents)}</p>
            <p className="text-muted-foreground">de {formatBRL(c.goal_cents)}</p>
          </div>

          <div className="rounded-lg bg-success/10 px-3 py-2.5 text-sm space-y-1.5">
            <div className="flex justify-between"><span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" />Apoiadores</span><b>{c.supporters}</b></div>
            <div className="flex justify-between"><span>Da meta</span><b>{pct}%</b></div>
          </div>

          {closed ? (
            <p className="rounded-lg border border-border bg-muted px-3 py-2.5 text-sm text-center text-muted-foreground">
              Esta campanha foi encerrada. Obrigado a todos que ajudaram! 🙏
            </p>
          ) : (
            <Button className="w-full h-11 text-base font-semibold bg-success text-white hover:bg-success/90" onClick={() => setHelpOpen(true)}>
              <HandHeart className="w-5 h-5 mr-2" />Quero ajudar
            </Button>
          )}
          <Button variant="outline" className="w-full h-11 text-base font-semibold" onClick={share}>
            <Share2 className="w-4 h-4 mr-2" />Compartilhar
          </Button>

          {c.organizer && (
            <div className="flex items-center gap-3 rounded-lg bg-muted/60 p-3 border-t border-border">
              <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-semibold text-sm shrink-0">
                {initials(c.organizer)}
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">Organizado por</p>
                <p className="font-semibold text-sm truncate">{c.organizer}</p>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Doação online entra com a integração de pagamento */}
      <Dialog open={helpOpen} onOpenChange={setHelpOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Obrigado por querer ajudar! 💚</DialogTitle>
            <DialogDescription>
              A doação online por aqui estará disponível em breve. Enquanto isso, fale com a liderança da igreja para contribuir, e compartilhe esta campanha.
            </DialogDescription>
          </DialogHeader>
          <Button variant="outline" onClick={() => { setHelpOpen(false); share(); }}>
            <Share2 className="w-4 h-4 mr-2" />Compartilhar campanha
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
