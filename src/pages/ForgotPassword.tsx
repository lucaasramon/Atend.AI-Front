// Esqueci minha senha: o robô manda no WhatsApp cadastrado um link para criar a senha nova
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { KeyRound, Loader2, MessageCircle } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function ForgotPassword() {
  const [params] = useSearchParams();
  const { toast } = useToast();
  const [login, setLogin] = useState(params.get("email") || "");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      await api.post("/api/auth/forgot-password", { login });
      setSent(true);
    } catch (err: any) {
      toast({ title: "Não foi possível enviar", description: err.message, variant: "destructive" });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-primary">
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-full bg-primary flex items-center justify-center">
            {sent ? <MessageCircle className="w-6 h-6 text-primary-foreground" /> : <KeyRound className="w-6 h-6 text-primary-foreground" />}
          </div>
          <h1 className="text-xl font-semibold">{sent ? "Confira o seu WhatsApp" : "Esqueci minha senha"}</h1>
          <p className="text-sm text-muted-foreground">
            {sent
              ? "Se encontramos a sua conta, mandamos no WhatsApp cadastrado um link para criar uma senha nova. O link vale 1 hora."
              : "Informe o e-mail que você usa para entrar ou o seu WhatsApp. Vamos mandar um link no WhatsApp cadastrado."}
          </p>
        </CardHeader>
        <CardContent>
          {sent ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground text-center">
                Não chegou em alguns minutos? Confira se digitou certo ou peça ao administrador da igreja um novo acesso.
              </p>
              <Button variant="outline" className="w-full" onClick={() => setSent(false)}>Tentar de novo</Button>
              <Button className="w-full" asChild><Link to="/login">Voltar para o login</Link></Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="login">E-mail ou WhatsApp</Label>
                <Input id="login" value={login} onChange={(e) => setLogin(e.target.value)} placeholder="seu@email.com ou (85) 98765-4321" autoFocus required />
              </div>
              <Button type="submit" className="w-full" disabled={sending || !login.trim()}>
                {sending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Enviar link
              </Button>
              <p className="text-center text-xs">
                <Link to="/login" className="text-muted-foreground hover:text-foreground">← Voltar para o login</Link>
              </p>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
