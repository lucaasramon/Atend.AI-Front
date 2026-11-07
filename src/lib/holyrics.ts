// Telão (Holyrics): o backend recebe a frase e repassa ao Holyrics pela internet.
// O token fica só no servidor (HOLYRICS_API_KEY / HOLYRICS_TOKEN no backend).
import { api } from "@/lib/api";
import type { ScreenRequest } from "@/lib/screen";

/** Pede para mostrar uma frase salva da pregação no telão (vira um pedido: a Mídia aprova) */
export const showOnScreen = (sermonId: string, text: string) =>
  api.post<{ request: ScreenRequest }>(`/api/sermons/${sermonId}/screen`, { text: text.trim() });

/** Tira a frase do telão */
export const clearScreen = (sermonId: string) => api.delete<{ showing: null }>(`/api/sermons/${sermonId}/screen`);

/** Mensagem de erro em linguagem simples (sem internet não tem status) */
export const screenErrorMessage = (e: unknown) => {
  const err = e as Error & { status?: number };
  return err.status ? err.message : "Sem internet neste aparelho. A frase não foi para o telão.";
};
