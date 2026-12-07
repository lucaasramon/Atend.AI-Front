/** Campanhas de arrecadação: tipos e utilitários (valores em centavos) */

export type CampaignStatus = "active" | "closed";

export interface Campaign {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  goal_cents: number;
  raised_cents: number;
  supporters: number;
  image_id: string | null;
  status: CampaignStatus;
  created_by_name: string | null;
  created_at: string;
  updated_at: string;
}

/** O que a página pública recebe (sem ids internos) */
export interface PublicCampaign {
  slug: string;
  title: string;
  description: string | null;
  image_id: string | null;
  goal_cents: number;
  raised_cents: number;
  supporters: number;
  status: CampaignStatus;
  organizer: string | null;
  created_at: string;
}

export const CAMPAIGN_STATUS_LABEL: Record<CampaignStatus, string> = {
  active: "Ativa",
  closed: "Encerrada",
};

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** 22372785 → "R$ 223.727,85" */
export const formatBRL = (cents: number) => brl.format((cents || 0) / 100);

/** Máscara do campo de valor: só dígitos, lidos como centavos ("150000" → "1.500,00") */
export function maskBRL(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^0+/, "").slice(0, 11);
  if (!digits) return "";
  return (Number(digits) / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** "1.500,00" → 150000 */
export const parseBRL = (masked: string) => Number(masked.replace(/\D/g, "") || 0);

/** Percentual da meta já arrecadado (0–100, inteiro para baixo; passa de 100 só no texto se quiser) */
export const progressPct = (raised: number, goal: number) => (goal > 0 ? Math.min(100, Math.floor((raised / goal) * 100)) : 0);

/** Endereço público da página da campanha */
export const campaignUrl = (slug: string) => `${window.location.origin}/campanha/${slug}`;
