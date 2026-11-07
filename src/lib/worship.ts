// Músicas da escala do louvor: vêm da biblioteca do Holyrics e vão para a lista de mídia do culto lá
import { api } from "@/lib/api";

export interface WorshipSong {
  id: string;
  holyrics_id: string;
  title: string;
  artist: string | null;
  /** Criada pela plataforma só com o nome: a Mídia precisa pôr a letra no Holyrics */
  lyrics_pending: boolean;
  /** Já está na lista de mídia do culto no Holyrics */
  in_holyrics: boolean;
}

export interface WorshipEvent {
  event: { id: string; title: string; starts_at: string };
  can_edit: boolean;
  holyrics_enabled: boolean;
  songs: WorshipSong[];
  sync: { synced_at: string | null; error: string | null; linked: boolean };
  /** O que a Mídia precisa ajustar à mão no Holyrics (a API dele não remove nem reordena) */
  adjust: { remove: { id: string; title: string }[]; order_changed: boolean };
}

export interface LibrarySong {
  id: string;
  title: string;
  artist: string;
}

export const worshipApi = {
  summary: (ids: string[]) =>
    ids.length
      ? api.get<{ event_id: string; count: number; has_error: boolean }[]>(`/api/worship/summary?ids=${ids.join(",")}`)
      : Promise.resolve([]),
  get: (eventId: string) => api.get<WorshipEvent>(`/api/worship/events/${eventId}`),
  search: (q: string) => api.get<LibrarySong[]>(`/api/worship/search?q=${encodeURIComponent(q)}`),
  add: (eventId: string, s: LibrarySong) =>
    api.post<WorshipEvent>(`/api/worship/events/${eventId}/songs`, { holyrics_id: s.id, title: s.title, artist: s.artist }),
  create: (eventId: string, title: string, artist: string) =>
    api.post<WorshipEvent>(`/api/worship/events/${eventId}/songs/new`, { title, artist }),
  order: (eventId: string, ids: string[]) => api.put<WorshipEvent>(`/api/worship/events/${eventId}/order`, { ids }),
  remove: (eventId: string, id: string) => api.delete<WorshipEvent>(`/api/worship/events/${eventId}/songs/${id}`),
  sync: (eventId: string) => api.post<WorshipEvent>(`/api/worship/events/${eventId}/sync`, {}),
  adjusted: (eventId: string) => api.post<WorshipEvent>(`/api/worship/events/${eventId}/adjusted`, {}),
};
