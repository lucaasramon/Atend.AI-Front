// Pedidos para o telão: sala infantil, placa de carro e frase da pregação só aparecem depois que a Mídia aprova
import { api } from "@/lib/api";

export type RequestKind = "kid" | "car" | "phrase";
export type RequestStatus = "pending" | "approved" | "rejected" | "expired" | "failed" | "cancelled";

export interface ScreenRequest {
  id: string;
  kind: RequestKind;
  /** Exatamente o que vai aparecer no telão */
  screen_text: string;
  status: RequestStatus;
  error: string | null;
  requested_at: string;
  decided_at: string | null;
  requested_by_name: string | null;
  decided_by_name: string | null;
  /** Segundos até expirar (pedido esperando) */
  expires_in_sec: number;
}

export const screenApi = {
  pending: () => api.get<ScreenRequest[]>("/api/screen/pending"),
  today: () => api.get<ScreenRequest[]>("/api/screen/today"),
  get: (id: string) => api.get<ScreenRequest>(`/api/screen/requests/${id}`),
  approve: (id: string) => api.post<ScreenRequest>(`/api/screen/requests/${id}/approve`, {}),
  reject: (id: string) => api.post<ScreenRequest>(`/api/screen/requests/${id}/reject`, {}),
  cancel: (id: string) => api.delete<ScreenRequest>(`/api/screen/requests/${id}`),
};

export const KIND_LABEL: Record<RequestKind, string> = { kid: "Sala infantil", car: "Estacionamento", phrase: "Frase da pregação" };

/** Frase curta para quem pediu: o que aconteceu com o pedido */
export function requestStatusText(r: { status: RequestStatus; error?: string | null; decided_by?: string | null; decided_by_name?: string | null }) {
  const who = r.decided_by_name || r.decided_by;
  switch (r.status) {
    case "pending":
      return "Esperando a Mídia aprovar…";
    case "approved":
      return who ? `Aprovado por ${who}` : "Aprovado pela Mídia";
    case "rejected":
      return who ? `${who} (Mídia) recusou` : "A Mídia recusou";
    case "expired":
      return "Ninguém da Mídia aprovou a tempo. Peça de novo.";
    case "failed":
      return `A Mídia aprovou, mas o telão não mostrou: ${r.error || "tente de novo"}`;
    case "cancelled":
      return "Pedido cancelado";
  }
}
