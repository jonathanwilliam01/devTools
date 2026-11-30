import { Card, Tarefa, dataBr, hoje } from './models';

// resumo de concluídos para a daily (histórico e início)
export interface ItemResumo {
  data: string;
  titulo: string;
  obs: string;
}

export const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

export const somaDias = (d: string, n: number) => {
  const x = new Date(d + 'T00:00');
  x.setDate(x.getDate() + n);
  return x.toLocaleDateString('sv-SE');
};
const diaSemana = (d: string) => new Date(d + 'T00:00').getDay();
export const diaBr = (d: string) => (d ? `${SEMANA[diaSemana(d)]} ${dataBr(d).slice(0, 5)}` : '—');

// dia de daily mais próximo antes (-1) ou depois (1) de d; sem dias marcados anda uma semana
export function outraDaily(d: string, dias: number[], passo: 1 | -1) {
  for (let i = 1; i <= 7; i++) {
    const x = somaDias(d, i * passo);
    if (dias.includes(diaSemana(x))) return x;
  }
  return somaDias(d, 7 * passo);
}

function pref(chave: string, padrao: string) {
  try {
    return localStorage.getItem(chave) ?? padrao;
  } catch {
    return padrao;
  }
}
export const lerDiasDaily = () => pref('devtools:daily', '1,3').split(',').filter(Boolean).map(Number);
export const lerObsDaily = () => pref('devtools:daily-obs', '1') === '1';

// tarefa concluída só entra se não virou card
export function itensResumo(cards: Card[], tarefas: Tarefa[], dentro: (d: string) => boolean, comTarefas: boolean): ItemResumo[] {
  const registrados = new Set(cards.map((c) => c.numero));
  const doCard = cards
    .filter((c) => dentro(c.data))
    .sort((a, b) => a.numero - b.numero)
    .map((c) => ({ data: c.data, titulo: `#${c.numero} - ${c.descricao}${c.sistema ? ` [${c.sistema}]` : ''}`, obs: c.obs }));
  const daTarefa = !comTarefas
    ? []
    : tarefas
        .filter((t) => t.status === 'done' && t.concluido && dentro(t.concluido) && !(t.numeroCard && registrados.has(t.numeroCard)))
        .map((t) => ({
          data: t.concluido!,
          titulo: t.numeroCard ? `#${t.numeroCard} - ${t.titulo}` : `${t.tipo === 'verificacao' ? 'Verificação' : t.tipo === 'tarefa' ? 'Tarefa' : 'Ajuda'}: ${t.titulo}`,
          obs: '',
        }));
  return [...doCard, ...daTarefa].sort((a, b) => a.data.localeCompare(b.data));
}

export function textoResumo(itens: ItemResumo[], titulo: string, comObs: boolean) {
  if (!itens.length) return `${titulo}\n\nNenhum concluído.`;
  const linhas = [`${titulo} (${itens.length})`];
  let dia = '';
  for (const i of itens) {
    if (i.data !== dia) linhas.push('', diaBr((dia = i.data)));
    else linhas.push('');
    linhas.push(`- ${i.titulo}`);
    if (comObs) linhas.push(...i.obs.split('\n').filter((l) => l.trim()).map((l) => `  ${l.trim()}`));
  }
  return linhas.join('\n');
}

// desde a última daily até hoje
export function resumoDaily(cards: Card[], tarefas: Tarefa[]) {
  const [de, ate] = [outraDaily(hoje(), lerDiasDaily(), -1), hoje()];
  const itens = itensResumo(cards, tarefas, (d) => d >= de && d <= ate, true);
  return { de, ate, itens, texto: textoResumo(itens, `Concluídos de ${diaBr(de)} a ${diaBr(ate)}`, lerObsDaily()) };
}

const msTarefa = (t: Tarefa) => (t.tempo ?? 0) + (t.inicio ? Date.now() - Date.parse(t.inicio) : 0);
export const horasMin = (ms: number) => {
  const min = Math.round(ms / 60000);
  return min < 60 ? `${min}min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
};

// segunda-feira da semana de d
export const inicioSemana = (d: string) => somaDias(d, -((diaSemana(d) + 6) % 7));

// semana de seg a dom: concluídos, contagem por tipo e tempo em "Fazendo" por sistema
export function resumoSemana(cards: Card[], tarefas: Tarefa[], ini: string) {
  const fim = somaDias(ini, 6);
  const dentro = (d: string) => d >= ini && d <= fim;
  const itens = itensResumo(cards, tarefas, dentro, true);
  const sistemaDe = new Map(cards.map((c) => [c.numero, c.sistema]));
  const feitas = tarefas.filter((t) => t.status === 'done' && t.concluido && dentro(t.concluido));
  const porSistema = new Map<string, { nome: string; qtd: number; ms: number }>();
  const somar = (sistema: string, ms: number) => {
    const nomes = sistema.split(',').map((s) => s.trim()).filter(Boolean);
    for (const nome of nomes.length ? nomes : ['(sem sistema)']) {
      const x = porSistema.get(nome) ?? { nome, qtd: 0, ms: 0 };
      x.qtd++;
      x.ms += ms;
      porSistema.set(nome, x);
    }
  };
  const comTarefa = new Set(feitas.map((t) => t.numeroCard).filter(Boolean));
  feitas.forEach((t) => somar((t.numeroCard && sistemaDe.get(t.numeroCard)) || '', msTarefa(t)));
  cards.filter((c) => dentro(c.data) && !comTarefa.has(c.numero)).forEach((c) => somar(c.sistema, 0));
  const sistemas = [...porSistema.values()].sort((a, b) => b.ms - a.ms || b.qtd - a.qtd);
  const maior = Math.max(1, ...sistemas.map((s) => s.ms || s.qtd));
  const totalMs = feitas.reduce((s, t) => s + msTarefa(t), 0);
  const cont = {
    cards: cards.filter((c) => dentro(c.data)).length,
    ajudas: feitas.filter((t) => t.tipo === 'ajuda').length,
    outras: feitas.filter((t) => t.tipo === 'tarefa' || t.tipo === 'verificacao').length,
  };
  const titulo = `Semana de ${diaBr(ini)} a ${diaBr(fim)}`;
  const texto = [
    textoResumo(itens, titulo, false),
    '',
    `Cards: ${cont.cards} · Ajudas: ${cont.ajudas} · Tarefas: ${cont.outras} · Tempo registrado: ${horasMin(totalMs)}`,
    ...(sistemas.length ? ['', 'Por sistema:', ...sistemas.map((s) => `- ${s.nome}: ${s.qtd}${s.ms ? ` · ${horasMin(s.ms)}` : ''}`)] : []),
  ].join('\n');
  return {
    ini,
    fim,
    itens,
    cont,
    totalMs,
    sistemas: sistemas.map((s) => ({ ...s, pct: Math.round(((s.ms || s.qtd) / maior) * 100) })),
    texto,
  };
}
