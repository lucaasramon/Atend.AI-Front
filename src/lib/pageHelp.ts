// Explicação de cada tela do painel: para que serve, quem acessa e o que dá para fazer

export interface PageHelp {
  purpose: string;
  who: string;
  actions?: string[];
}

const ALL = "Administrador, Agenda e Visualizador (o Visualizador só consulta).";
const ADMIN = "Somente Administrador.";

const HELP: Record<string, PageHelp> = {
  "/admin": {
    purpose: "Visão geral do sistema de atendimento por IA: clientes cadastrados, situação dos robôs e avisos recentes.",
    who: ADMIN,
  },
  "/admin/clients": {
    purpose: "Lista dos clientes do atendimento por IA no WhatsApp (empresas que usam o robô de atendimento).",
    who: ADMIN,
    actions: ["Cadastrar cliente", "Conectar o WhatsApp do cliente pelo QR code", "Ver o status da conexão"],
  },
  "/admin/clients/": {
    purpose: "Detalhes de um cliente do atendimento por IA: dados, plano, instância do WhatsApp e configurações do robô.",
    who: ADMIN,
  },
  "/admin/inicio": {
    purpose: "Seu resumo: o que está pendente para você, sua próxima escala, os eventos da sua área e o que está acontecendo na igreja.",
    who: `${ALL} Membros com acesso também veem esta tela.`,
    actions: [
      "Marcar como feitas as tarefas de checklist de evento que são suas e confirmar ciência",
      "Ver a próxima escala e marcar o checklist da sua função",
      "Ver aniversariantes da semana e inscrições abertas (copiar ou enviar o link)",
      "Pedir oração ou solicitar visita (só os pastores veem)",
      "Pastores e administradores: números da igreja, gráficos, visitantes para procurar e pedidos de oração/visita",
    ],
  },
  "/admin/minha-conta": {
    purpose: "Seus dados do cadastro da igreja e a senha de acesso.",
    who: "Todos que entram na plataforma, inclusive membros.",
    actions: ["Atualizar nascimento, bairro, estado civil e os ministérios em que quer servir", "Trocar a senha"],
  },
  "/admin/agenda": {
    purpose:
      "Central dos eventos da igreja. Tudo o que é cadastrado aqui entra no calendário e o robô D.Sync avisa nos grupos do WhatsApp antes de cada evento.",
    who: ALL,
    actions: [
      "Criar, editar e excluir eventos das suas áreas (todos veem os eventos de todas as áreas)",
      "Montar o checklist de cada evento (buffet, som, decoração...) com responsáveis e prazos",
      "Importar o calendário do ano por planilha",
      "Ver a prévia das mensagens e os próximos lembretes",
      "Admin: configurar lembretes e resumos, liberar grupos e editar modelos de checklist",
    ],
  },
  "/admin/calendario": {
    purpose: "Calendário com todos os eventos, por mês ou pelo ano inteiro. As cores indicam o tipo de evento.",
    who: ALL,
    actions: ["Alternar entre Mês e Ano", "Clicar em um evento para ver os detalhes", "Filtrar por categoria clicando na legenda"],
  },
  "/admin/locais": {
    purpose: "Mostra se cada espaço da igreja (Templo, sala das crianças...) está livre ou ocupado em cada dia da semana.",
    who: ALL,
    actions: ["Navegar entre as semanas", "Admin: cadastrar, renomear e desativar locais"],
  },
  "/admin/pops": {
    purpose:
      "Procedimentos padrão (POPs) dos ministérios, como a rotina da mídia. Os POPs com repetição são enviados no grupo do ministério no dia programado.",
    who: ALL,
    actions: ["Marcar os passos feitos hoje", "Ver o histórico de execuções", "Admin: cadastrar POPs e enviar no grupo na hora"],
  },
  "/admin/escalas": {
    purpose:
      "Quem serve em cada culto e em qual área. A escala vai para o grupo da área; o checklist no privado só é enviado em eventos marcados com \"Avisar também no privado\".",
    who: ALL,
    actions: [
      "Por área: escolher a área (a sua já vem marcada) e ver a escala por data, com destaque para os dias em que você serve",
      "Por área → Quadro: pessoas × datas, para o líder ver quem está sobrecarregado e quem ainda não serviu",
      "Copiar a escala da área já formatada para o grupo do WhatsApp",
      "Por evento: os próximos eventos com a escala de todas as áreas",
      "Criar escala: escolher evento e área, marcar as pessoas e o que cada uma vai fazer",
      "Usuários da plataforma já aparecem como membros, com as suas áreas",
      "Cadastrar quem serve sem usar o sistema e as funções (com POP) de cada área",
      "A escala também aparece ao abrir o evento na Agenda e no Calendário",
    ],
  },
  "/admin/telao": {
    purpose: "Tudo o que vai para o telão pela plataforma (sala infantil, placa de carro, frase da pregação) espera alguém da Mídia aprovar.",
    who: "Quem é da área Mídia.",
    actions: [
      "Quando chega um pedido, ele aparece em tela cheia, com som, em qualquer tela: Aprovar e mostrar ou Recusar",
      "Ative os avisos do telão neste aparelho para receber a notificação mesmo com a plataforma em outra aba",
      "Pedido sem resposta em 5 minutos expira; aqui fica o histórico do dia",
    ],
  },
  "/admin/placas": {
    purpose: "Chamar o dono de um carro pelo telão: escreva a placa e ela aparece no aviso do telão por 1 minuto.",
    who: "Administrador e quem está na escala de hoje.",
    actions: [
      "Escrever a placa (ABC-1234 ou ABC1D23) e tocar em Mostrar no telão",
      "Tirar do telão antes do tempo, se o dono já apareceu",
      "Chamar de novo uma placa chamada hoje",
    ],
  },
  "/admin/criancas": {
    purpose: "Sala das crianças: cada criança do culto recebe um código simples. Para chamar o responsável, o telão mostra só o código, nunca o nome.",
    who: "Administrador e quem é da área Crianças (marcada em Ministérios).",
    actions: [
      "Escolher o culto ou evento",
      "Escrever o nome da criança e tocar em Adicionar: o código sai sozinho (1, 2, 3...) ou você escolhe",
      "Chamar o responsável no telão pelo código; o aviso some sozinho em 1 minuto",
    ],
  },
  "/admin/pregacoes": {
    purpose:
      "Esboço das pregações em blocos (introdução, pontos, ilustração, apelo) com versículos e tempo de cada parte, e o painel do púlpito para pregar pelo celular ou tablet.",
    who: "Cada pastor vê e edita as suas pregações. O líder da Mídia vê as de todos (só leitura) para preparar a projeção.",
    actions: [
      "Criar a pregação e ligar ao culto da Agenda",
      "Importar arquivo (PDF, Word, PowerPoint, foto do esboço...): a IA monta os blocos. Para ela achar as frases do telão, escreva \"TELÃO:\" antes da frase ou use marca-texto; confira tudo antes do culto",
      "Em cada bloco: texto principal, versículos (cole o texto), frases para a projeção, anotações e minutos planejados",
      "Projeção: abre versículos e frases em tela cheia, um por slide, para o telão (setas/espaço passam, B deixa a tela preta)",
      "Telão (Holyrics): no púlpito, toque numa frase para ela aparecer no telão; \"Tirar do telão\" remove",
      "Púlpito: tela sempre acesa, letras grandes, toque nas laterais para passar de bloco, relógio do bloco e total",
      "Funciona sem internet: abra a pregação uma vez com internet antes do culto",
      "Histórico: quando e quanto tempo levou cada pregação",
    ],
  },
  "/admin/inscricoes": {
    purpose:
      "Formulários de inscrição dos eventos (retiro, curso, conferência). Cada formulário tem um link e um QR code; quem se inscreve aparece na lista na hora.",
    who: "Administrador e Agenda (Agenda só nos eventos das suas áreas).",
    actions: [
      "Criar formulário: escolher o evento, limite de vagas, prazo e perguntas extras (camiseta, alergia...)",
      "Compartilhar o link no WhatsApp ou projetar o QR code",
      "Acompanhar inscritos e lista de espera (a lista atualiza sozinha)",
      "Abrir/fechar inscrições, remover inscritos e baixar a planilha",
      "Na Agenda, o botão de prancheta em cada evento abre ou cria o formulário",
    ],
  },
  "/admin/cadastros": {
    purpose:
      "Cadastro de membros, frequentadores e visitantes feito pela própria pessoa, por um link (sem login). Se a pessoa preencher de novo com o mesmo WhatsApp, os dados são atualizados.",
    who: ADMIN,
    actions: [
      "Compartilhar o link ou o QR code do cadastro",
      "Filtrar novos, visitantes, frequentadores, membros e aniversariantes do mês",
      "Ver os dados, o pedido de oração e chamar no WhatsApp",
      "Incluir a pessoa nas Escalas (vira membro com as áreas que ela escolheu)",
      "Parabéns automáticos: o robô manda no WhatsApp de cada aniversariante do dia uma mensagem da igreja com um versículo",
      "Baixar a planilha",
    ],
  },
  "/admin/midia": {
    purpose:
      "Demandas da equipe de mídia (posts, artes, captações, gravações) com prazos, responsáveis e briefing. O robô lembra o responsável 2 dias antes e no dia do prazo.",
    who: ALL,
    actions: [
      "Criar demandas do grupo ou de uma pessoa",
      "Mudar o status: A fazer → Em produção → Em revisão → Entregue",
      "Gerar o pacote de demandas a partir de um evento",
    ],
  },
  "/admin/confirmacoes": {
    purpose:
      "Acompanha se os líderes confirmaram que viram os eventos do seu ministério. Sem confirmação no prazo, o pastor responsável é avisado; depois, os administradores.",
    who: ADMIN,
    actions: ["Ver quem confirmou e quem está pendente", "Ajustar o prazo de cada nível", "Ligar ou desligar os pedidos de confirmação"],
  },
  "/admin/aprovacoes": {
    purpose:
      "Eventos cadastrados pela equipe que esperam aprovação. Só depois de aprovados eles entram nos lembretes e no calendário público.",
    who: ADMIN,
    actions: ["Aprovar (vale para todas as datas de um evento que se repete)", "Recusar informando o motivo; quem cadastrou é avisado no WhatsApp"],
  },
  "/admin/ministerios": {
    purpose:
      "Cadastro dos ministérios. Cada um pode ter um grupo do WhatsApp (que recebe só os avisos dos seus eventos), um líder e um pastor responsável.",
    who: ADMIN,
    actions: ["Cadastrar ministérios", "Definir grupo, líder, pastor e cor", "Marcar qual é o ministério de Mídia"],
  },
  "/admin/usuarios": {
    purpose:
      "Quem pode entrar no sistema. Ao cadastrar, a pessoa recebe no WhatsApp o link de acesso, o login e uma senha temporária.",
    who: ADMIN,
    actions: [
      "Perfis: Administrador (tudo), Agenda (edita eventos) e Visualizador (só vê)",
      "Função na igreja (Pastor(a), Líder, Voluntário(a)...) e áreas da pessoa",
      "Quem tem perfil Agenda só cria e edita eventos das suas áreas",
      "Reenviar o acesso quando o link expirar",
      "Editar e excluir usuários",
    ],
  },
  "/admin/notifications": {
    purpose: "Avisos do sistema de atendimento por IA para os administradores (novos clientes, pedidos de suporte etc.).",
    who: ADMIN,
  },
  "/admin/audit": {
    purpose: "Histórico das ações feitas pelos administradores (quem fez o quê e quando), para conferência.",
    who: ADMIN,
  },
  "/admin/health": {
    purpose: "Monitoramento da infraestrutura do atendimento por IA: robôs pausados, interrupções e situação dos serviços.",
    who: ADMIN,
  },
  "/admin/settings": {
    purpose: "Configurações gerais do sistema de atendimento por IA.",
    who: ADMIN,
  },
};

/** Explicação da tela atual (rotas com parâmetro usam o prefixo, ex.: /admin/clients/:id) */
export function helpFor(path: string): PageHelp | null {
  if (HELP[path]) return HELP[path];
  const prefix = Object.keys(HELP)
    .filter((k) => k.endsWith("/") && path.startsWith(k))
    .sort((a, b) => b.length - a.length)[0];
  return prefix ? HELP[prefix] : null;
}
