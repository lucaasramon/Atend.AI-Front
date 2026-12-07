import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarDays, Clock, Loader2, MapPin, Users } from "lucide-react";
import { api } from "@/lib/api";
import { eventImageUrl } from "@/lib/events";
import { cap } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

interface Team {
  ministry: string;
  color: string | null;
  people: { role: string | null; name: string }[];
}

interface Info {
  title: string;
  description: string | null;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  image_id: string | null;
  teams: Team[];
}

/** Junta quem tem a mesma função: "Stories — Marília, Ayra" */
function byRole(people: Team["people"]) {
  const out: { role: string | null; names: string[] }[] = [];
  for (const p of people) {
    const g = out.find((x) => x.role === p.role);
    if (g) g.names.push(p.name);
    else out.push({ role: p.role, names: [p.name] });
  }
  return out;
}

/** Escala pública do evento (link do lembrete no grupo da liderança): abre sem login */
export default function EventRosterPublic() {
  const { token = "" } = useParams();
  const [info, setInfo] = useState<Info | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get<Info>(`/api/roster/evento/${encodeURIComponent(token)}`).then(setInfo).catch((e: Error) => setError(e.message));
  }, [token]);

  useEffect(() => {
    if (info) document.title = `Escala · ${info.title}`;
  }, [info]);

  if (error || !info) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-muted">
        {error ? <p className="text-sm text-destructive text-center">{error}</p> : <Loader2 className="w-6 h-6 animate-spin text-primary" />}
      </div>
    );
  }

  const start = new Date(info.starts_at);
  const people = info.teams.reduce((n, t) => n + t.people.length, 0);

  return (
    <div className="min-h-screen bg-muted px-4 py-6">
      <div className="mx-auto w-full max-w-md space-y-4">
        <Card className="overflow-hidden">
          {info.image_id && <img src={eventImageUrl(info.image_id)} alt="" className="w-full max-h-64 object-cover" />}
          <CardContent className="p-5 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-primary">Escala do evento</p>
            <h1 className="text-2xl font-bold leading-tight">{info.title}</h1>
            <div className="space-y-1.5 text-sm text-muted-foreground">
              <p className="flex items-center gap-2"><CalendarDays className="w-4 h-4 shrink-0" />{cap(format(start, "EEEE, dd 'de' MMMM", { locale: ptBR }))}</p>
              <p className="flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0" />
                {format(start, "HH:mm")}
                {info.ends_at && ` às ${format(new Date(info.ends_at), "HH:mm")}`}
              </p>
              {info.location && <p className="flex items-center gap-2"><MapPin className="w-4 h-4 shrink-0" />{info.location}</p>}
            </div>
            {info.description && <p className="text-sm whitespace-pre-line border-t border-border pt-3">{info.description}</p>}
          </CardContent>
        </Card>

        {info.teams.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center space-y-2">
              <Users className="w-8 h-8 mx-auto text-muted-foreground" />
              <p className="text-sm text-muted-foreground">A escala deste evento ainda não foi montada.</p>
            </CardContent>
          </Card>
        ) : (
          <>
            <p className="text-sm text-muted-foreground px-1">
              {info.teams.length} {info.teams.length === 1 ? "área" : "áreas"} · {people} {people === 1 ? "pessoa escalada" : "pessoas escaladas"}
            </p>
            {info.teams.map((t) => (
              <Card key={t.ministry} className="overflow-hidden">
                <div className="flex items-center gap-2 px-5 py-3 border-b border-border" style={{ borderLeft: `4px solid ${t.color || "#999"}` }}>
                  <h2 className="font-semibold">{t.ministry}</h2>
                  <span className="ml-auto text-xs text-muted-foreground">{t.people.length}</span>
                </div>
                <ul className="divide-y divide-border">
                  {byRole(t.people).map((g, i) => (
                    <li key={i} className="flex items-baseline gap-3 px-5 py-2.5 text-sm">
                      <span className="w-28 shrink-0 text-muted-foreground">{g.role || "Equipe"}</span>
                      <span className="font-medium">{g.names.join(", ")}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
