// Minha conta: o próprio cadastro da igreja (mesmo WhatsApp) e a troca de senha
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CircleUserRound, KeyRound, Loader2, UserPlus } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { MARITAL_LABEL, RELATION_LABEL, Relation, USER_ROLE_LABEL, formatPhone } from "@/lib/forms";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Account { email: string; full_name: string | null; whatsapp: string | null; role: string; church_role: string | null }
interface MyPerson {
  id: string; name: string; birth_date: string | null; whatsapp: string; gender: string | null; marital_status: string | null;
  neighborhood: string | null; relation: Relation; baptized: boolean | null; interests: string[];
}
interface Ministry { id: string; name: string; color: string | null }

export default function MyAccountPage() {
  const { toast } = useToast();
  const [data, setData] = useState<{ account: Account; person: MyPerson | null; ministries: Ministry[] } | null>(null);
  const [form, setForm] = useState<MyPerson | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get<{ account: Account; person: MyPerson | null; ministries: Ministry[] }>("/api/me/profile")
      .then((d) => {
        setData(d);
        setForm(d.person && { ...d.person, birth_date: d.person.birth_date?.slice(0, 10) || "" });
      })
      .catch((e: Error) => toast({ title: "Não foi possível carregar", description: e.message, variant: "destructive" }));
  }, []);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      await api.put("/api/me/profile", form);
      toast({ title: "Dados atualizados" });
    } catch (e: any) {
      toast({ title: "Não foi possível salvar", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  if (!data) return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  const { account } = data;
  const set = (patch: Partial<MyPerson>) => setForm((f) => (f ? { ...f, ...patch } : f));

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader title="Minha conta" description="Seus dados na igreja e a sua senha." />

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><CircleUserRound className="w-4 h-4 text-primary" />Acesso</CardTitle></CardHeader>
        <CardContent className="text-sm space-y-1">
          <p><span className="text-muted-foreground">Login:</span> {account.email}</p>
          {account.whatsapp && <p><span className="text-muted-foreground">WhatsApp:</span> {formatPhone(account.whatsapp)}</p>}
          <p><span className="text-muted-foreground">Perfil:</span> {account.church_role || USER_ROLE_LABEL[account.role] || account.role}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><UserPlus className="w-4 h-4 text-primary" />Meu cadastro na igreja</CardTitle></CardHeader>
        <CardContent>
          {!form ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Você ainda não preencheu o cadastro da igreja. Preencha com o mesmo WhatsApp da sua conta para os seus dados aparecerem aqui.
              </p>
              <Button asChild variant="outline"><Link to="/cadastro" target="_blank">Preencher o cadastro</Link></Button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-muted-foreground">
                {RELATION_LABEL[form.relation]} · WhatsApp {formatPhone(form.whatsapp)} (para trocar o número, fale com a secretaria da igreja)
              </p>
              <div className="space-y-2">
                <Label htmlFor="name">Nome completo</Label>
                <Input id="name" value={form.name} onChange={(e) => set({ name: e.target.value })} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="birth">Data de nascimento</Label>
                  <Input id="birth" type="date" max={new Date().toISOString().slice(0, 10)} value={form.birth_date || ""} onChange={(e) => set({ birth_date: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="bairro">Bairro / cidade</Label>
                  <Input id="bairro" value={form.neighborhood || ""} onChange={(e) => set({ neighborhood: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Sexo</Label>
                  <Select value={form.gender || undefined} onValueChange={(v) => set({ gender: v })}>
                    <SelectTrigger><SelectValue placeholder="Escolha" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="M">Masculino</SelectItem>
                      <SelectItem value="F">Feminino</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Estado civil</Label>
                  <Select value={form.marital_status || undefined} onValueChange={(v) => set({ marital_status: v })}>
                    <SelectTrigger><SelectValue placeholder="Escolha" /></SelectTrigger>
                    <SelectContent>
                      {Object.entries(MARITAL_LABEL).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {form.relation !== "visitor" && (
                <div className="space-y-2">
                  <Label>Você é batizado(a)?</Label>
                  <div className="flex gap-2">
                    {([true, false] as const).map((v) => (
                      <Button key={String(v)} type="button" variant={form.baptized === v ? "default" : "outline"} className="flex-1" onClick={() => set({ baptized: v })}>
                        {v ? "Sim" : "Não"}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              {data.ministries.length > 0 && (
                <div className="space-y-2">
                  <Label>Gostaria de servir em</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {data.ministries.map((m) => {
                      const on = form.interests.includes(m.id);
                      return (
                        <label key={m.id} className={`flex items-center gap-2 rounded-md border p-2 text-sm cursor-pointer ${on ? "border-primary bg-primary/5" : "border-border"}`}>
                          <Checkbox checked={on} onCheckedChange={(v) => set({ interests: v ? [...form.interests, m.id] : form.interests.filter((x) => x !== m.id) })} />
                          <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: m.color || "#999" }} />
                          {m.name}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
              <Button onClick={save} disabled={saving}>{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Salvar dados</Button>
            </div>
          )}
        </CardContent>
      </Card>

      <ChangePassword />
    </div>
  );
}

function ChangePassword() {
  const { toast } = useToast();
  const [form, setForm] = useState({ current: "", password: "", confirm: "" });
  const [saving, setSaving] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 6) return toast({ title: "A nova senha deve ter no mínimo 6 caracteres", variant: "destructive" });
    if (form.password !== form.confirm) return toast({ title: "As senhas novas não são iguais", variant: "destructive" });
    setSaving(true);
    try {
      await api.post("/api/auth/change-password", { current: form.current, password: form.password });
      setForm({ current: "", password: "", confirm: "" });
      toast({ title: "Senha alterada" });
    } catch (err: any) {
      toast({ title: "Não foi possível trocar a senha", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><KeyRound className="w-4 h-4 text-primary" />Trocar senha</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={save} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="current">Senha atual</Label>
            <Input id="current" type="password" autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="new">Nova senha</Label>
              <Input id="new" type="password" autoComplete="new-password" placeholder="Mínimo 6 caracteres" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm">Repita a nova senha</Label>
              <Input id="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="outline" disabled={saving || !form.current}>{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Trocar senha</Button>
            <Link to="/esqueci-senha" className="text-xs text-muted-foreground hover:text-foreground">Esqueceu a senha atual?</Link>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
