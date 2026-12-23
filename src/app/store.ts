import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ATALHOS_EMBRAS } from './contexto';
import { Registro } from './registro';
import { Ui } from './ui';
import { COLUNAS, Card, Config, DIAS_LIXEIRA, Dados, MENUS, Nota, Receita, Removida, Sistema, Status, Tarefa, chaveNome, hoje, mudarStatus, novoId, partes, semKanban } from './models';
import { StatusCookie, lerCookies, salvarCookies } from './persist';
import { Issue } from './github';
import { guardarVersao, mudouConteudo } from './notas/versoes';
import { linguagem } from './notas/sql';
import { Destino, LABELS_PADRAO, LINGUAGEM_PADRAO, SIGLAS_AREA, destinoLabel, semPrefixo } from './labels';

const CHAVE = 'devtools:dados';

@Injectable({ providedIn: 'root' })
export class Store {
  private readonly registro = inject(Registro);
  private readonly ui = inject(Ui);
  readonly cards = signal<Card[]>([]);
  readonly sistemas = signal<Sistema[]>([]);
  readonly notas = signal<Nota[]>([]);
  readonly tarefas = signal<Tarefa[]>([]);
  readonly vars = signal<Record<string, string>>({});
  readonly config = signal<Config>({});
  readonly lixeira = signal<Removida[]>([]);
  readonly receitas = signal<Receita[]>([]);
  // card vindo das tarefas para abrir pré-preenchido na tela de cards
  readonly rascunhoCard = signal<Partial<Card> | null>(null);
  readonly statusCookie = signal<StatusCookie | null>(null);
  readonly restaurado = signal('');

  readonly snapshot = computed<Dados>(() => ({
    versao: 2,
    cards: this.cards(),
    sistemas: this.sistemas(),
    notas: this.notas(),
    tarefas: this.tarefas(),
    vars: this.vars(),
    config: this.config(),
    lixeira: this.lixeira(),
    receitas: this.receitas(),
  }));

  readonly areas = computed(() => unicos(this.cards().flatMap((c) => partes(c.area))).sort());
  readonly times = computed(() => unicos(this.cards().map((c) => c.time)).filter(Boolean).sort());
  readonly linguagens = computed(() => unicos(this.cards().flatMap((c) => partes(c.linguagem))).sort());
  readonly menusVisiveis = computed(() => MENUS.filter((m) => !(ATALHOS_EMBRAS && m.id === 'cards') && !this.config().menusOcultos?.includes(m.id)));
  readonly mapaLabels = computed(() => ({ ...LABELS_PADRAO, ...this.config().labels }));

  private timerCookie?: ReturnType<typeof setTimeout>;

  constructor() {
    const local = this.ler();
    if (local) this.carregar(local);
    else this.restaurarCookies();

    effect(() => {
      const d = this.snapshot();
      try {
        localStorage.setItem(CHAVE, JSON.stringify(d));
        dispatchEvent(new Event('devtools:salvo'));
      } catch {}
      clearTimeout(this.timerCookie);
      this.timerCookie = setTimeout(async () => this.statusCookie.set(await salvarCookies(d)), 1500);
    });
  }

  private ler(): Partial<Dados> | null {
    try {
      const s = localStorage.getItem(CHAVE);
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  }

  private async restaurarCookies() {
    const d = await lerCookies();
    if (!d) return;
    this.carregar(d);
    const parcial = d.totalCards && d.cards!.length < d.totalCards;
    this.restaurado.set(
      `Dados restaurados dos cookies` +
        (parcial ? ` (${d.cards!.length} de ${d.totalCards} cards; importe um backup para o restante)` : ''),
    );
  }

  private carregar(d: Partial<Dados>) {
    this.sistemas.set(d.sistemas ?? []);
    this.cards.set((d.cards ?? []).map((c) => ({ ...c, sistema: this.normalizarSistemas(c.sistema) })));
    this.notas.set(d.notas ?? []);
    this.tarefas.set(d.tarefas ?? []);
    this.vars.set(d.vars ?? {});
    this.config.set({ ...d.config, menusOcultos: d.config?.menusOcultos && semKanban(d.config.menusOcultos) });
    this.lixeira.set(validas(d.lixeira));
    this.receitas.set(d.receitas ?? []);
    this.sincronizarSistemas();
  }

  // mescla por id: o importado sobrescreve o existente. Retorna aviso se a senha mestra difere.
  importar(d: Partial<Dados>, substituir: boolean): string {
    if (substituir) {
      this.carregar(d);
      return '';
    }
    const mesclar = <T extends { id: string }>(atual: T[], novos: T[] = []) => {
      const m = new Map(atual.map((x) => [x.id, x]));
      novos.forEach((x) => m.set(x.id, x));
      return [...m.values()];
    };
    this.sistemas.update((a) => mesclarSistemasPorNome(a, d.sistemas ?? []));
    this.cards.update((a) => mesclar(a, d.cards).map((c) => ({ ...c, sistema: this.normalizarSistemas(c.sistema) })));
    this.notas.update((a) => mesclar(a, d.notas));
    this.tarefas.update((a) => mesclar(a, d.tarefas));
    this.receitas.update((a) => mesclar(a, d.receitas));
    const ativas = new Set(this.notas().map((n) => n.id));
    this.lixeira.update((a) => validas([...a, ...(d.lixeira ?? [])].filter((r, i, l) => !ativas.has(r.nota.id) && l.findIndex((x) => x.nota.id === r.nota.id) === i)));
    this.vars.update((v) => ({ ...d.vars, ...v }));
    this.sincronizarSistemas();
    this.config.update((c) => ({ ...c, labels: { ...d.config?.labels, ...c.labels }, linguagens: { ...d.config?.linguagens, ...c.linguagens }, menusOcultos: c.menusOcultos ?? (d.config?.menusOcultos && semKanban(d.config.menusOcultos)), favoritas: unicos([...(c.favoritas ?? []), ...(d.config?.favoritas ?? [])]), vistas: unicos([...(c.vistas ?? []), ...(d.config?.vistas ?? [])]), ferramentasOcultas: c.ferramentasOcultas ?? d.config?.ferramentasOcultas, usoFerramentas: mesclarUso(c.usoFerramentas, d.config?.usoFerramentas), usoDesde: [c.usoDesde, d.config?.usoDesde].filter(Boolean).sort()[0] }));
    const senhaArq = d.config?.senha;
    if (!senhaArq) return '';
    if (!this.config().senha) {
      this.config.update((c) => ({ ...c, senha: senhaArq }));
      return '';
    }
    return senhaArq.salt !== this.config().senha!.salt
      ? 'Atenção: o arquivo usa outra senha mestra; blocos secretos dele não poderão ser lidos.'
      : '';
  }

  alternarMenu(id: string) {
    const ocultos = this.config().menusOcultos ?? [];
    const novo = ocultos.includes(id) ? ocultos.filter((x) => x !== id) : [...ocultos, id];
    this.config.update((c) => ({ ...c, menusOcultos: novo }));
  }

  salvarCard(c: Card) {
    const existe = this.cards().some((x) => x.id === c.id);
    const unico = partes(c.sistema);
    if (unico.length === 1 && c.linguagem.trim()) {
      const k = chaveNome(this.normalizarSistema(unico[0]));
      if (k) this.config.update((cf) => ({ ...cf, linguagens: { ...cf.linguagens, [k]: c.linguagem.trim() } }));
    }
    this.cards.update((l) => upsert(l, { ...c, sistema: this.garantirSistemas(c.sistema) }));
    // card registrado conclui a tarefa com o mesmo número
    if (this.tarefas().some((t) => t.numeroCard === c.numero && t.status !== 'done')) {
      this.setTarefas(
        this.tarefas().map((t) => (t.numeroCard === c.numero && t.status !== 'done' ? { ...mudarStatus(t, 'done'), concluido: c.data || hoje() } : t)),
      );
    }
    if (existe) this.registro.avisar('movido', `Card #${c.numero} atualizado`, '/cards');
    else this.registro.avisar('criado', `Card #${c.numero} criado`, '/cards');
  }
  removerCard(id: string) {
    const c = this.cards().find((x) => x.id === id);
    this.cards.update((l) => l.filter((x) => x.id !== id));
    if (c) this.registro.avisar('excluido', `Card #${c.numero} excluído`, '/cards');
  }

  // "Campo: valor" (label, quadro ou corpo) vai direto; label solta usa o mapa aprendido ou os valores já usados
  camposDaIssue(i: Issue) {
    const campos = { sistema: [] as string[], area: [] as string[], time: [] as string[], linguagem: [] as string[] };
    const campoDe = (k: string): keyof typeof campos | undefined => {
      const c = chaveNome(k);
      if (c.startsWith('SISTEMA')) return 'sistema';
      if (c.startsWith('AREA')) return 'area';
      if (c === 'TIME' || c === 'EQUIPE') return 'time';
      if (c.startsWith('LINGUAGEM') || c === 'LANG') return 'linguagem';
      return undefined;
    };
    const conhecidos: [keyof typeof campos, string[]][] = [
      ['sistema', this.sistemas().flatMap((s) => [s.nome, ...s.aliases])],
      ['area', this.areas()],
      ['time', this.times()],
      ['linguagem', this.linguagens()],
    ];
    const pares = [...i.campos];
    for (const label of i.labels) {
      const mapa = destinoLabel(this.mapaLabels(), label, i.descLabels[label]);
      if (mapa) {
        if (mapa !== 'ignorar') pares.push([mapa, this.valorLabel(label, mapa)]);
        continue;
      }
      const m = label.match(/^([^:/]+)[:/](.+)$/);
      if (m && campoDe(m[1])) {
        pares.push([m[1], m[2].trim()]);
        continue;
      }
      const achado = conhecidos.find(([, lista]) => lista.some((x) => chaveNome(x) === chaveNome(label)));
      if (achado) pares.push([achado[0], label]);
    }
    for (const [k, v] of pares) {
      const c = campoDe(k);
      if (c) campos[c].push(c === 'sistema' ? this.normalizarSistema(v) : v);
    }
    return {
      sistema: partes(campos.sistema.join(',')).join(', '),
      area: partes(campos.area.join(',')).join(', '),
      time: campos.time[0] ?? '',
      linguagem: partes(campos.linguagem.join(',')).join(', ') || this.linguagemPadrao(campos.sistema),
    };
  }

  // todos os sistemas precisam estar no mapa, senão volta vazio
  private linguagemPadrao(sistemas: string[]) {
    const mapa = { ...LINGUAGEM_PADRAO, ...this.config().linguagens };
    const l = partes(sistemas.join(',')).map((n) => mapa[chaveNome(n)]);
    return l.length && l.every(Boolean) ? unicos(l).join(', ') : '';
  }

  // App-ISSW vira o sistema ISSW; Arrecadação vira ARR
  valorLabel(label: string, campo: Destino) {
    if (campo === 'area') return SIGLAS_AREA[chaveNome(label)] ?? label;
    if (campo !== 'sistema') return label;
    const n = this.normalizarSistema(label);
    return n !== label.trim() ? n : this.normalizarSistema(semPrefixo(label));
  }

  // nome canônico pelo nome ou alias; desconhecido volta como veio
  normalizarSistema(nome: string) {
    const k = chaveNome(nome);
    if (!k) return '';
    const s = this.sistemas().find((s) => chaveNome(s.nome) === k || s.aliases.some((a) => chaveNome(a) === k));
    return s?.nome ?? nome.trim();
  }

  normalizarSistemas(lista: string) {
    return unicos(partes(lista).map((n) => this.normalizarSistema(n))).join(', ');
  }

  garantirSistemas(lista: string) {
    return unicos(partes(lista).map((n) => this.garantirSistema(n))).join(', ');
  }

  garantirSistema(nome: string) {
    const n = this.normalizarSistema(nome);
    if (n && !this.sistemas().some((s) => s.nome === n)) {
      this.sistemas.update((l) => [...l, { id: novoId(), nome: n, aliases: [] }]);
    }
    return n;
  }

  // sistemas antigos com vírgula viraram listas nos cards
  private sincronizarSistemas() {
    this.sistemas.update((l) => l.filter((s) => !s.nome.includes(',')));
    new Set(this.cards().flatMap((c) => partes(c.sistema))).forEach((n) => this.garantirSistema(n));
  }

  renomearSistema(id: string, novo: string) {
    const s = this.sistemas().find((x) => x.id === id);
    novo = novo.trim();
    if (!s || !novo || novo === s.nome) return;
    const outro = this.sistemas().find((x) => x.id !== id && chaveNome(x.nome) === chaveNome(novo));
    if (outro) return this.mesclarSistemas(id, outro.id);
    this.sistemas.update((l) =>
      l.map((x) => (x.id === id ? { ...x, nome: novo, aliases: unicos([...x.aliases, s.nome]) } : x)),
    );
    this.cards.update((l) => trocarSistema(l, s.nome, novo));
  }

  // origem vira alias do destino e os cards passam para o destino
  mesclarSistemas(origemId: string, destinoId: string) {
    const o = this.sistemas().find((x) => x.id === origemId);
    const d = this.sistemas().find((x) => x.id === destinoId);
    if (!o || !d || o === d) return;
    this.sistemas.update((l) =>
      l
        .filter((x) => x.id !== o.id)
        .map((x) => (x.id === d.id ? { ...x, aliases: unicos([...x.aliases, o.nome, ...o.aliases]) } : x)),
    );
    this.cards.update((l) => trocarSistema(l, o.nome, d.nome));
  }

  removerAlias(id: string, alias: string) {
    this.sistemas.update((l) => l.map((x) => (x.id === id ? { ...x, aliases: x.aliases.filter((a) => a !== alias) } : x)));
  }

  removerSistema(id: string) {
    this.sistemas.update((l) => l.filter((x) => x.id !== id));
  }

  // estado anterior das notas alteradas nesta sessão, para o Ctrl+Z
  private readonly desfazerNotas: Nota[] = [];

  salvarNota(n: Nota, restaurando = false) {
    const ant = this.notas().find((x) => x.id === n.id);
    if (ant && mudouConteudo(ant, n)) {
      guardarVersao(ant);
      this.desfazerNotas.push(ant);
      if (this.desfazerNotas.length > 50) this.desfazerNotas.shift();
    }
    const nova = !ant;
    this.notas.update((l) => upsert(l, n));
    if (nova && !restaurando) {
      const b = n.blocos[0];
      this.registro.avisar('criado', b?.checklist ? `Checklist "${n.titulo}" criado` : b && linguagem(b) ? `${linguagem(b)!.toUpperCase()} "${n.titulo}" criado` : b?.linhas ? `Nota rápida "${n.titulo}" criada` : b?.tabela ? `Tabela "${n.titulo}" criada` : `Nota "${n.titulo}" criada`, '/notas');
    }
  }

  // volta a última alteração de nota (a nota precisa ainda existir)
  desfazerNota(): Nota | null {
    while (this.desfazerNotas.length) {
      const n = this.desfazerNotas.pop()!;
      if (!this.notas().some((x) => x.id === n.id)) continue;
      this.notas.update((l) => upsert(l, n));
      return n;
    }
    return null;
  }
  // vai para a lixeira; some de vez depois de DIAS_LIXEIRA dias
  removerNota(id: string) {
    const n = this.notas().find((x) => x.id === id);
    if (!n) return;
    this.notas.update((l) => l.filter((x) => x.id !== id));
    this.lixeira.update((l) => [{ nota: n, removido: new Date().toISOString() }, ...l.filter((r) => r.nota.id !== id)]);
    this.registro.registrar('excluido', `Nota "${n.titulo}" excluída`, '/notas');
  }
  restaurarNota(id: string) {
    const r = this.lixeira().find((x) => x.nota.id === id);
    if (!r) return;
    this.lixeira.update((l) => l.filter((x) => x !== r));
    this.salvarNota(r.nota, true);
    this.registro.registrar('movido', `Nota "${r.nota.titulo}" restaurada`, '/notas');
  }
  excluirDaLixeira(id?: string) {
    this.lixeira.update((l) => (id ? l.filter((x) => x.nota.id !== id) : []));
  }

  salvarReceita(r: Receita) {
    this.receitas.update((l) => upsert(l, r));
  }
  removerReceita(id: string) {
    this.receitas.update((l) => l.filter((x) => x.id !== id));
  }

  salvarTarefa(t: Tarefa) {
    this.setTarefas(upsert(this.tarefas(), t));
  }
  removerTarefa(id: string) {
    this.setTarefas(this.tarefas().filter((x) => x.id !== id));
  }
  setTarefas(depois: Tarefa[]) {
    const antes = this.tarefas();
    this.tarefas.set(depois);
    const ids = new Set(antes.map((t) => t.id));
    const novos = new Set(depois.map((t) => t.id));
    const criadas = depois.filter((t) => !ids.has(t.id));
    const excluidas = antes.filter((t) => !novos.has(t.id));
    const titulo = (t: Tarefa) => (t.titulo.trim() ? `"${t.titulo}"` : '(sem título)');
    criadas.forEach((t) => this.registro.registrar('criado', `Tarefa ${titulo(t)} criada`, '/tarefas'));
    excluidas.forEach((t) => this.registro.registrar('excluido', `Tarefa ${titulo(t)} excluída`, '/tarefas'));
    const mapa = new Map(antes.map((t) => [t.id, t]));
    for (const t of depois) {
      const a = mapa.get(t.id);
      if (a && a.status !== t.status) this.registro.registrar('movido', `Tarefa ${titulo(t)}: ${nomeStatus(a.status)} → ${nomeStatus(t.status)}`, '/tarefas');
    }
    if (criadas.length) this.ui.avisar(criadas.length === 1 ? 'Tarefa criada' : `${criadas.length} tarefas criadas`, 'ok');
    if (excluidas.length) this.ui.avisar(excluidas.length === 1 ? 'Tarefa excluída' : `${excluidas.length} tarefas excluídas`);
  }
}

function upsert<T extends { id: string }>(lista: T[], item: T): T[] {
  const i = lista.findIndex((x) => x.id === item.id);
  return i < 0 ? [...lista, item] : lista.map((x, j) => (j === i ? item : x));
}

const nomeStatus = (s: Status) => COLUNAS.find((c) => c.status === s)?.titulo ?? s;

const unicos = (l: string[]) => [...new Set(l)];

// mesmo uso nas duas máquinas: fica o maior
function mesclarUso(a: Config['usoFerramentas'] = {}, b: Config['usoFerramentas'] = {}) {
  const r = { ...b };
  for (const [k, v] of Object.entries(a)) {
    const o = r[k];
    r[k] = o ? { dias: Math.max(v.dias, o.dias), ultimo: v.ultimo > o.ultimo ? v.ultimo : o.ultimo } : v;
  }
  return r;
}

const validas = (l: Removida[] = []) => {
  const limite = Date.now() - DIAS_LIXEIRA * 86400000;
  return l.filter((r) => Date.parse(r.removido) > limite);
};

function trocarSistema(cards: Card[], de: string, para: string) {
  return cards.map((c) =>
    partes(c.sistema).includes(de)
      ? { ...c, sistema: unicos(partes(c.sistema).map((x) => (x === de ? para : x))).join(', ') }
      : c,
  );
}

function mesclarSistemasPorNome(atual: Sistema[], novos: Sistema[]) {
  const l = [...atual];
  novos.forEach((n) => {
    const i = l.findIndex((x) => chaveNome(x.nome) === chaveNome(n.nome));
    if (i < 0) l.push(n);
    else l[i] = { ...l[i], aliases: unicos([...l[i].aliases, ...n.aliases]) };
  });
  return l;
}
