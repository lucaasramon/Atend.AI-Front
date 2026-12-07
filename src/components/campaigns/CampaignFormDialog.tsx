import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { api } from "@/lib/api";
import { eventImageUrl, prepareEventImage } from "@/lib/events";
import { Campaign, formatBRL, maskBRL, parseBRL } from "@/lib/campaigns";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = nova campanha */
  campaign: Campaign | null;
  onSaved: (c: Campaign) => void;
}

/** Criar ou editar campanha: título, descrição, meta e imagem */
export default function CampaignFormDialog({ open, onOpenChange, campaign, onSaved }: Props) {
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [goal, setGoal] = useState("");
  // preview para mostrar; mime/data só quando escolheu uma imagem nova
  const [image, setImage] = useState<{ preview: string; mime?: string; data?: string } | null>(null);
  const [imageChanged, setImageChanged] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(campaign?.title || "");
    setDescription(campaign?.description || "");
    setGoal(campaign ? maskBRL(String(campaign.goal_cents)) : "");
    setImage(campaign?.image_id ? { preview: eventImageUrl(campaign.image_id) } : null);
    setImageChanged(false);
  }, [open, campaign]);

  const chooseImage = async (file?: File) => {
    if (!file) return;
    setImageLoading(true);
    try {
      setImage(await prepareEventImage(file));
      setImageChanged(true);
    } catch (error: any) {
      toast({ title: "Imagem não aceita", description: error.message, variant: "destructive" });
    } finally {
      setImageLoading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const goalCents = parseBRL(goal);

  const save = async () => {
    if (!title.trim()) return toast({ title: "Informe o título", variant: "destructive" });
    if (goalCents <= 0) return toast({ title: "Informe a meta", description: "O valor precisa ser maior que zero.", variant: "destructive" });
    setSaving(true);
    try {
      const body = {
        title: title.trim(),
        description: description.trim(),
        goal_cents: goalCents,
        // Só manda a imagem quando mudou: nova ({ mime, data }) ou removida (null)
        ...(imageChanged ? { image: image?.data ? { mime: image.mime, data: image.data } : null } : {}),
      };
      const saved = campaign
        ? await api.patch<Campaign>(`/api/campaigns/${campaign.id}`, body)
        : await api.post<Campaign>("/api/campaigns", body);
      toast({ title: campaign ? "Campanha atualizada" : "Campanha criada", description: campaign ? undefined : "A página pública já está no ar." });
      onSaved(saved);
      onOpenChange(false);
    } catch (error: any) {
      toast({ title: "Não foi possível salvar", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{campaign ? "Editar campanha" : "Nova campanha"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="c-title">Título</Label>
            <Input id="c-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Ajude o irmão João no tratamento" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-goal">Meta</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">R$</span>
              <Input id="c-goal" inputMode="numeric" className="pl-9" value={goal} onChange={(e) => setGoal(maskBRL(e.target.value))} placeholder="0,00" />
            </div>
            {campaign && campaign.raised_cents > 0 && (
              <p className="text-xs text-muted-foreground">Já arrecadado: {formatBRL(campaign.raised_cents)}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="c-desc">Descrição</Label>
            <Textarea
              id="c-desc"
              rows={6}
              value={description}
              maxLength={10000}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Conte a história: para quem é, por que a igreja está arrecadando e como o valor será usado."
            />
          </div>

          <div className="space-y-1.5">
            <Label>Imagem</Label>
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => chooseImage(e.target.files?.[0])} />
            {image && (
              <div className="relative w-fit">
                <img src={image.preview} alt="Imagem da campanha" className="max-h-48 rounded-md border border-border object-contain" />
                <button
                  type="button"
                  onClick={() => { setImage(null); setImageChanged(true); }}
                  title="Remover imagem"
                  className="absolute -top-2 -right-2 rounded-full bg-background border border-border p-1 shadow hover:text-destructive"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <div>
              <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={imageLoading}>
                {imageLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ImagePlus className="w-4 h-4 mr-2" />}
                {image ? "Trocar imagem" : "Adicionar imagem"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Aparece no topo da página da campanha. Prefira uma foto na horizontal.</p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {campaign ? "Salvar" : "Criar campanha"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
