// Mensagens automáticas: tudo o que a plataforma envia sozinha pelo WhatsApp (gerenciado pelo admin)
import { api } from "@/lib/api";

export type NoticeGroup = "agenda" | "escalas" | "midia" | "louvor" | "pessoas" | "acesso";

export interface NoticePerson {
  id: string;
  name: string;
  has_whatsapp: boolean;
}

export interface Notice {
  key: string;
  group: NoticeGroup;
  title: string;
  /** Quando é enviada */
  when: string;
  channel: "private" | "group" | "both";
  /** Quem recebe por padrão (texto) */
  audience: string;
  example: string;
  note: string | null;
  /** Não pode ser desligada */
  essential: boolean;
  /** Onde ajustar o texto e o horário */
  configure: { label: string; path: string } | null;
  enabled: boolean;
  /** Dá para escolher quem recebe */
  recipients_editable: boolean;
  default_recipients: NoticePerson[];
  /** null = quem recebe por padrão */
  custom_recipients: NoticePerson[] | null;
  updated_at: string | null;
  updated_by_name: string | null;
}

export interface TeamPerson extends NoticePerson {
  role: string;
}

export const noticesApi = {
  list: () => api.get<{ messages: Notice[]; people: TeamPerson[] }>("/api/notices"),
  setEnabled: (key: string, enabled: boolean) => api.patch<Notice>(`/api/notices/${key}`, { enabled }),
  /** null = volta para quem recebe por padrão */
  setRecipients: (key: string, recipients: string[] | null) => api.patch<Notice>(`/api/notices/${key}`, { recipients }),
};

export const GROUP_LABEL: Record<NoticeGroup, string> = {
  agenda: "Agenda e eventos",
  escalas: "Escalas e tarefas",
  midia: "Mídia",
  louvor: "Louvor e telão",
  pessoas: "Pessoas",
  acesso: "Acesso à plataforma",
};

export const CHANNEL_LABEL: Record<Notice["channel"], string> = {
  private: "Privado",
  group: "Grupo",
  both: "Privado e grupo",
};

/** "Lucas" · "Lucas e Ana" · "Lucas, Ana e mais 2" */
export function namesLine(people: NoticePerson[]) {
  if (!people.length) return "ninguém";
  if (people.length <= 2) return people.map((p) => p.name.split(" ")[0]).join(" e ");
  return `${people.slice(0, 2).map((p) => p.name.split(" ")[0]).join(", ")} e mais ${people.length - 2}`;
}
