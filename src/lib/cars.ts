// Placa de carro no telão: quem está na escala do dia escreve a placa e ela aparece no aviso do Holyrics
import { api } from "@/lib/api";
import type { ScreenRequest } from "@/lib/screen";

export interface CarCall {
  id: string;
  plate: string;
  called_at: string;
  called_by_name: string | null;
  /** Segundos que ainda faltam no telão (null = já saiu) */
  calling_left_sec: number | null;
}

export const carsApi = {
  list: () => api.get<{ calls: CarCall[]; requests: (ScreenRequest & { payload: { plate: string } })[]; screen_enabled: boolean; call_seconds: number }>("/api/cars"),
  /** Vira um pedido: só aparece no telão depois que a Mídia aprovar */
  call: (plate: string) => api.post<{ request: ScreenRequest; screen_text: string }>("/api/cars/call", { plate }),
  stop: (id: string) => api.post<{ call: CarCall }>(`/api/cars/${id}/stop`, {}),
};

/** Placa brasileira: antiga (ABC1234) ou Mercosul (ABC1D23) */
export const PLATE_RE = /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/;

/** Só letras e números, maiúsculas, até 7: "abc-1234" → "ABC1234" */
export const cleanPlate = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);

/** "ABC1234" → "ABC-1234"; Mercosul fica como está */
export const formatPlate = (p: string) => (/^[A-Z]{3}[0-9]{4}$/.test(p) ? `${p.slice(0, 3)}-${p.slice(3)}` : p);

/** O mesmo texto que o servidor manda para o telão */
export const carPreview = (plate: string) => `Placa ${formatPlate(plate)} · Estacionamento`;
