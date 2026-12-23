export interface Card {
  id: string;
  numero: number;
  descricao: string;
  sistema: string;
  area: string;
  time: string;
  linguagem: string;
  data: string; // yyyy-mm-dd
  obs: string;
  // registrado sozinho ao ir para Validar sem linguagem ou "o que foi feito"
  incompleto?: boolean;
}

export interface Sistema {
  id: string;
  nome: string;
  aliases: string[];
}

export interface Bloco {
  id: string;
  label: string;
  conteudo: string; // secreto com senha mestra: "enc:<iv>:<dados>"
  secreto?: boolean;
  tabela?: boolean; // conteudo em TSV
  checklist?: boolean; // conteudo com uma linha "- [x] item" por item
  sql?: boolean; // destaque de sintaxe e botão formatar; sem valor = detecta
  json?: boolean;
  linhas?: boolean; // nota rápida: cada linha é copiável
}

export interface Nota {
  id: string;
  titulo: string;
  blocos: Bloco[];
  fixada: boolean;
  cor: string;
  atualizado: string;
  tags?: string[];
}

// nota removida fica DIAS_LIXEIRA dias antes de sumir
export interface Removida {
  nota: Nota;
  removido: string; // ISO
}
export const DIAS_LIXEIRA = 7;

export type Status = 'todo' | 'doing' | 'blocked' | 'done';
export type Prioridade = 'baixa' | 'media' | 'alta' | 'urgente';
export type Tipo = 'card' | 'tarefa' | 'ajuda' | 'verificacao';

export interface Tarefa {
  id: string;
  titulo: string;
  descricao: string;
  status: Status;
  prioridade: Prioridade;
  tipo: Tipo;
  tags?: string[];
  numeroCard?: number | null;
  prazo?: string | null;
  criado: string;
  concluido?: string | null;
  checklist?: ItemChecklist[];
  // "trabalho executado" pedido ao concluir; vira o obs do card
  trabalho?: string;
  // tipo ajuda: quem foi ajudado
  pessoa?: string;
  // tempo em "Fazendo": acumulado (ms) e início da rodada atual (ISO)
  tempo?: number;
  inicio?: string | null;
  // último Status do quadro do GitHub aplicado (só move a tarefa quando muda)
  statusGh?: string;
}

export interface ItemChecklist {
  id: string;
  texto: string;
  feito: boolean;
}

export type CampoCard = 'sistema' | 'area' | 'time' | 'linguagem';

export interface Config {
  senha?: { salt: string; verificador: string } | null;
  // label do GitHub (chaveNome) -> campo do card
  labels?: Record<string, CampoCard | 'ignorar'>;
  // sistema (chaveNome) -> linguagem, aprendido ao salvar card
  linguagens?: Record<string, string>;
  // issues atribuídas já levadas às tarefas, para não recriar tarefa removida
  issuesVistas?: number[];
  // ids de MENUS escondidos na barra do topo
  menusOcultos?: string[];
  // ids das ferramentas favoritas, na ordem em que foram marcadas
  favoritas?: string[];
  // ferramentas novas já abertas, para tirar o selo "novo"
  vistas?: string[];
  // ferramentas escondidas do menu (continuam no Ctrl+K e na colagem)
  ferramentasOcultas?: string[];
  // dias em que cada ferramenta foi aberta e o último (yyyy-mm-dd)
  usoFerramentas?: Record<string, { dias: number; ultimo: string }>;
  usoDesde?: string;
  // "agora não" da sugestão de esconder as sem uso
  sugestaoOcultar?: string;
}

// sequência de passos de texto (Ferramentas › Receitas)
export interface Passo {
  tipo: string;
  p: Record<string, string | boolean>;
}

export interface Receita {
  id: string;
  nome: string;
  passos: Passo[];
}

export interface Dados {
  versao: number;
  cards: Card[];
  sistemas: Sistema[];
  notas: Nota[];
  tarefas: Tarefa[];
  vars: Record<string, string>;
  config: Config;
  lixeira?: Removida[];
  receitas?: Receita[];
}

export const MENUS = [
  { id: 'cards', nome: 'Histórico', tecla: '1' },
  { id: 'notas', nome: 'Notas', tecla: '2' },
  { id: 'tarefas', nome: 'Tarefas', tecla: '3' },
  { id: 'ferramentas', nome: 'Ferramentas', tecla: '4' },
];

export const ISSUE_URL = 'https://github.com/geosiap/tiflux/issues/';

export const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export const COLUNAS: { status: Status; titulo: string }[] = [
  { status: 'todo', titulo: 'A fazer' },
  { status: 'doing', titulo: 'Fazendo' },
  { status: 'blocked', titulo: 'Impedido' },
  { status: 'done', titulo: 'Concluído' },
];

export const PRIORIDADES: { valor: Prioridade; label: string }[] = [
  { valor: 'urgente', label: 'Urgente' },
  { valor: 'alta', label: 'Alta' },
  { valor: 'media', label: 'Média' },
  { valor: 'baixa', label: 'Baixa' },
];

export const TIPOS: { valor: Tipo; label: string }[] = [
  { valor: 'card', label: 'Card' },
  { valor: 'tarefa', label: 'Tarefa' },
  { valor: 'ajuda', label: 'Ajuda' },
  { valor: 'verificacao', label: 'Verificação' },
];

export const CORES = ['', 'amarelo', 'verde', 'azul', 'roxo', 'vermelho'];

export const novoId = () => crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
export const hoje = () => new Date().toLocaleDateString('sv-SE');
export const dataBr = (d: string) => d.split('-').reverse().join('/');
// lista separada por vírgula (sistema, área, linguagem)
export const partes = (s: string) => [...new Set((s ?? '').split(',').map((x) => x.trim()).filter(Boolean))];
export const chaveNome = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

// diferença em dias entre duas datas yyyy-mm-dd (b - a)
export const diasEntre = (a: string, b: string) =>
  Math.round((Date.parse(b + 'T00:00') - Date.parse(a + 'T00:00')) / 86400000);

// selo de prazo da tarefa (tarefas e início)
export function prazoTarefa(t: Tarefa): { texto: string; nivel: string } | null {
  if (!t.prazo) return null;
  if (t.status === 'done') return { texto: dataBr(t.prazo).slice(0, 5), nivel: 'ok' };
  const d = diasEntre(hoje(), t.prazo);
  if (d < 0) return { texto: `atrasada ${-d}d`, nivel: 'atrasada' };
  if (d === 0) return { texto: 'vence hoje', nivel: 'hoje' };
  if (d <= 2) return { texto: d === 1 ? 'amanhã' : `em ${d}d`, nivel: 'proxima' };
  return { texto: dataBr(t.prazo).slice(0, 5), nivel: 'ok' };
}

// troca de status cuidando da data de conclusão e do tempo em "Fazendo"
export function mudarStatus(t: Tarefa, status: Status): Tarefa {
  if (t.status === status) return t;
  const agora = new Date();
  const tempo = (t.tempo ?? 0) + (t.inicio ? agora.getTime() - Date.parse(t.inicio) : 0);
  return {
    ...t,
    status,
    concluido: status === 'done' ? (t.concluido ?? hoje()) : null,
    tempo,
    inicio: status === 'doing' ? agora.toISOString() : null,
  };
}

export function tempoTarefa(t: Tarefa) {
  const ms = (t.tempo ?? 0) + (t.inicio ? Date.now() - Date.parse(t.inicio) : 0);
  const min = Math.round(ms / 60000);
  if (!min && !t.inicio) return '';
  return min < 60 ? `${min}min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
}

// "Ajudar Diniz com..." sem pessoa informada
export const pessoaTarefa = (t: Tarefa) => t.pessoa?.trim() || t.titulo.match(/^ajudar\s+(?:o\s+|a\s+)?([\p{L}]+)/iu)?.[1] || '';

const PRIO_RAPIDA: Record<string, Prioridade> = { urgente: 'urgente', alta: 'alta', media: 'media', 'média': 'media', baixa: 'baixa' };

// "#7570 título !alta 20/11": número vira card, !prioridade e dd/mm[/aa] viram prioridade e prazo.
// buscar: só o número informado, título vem do GitHub
export function tarefaRapida(txt: string): { tarefa: Tarefa; buscar: number | null } | null {
  let prioridade: Prioridade = 'media';
  let prazo: string | null = null;
  const resto = txt
    .replace(/(^|\s)!(urgente|alta|m[eé]dia|baixa)(?=\s|$)/i, (_, e: string, p: string) => ((prioridade = PRIO_RAPIDA[p.toLowerCase()]), e))
    .replace(/(^|\s)(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?=\s|$)/, (t, e: string, d: string, m: string, a?: string) => {
      const x = `${a ? (a.length === 2 ? '20' + a : a) : hoje().slice(0, 4)}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
      if (new Date(x + 'T00:00').toLocaleDateString('sv-SE') !== x) return t;
      prazo = x;
      return e;
    })
    .replace(/\s+/g, ' ')
    .trim();
  if (!resto) return null;
  const m = resto.match(/^#?(\d{3,})\s*[-–:]?\s*(.*)$/);
  return {
    tarefa: {
      id: novoId(),
      titulo: m ? m[2] || `Card #${m[1]}` : resto,
      descricao: '',
      status: 'todo',
      prioridade,
      tipo: m ? 'card' : 'ajuda',
      numeroCard: m ? +m[1] : null,
      prazo,
      criado: hoje(),
    },
    buscar: m && !m[2] ? +m[1] : null,
  };
}

// id antigo do menu/painel Tarefas
export const semKanban = (l: string[] = []) => l.map((x) => (x === 'kanban' ? 'tarefas' : x));
