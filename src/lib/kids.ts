// Sala das crianças: código de cada criança no evento e chamada do responsável no telão
import { api } from "@/lib/api";
import type { RequestStatus } from "@/lib/screen";

export interface KidsEvent {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  children_count: number;
}

export interface KidChild {
  id: string;
  event_id: string;
  code: string;
  child_name: string;
  call_count: number;
  /** Está aparecendo no telão agora (null = não) */
  calling_since: string | null;
  calling_left_sec: number | null;
  /** Último pedido para o telão (a Mídia aprova) dos últimos 10 minutos */
  request: { id: string; status: RequestStatus; error: string | null; requested_at: string; decided_by: string | null } | null;
}

export const kidsApi = {
  events: () => api.get<{ events: KidsEvent[]; screen_enabled: boolean; call_seconds: number }>("/api/kids/events"),
  children: (eventId: string) => api.get<KidChild[]>(`/api/kids/events/${eventId}/children`),
  add: (eventId: string, name: string, code?: string) =>
    api.post<KidChild>(`/api/kids/events/${eventId}/children`, { name, code: code || undefined }),
  edit: (id: string, name: string, code: string) => api.put<KidChild>(`/api/kids/children/${id}`, { name, code }),
  remove: (id: string) => api.delete(`/api/kids/children/${id}`),
  call: (id: string) => api.post<{ child: KidChild; screen_text: string }>(`/api/kids/children/${id}/call`, {}),
  stopCall: (id: string) => api.delete<{ child: KidChild }>(`/api/kids/children/${id}/call`),
};

/** O mesmo texto que o servidor manda para o telão (só o código) */
export const callPreview = (code: string) => `Criança ${code} · Sala infantil`;

/** "Hoje, 19:00" · "Amanhã, 09:00" · "Domingo, 10/11, 09:00" */
export function eventWhen(iso: string) {
  const d = new Date(iso);
  const day = (x: Date) => x.toLocaleDateString("en-CA");
  const today = new Date();
  const tomorrow = new Date(Date.now() + 86_400_000);
  const yesterday = new Date(Date.now() - 86_400_000);
  const time = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (day(d) === day(today)) return `Hoje, ${time}`;
  if (day(d) === day(tomorrow)) return `Amanhã, ${time}`;
  if (day(d) === day(yesterday)) return `Ontem, ${time}`;
  const weekday = d.toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "");
  const date = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return `${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${date}, ${time}`;
}
