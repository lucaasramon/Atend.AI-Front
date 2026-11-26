// Convite para a equipe:
//   ?token=  convite da pessoa (link no WhatsApp): completa nome, e-mail e senha
//   ?link=   link aberto (vale para várias pessoas): informa nome, e-mail, WhatsApp e senha
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth, AuthUser } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

interface InviteInfo {
  full_name?: string;
  label?: string | null;
  role: string;
  church_role: string | null;
  areas: string[];
}

const joinNames = (n: string[]) => (n.length <= 1 ? n.join("") : `${n.slice(0, -1).join(", ")} e ${n[n.length - 1]}`);

export default function InvitePage() {
  const [params] = useSearchParams();
  const linkToken = params.get("link") || "";
  const isLink = !!linkToken;
  const token = linkToken || params.get("token") || "";
  const endpoint = `/api/public/invites/${isLink ? "link/" : ""}${encodeURIComponent(token)}`;
  const navigate = useNavigate();
  const { toast } = useToast();
  const { setUserFromToken } = useAuth();

  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ full_name: "", email: "", whatsapp: "", password: "" });
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!token) {
      setError("Link inválido.");
      return;
    }
    api.get<InviteInfo>(endpoint)
      .then((i) => {
        setInfo(i);
        setForm((f) => ({ ...f, full_name: i.full_name || "" }));
      })
      .catch((e: Error) => setError(e.message));
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.full_name.trim().length < 3) return toast({ title: "Informe o seu nome completo", variant: "destructive" });
    if (!form.email.trim()) return toast({ title: "Informe o seu e-mail", variant: "destructive" });
    if (isLink && form.whatsapp.replace(/\D/g, "").length < 10) return toast({ title: "Informe o seu WhatsApp com DDD", variant: "destructive" });
    if (form.password.length < 6) return toast({ title: "A senha deve ter no mínimo 6 caracteres", variant: "destructive" });
    setSaving(true);
    try {
      const { whatsapp: _w, ...rest } = form;
      const res = await api.post<{ token: string; user: AuthUser }>(endpoint, isLink ? form : rest);
      setUserFromToken(res.token, res.user);
      toast({ title: "Cadastro concluído!", description: "Bem-vindo(a) à equipe." });
      navigate("/admin/inicio", { replace: true });
    } catch (err: any) {
      toast({ title: "Não foi possível concluir", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const firstName = info?.full_name?.split(" ")[0];

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-primary">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-full bg-primary flex items-center justify-center">
            <UserPlus className="w-6 h-6 text-primary-foreground" />
          </div>
          <h1 className="text-xl font-semibold">{firstName ? `Olá, ${firstName}!` : "Convite para a equipe"}</h1>
          {info && (
            <p className="text-sm text-muted-foreground">
              Você foi convidado(a) para a equipe{info.areas.length ? <> da <b>{joinNames(info.areas)}</b></> : null}. Complete o seu cadastro para entrar.
            </p>
          )}
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="space-y-4 text-center">
              <p className={`text-sm ${error.startsWith("Você já") ? "text-foreground" : "text-destructive"}`}>{error}</p>
              <Button variant={error.startsWith("Você já") ? "default" : "outline"} className="w-full" onClick={() => navigate("/login")}>Ir para o login</Button>
            </div>
          ) : !info ? (
            <div className="flex justify-center py-6"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="full_name">Seu nome</Label>
                <Input
                  id="full_name"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  autoComplete="name"
                  autoFocus={isLink}
                />
                {!isLink && <p className="text-xs text-muted-foreground">Pode corrigir se estiver errado.</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Seu e-mail</Label>
                <Input
                  id="email"
                  type="email"
                  inputMode="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="voce@email.com"
                  autoComplete="email"
                  autoFocus={!isLink}
                />
                <p className="text-xs text-muted-foreground">É com ele que você vai entrar na plataforma.</p>
              </div>
              {isLink && (
                <div className="space-y-2">
                  <Label htmlFor="whatsapp">Seu WhatsApp</Label>
                  <Input
                    id="whatsapp"
                    type="tel"
                    inputMode="tel"
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    placeholder="(85) 9 9999-9999"
                    autoComplete="tel"
                  />
                  <p className="text-xs text-muted-foreground">Para receber as escalas e os avisos.</p>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="password">Crie uma senha</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={show ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Mínimo 6 caracteres"
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShow(!show)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    title={show ? "Esconder senha" : "Mostrar senha"}
                  >
                    {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={saving}>
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Concluir cadastro
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
