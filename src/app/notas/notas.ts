import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Store } from '../store';
import { Ui } from '../ui';
import { Cofre } from '../cofre';
import { Bloco, CORES, DIAS_LIXEIRA, Nota, Removida, novoId } from '../models';
import { formatarSql } from '../ferramentas/lib/sqlfmt';
import { realcarSql } from './sql';
import { Preencher, copiarOuPreencher, partesVars } from './preencher';
import { gradeVazia, letraColuna, lerTsv, paraTsv } from './tabela';
import { markdown } from '../markdown';
import { lerPref, prefSignal, salvarPref } from '../pref';
import { LISTAS, Texto, Vistas } from '../vistas';
import { Versao, imprimir, lerVersoes, notaHtml, notaMarkdown, resumoMudanca } from './versoes';

const CHAVE_ORDEM = 'devtools:notas-ordem';
function lerOrdem(): string[] {
  try {
    const o = JSON.parse(lerPref(CHAVE_ORDEM, '[]'));
    return Array.isArray(o) ? o : [];
  } catch {
    return [];
  }
}

@Component({
  selector: 'app-notas',
  imports: [FormsModule, NgTemplateOutlet, Preencher, Vistas],
  templateUrl: './notas.html',
  styleUrl: './notas.css',
  host: { '(document:keydown)': 'teclaDesfazer($event)', '(document:click)': 'menuNota.set(null)' },
})
export class Notas {
  private readonly store = inject(Store);
  protected readonly ui = inject(Ui);
  protected readonly cofre = inject(Cofre);
  protected readonly CORES = CORES;
  protected readonly EXEMPLO = '{{variavel}}';

  protected readonly busca = signal('');
  protected readonly visiveis = signal(new Set<string>());
  protected readonly form = signal<Nota | null>(null);
  protected readonly preencher = signal<string | null>(null);
  protected readonly semTitulo = signal(false);
  protected readonly tagsTxt = signal('');
  protected readonly tag = signal<string | null>(null);
  protected readonly verLixeira = signal(false);
  protected readonly lixeira = this.store.lixeira;
  protected readonly DIAS_LIXEIRA = DIAS_LIXEIRA;
  protected readonly realcar = realcarSql;
  protected readonly todasTags = computed(() => [...new Set(this.store.notas().flatMap((n) => n.tags ?? []))].sort((a, b) => a.localeCompare(b)));
  // células das tabelas em edição, por id do bloco
  protected readonly grades = new Map<string, string[][]>();
  protected readonly letra = letraColuna;
  // edição rápida no lugar: célula (i, j) ou bloco de texto (sem i)
  protected readonly rapida = signal<{ bloco: string; i?: number; j?: number } | null>(null);
  // nota aberta pelo início
  protected readonly destaque = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('nota'));

  private readonly ordem = signal<string[]>(lerOrdem());
  private readonly todas = computed(() => {
    const o = this.ordem();
    const pos = (id: string) => o.indexOf(id);
    return [...this.store.notas()].sort((a, b) => {
      const pa = pos(a.id), pb = pos(b.id);
      if (pa < 0 && pb < 0) return b.atualizado.localeCompare(a.atualizado);
      return pa < 0 ? -1 : pb < 0 ? 1 : pa - pb;
    });
  });
  protected readonly arrastando = signal<string | null>(null);
  protected readonly sobre = signal<string | null>(null);

  protected soltar(alvo: string) {
    const de = this.arrastando();
    this.arrastando.set(null);
    this.sobre.set(null);
    if (!de || de === alvo) return;
    const ids = this.todas().map((n) => n.id).filter((id) => id !== de);
    ids.splice(ids.indexOf(alvo), 0, de);
    this.ordem.set(ids);
    salvarPref(CHAVE_ORDEM, JSON.stringify(ids));
  }

  private readonly filtradas = computed(() => {
    const t = this.busca().toLowerCase().trim();
    const tag = this.tag();
    return this.todas()
      .filter((n) => !tag || n.tags?.includes(tag))
      .filter(
        (n) =>
          !t ||
          n.titulo.toLowerCase().includes(t) ||
          n.tags?.some((x) => x.toLowerCase().includes(t)) ||
          n.blocos.some((b) => b.label.toLowerCase().includes(t) || (!b.secreto && b.conteudo.toLowerCase().includes(t))),
      );
  });
  protected readonly fixadas = computed(() => this.filtradas().filter((n) => n.fixada));
  protected readonly outras = computed(() => this.filtradas().filter((n) => !n.fixada));
  protected readonly ordenadas = computed(() => [...this.fixadas(), ...this.outras()]);

  protected readonly agrupar = prefSignal('devtools:notas-agrupar-v2', 'sim' as 'sim' | 'nao', ['sim', 'nao']);
  protected readonly aberto = signal<string | null>(null);
  protected readonly grupos = computed(() => {
    const m = new Map<string, Nota[]>();
    for (const n of this.ordenadas()) for (const t of n.tags?.length ? n.tags : [SEM_TAG]) m.set(t, [...(m.get(t) ?? []), n]);
    return [...m]
      .map(([tag, notas]) => ({ tag, notas: notas.sort((a, b) => a.titulo.localeCompare(b.titulo)) }))
      .sort((a, b) => (a.tag === SEM_TAG ? 1 : b.tag === SEM_TAG ? -1 : a.tag.localeCompare(b.tag)));
  });

  alternarGrupo(tag: string) {
    this.aberto.update((a) => (a === tag ? null : tag));
  }

  irPara(n: Nota) {
    this.selId.set(n.id);
    this.destaque.set(n.id);
    document.getElementById('nota-' + n.id)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setTimeout(() => this.destaque.set(null), 2000);
  }

  protected readonly VISTAS = [{ v: 'mural', i: '▦', t: 'Mural' }, { v: 'cards', i: '▣', t: 'Cards (clique abre a nota)' }, ...LISTAS] as const;
  protected readonly vista = prefSignal('devtools:notas-vista', 'mural' as Vista, ['mural', 'cards', 'baixo', 'lado']);
  // nota aberta no modal da vista cards
  protected readonly abertaId = signal<string | null>(null);
  protected readonly aberta = computed(() => this.store.notas().find((n) => n.id === this.abertaId()) ?? null);
  protected readonly texto = prefSignal<Texto>('devtools:notas-texto', 'texto', ['texto', 'md']);
  protected readonly selId = signal<string | null>(null);
  protected readonly selecionada = computed(() => {
    const l = this.ordenadas();
    return l.find((n) => n.id === this.selId()) ?? l[0] ?? null;
  });
  protected readonly markdown = markdown;
  protected readonly selecionando = signal(false);
  protected readonly marcadas = signal(new Set<string>());
  // menu "⋯" aberto (id da nota) e diálogo de versões
  protected readonly menuNota = signal<string | null>(null);
  protected readonly versoesDe = signal<Nota | null>(null);
  protected readonly versoes = signal<Versao[]>([]);
  protected readonly versaoSel = signal<Versao | null>(null);
  protected readonly resumoMudanca = resumoMudanca;

  constructor() {
    afterNextRender(() => {
      const id = this.destaque();
      if (!id) return;
      this.selId.set(id);
      document.getElementById('nota-' + id)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      setTimeout(() => this.destaque.set(null), 2000);
    });
    this.ui.atalhos.pipe(takeUntilDestroyed()).subscribe((a) => {
      if (a === 'esc') {
        if (!this.form() && !this.preencher()) this.abertaId.set(null);
        this.form.set(null);
        this.preencher.set(null);
        this.verLixeira.set(false);
        this.versoesDe.set(null);
        if (!this.form() && !this.preencher()) this.selecionando.set(false);
      } else if (a === 'novo' && !this.form() && !this.preencher()) this.nova();
    });
  }

  nova() {
    this.grades.clear();
    this.semTitulo.set(false);
    this.tagsTxt.set(this.tag() ?? '');
    this.form.set({ id: novoId(), titulo: '', blocos: [bloco()], fixada: false, cor: '', atualizado: '' });
  }

  editar(n: Nota) {
    if (this.cofre.bloqueado() && n.blocos.some((b) => b.secreto)) return this.pedirCofre();
    const f = this.cofre.abrirNota(n);
    this.grades.clear();
    f.blocos.filter((b) => b.tabela).forEach((b) => this.grades.set(b.id, lerTsv(b.conteudo)));
    this.semTitulo.set(false);
    this.tagsTxt.set((f.tags ?? []).join(', '));
    this.form.set(f);
  }

  // abre o editor com a cópia; só grava ao salvar
  duplicar(n: Nota) {
    this.editar(n);
    this.form.update((f) => f && { ...f, id: novoId(), titulo: `${f.titulo} (cópia)`, fixada: false, blocos: f.blocos.map((b) => this.copiaBloco(b)) });
  }

  duplicarBloco(f: Nota, i: number) {
    f.blocos.splice(i + 1, 0, this.copiaBloco(f.blocos[i]));
  }

  private copiaBloco(b: Bloco) {
    const c = { ...b, id: novoId() };
    if (b.tabela) this.grades.set(c.id, structuredClone(this.grades.get(b.id) ?? gradeVazia()));
    return c;
  }

  formatar(b: Bloco) {
    b.conteudo = formatarSql(b.conteudo, { caixa: 'manter', indent: 2 });
  }

  restaurar(r: Removida) {
    this.store.restaurarNota(r.nota.id);
    this.ui.avisar('Nota restaurada');
  }

  excluirDeVez(r?: Removida) {
    if (confirm(r ? `Excluir "${r.nota.titulo}" de vez?` : 'Esvaziar a lixeira?')) this.store.excluirDaLixeira(r?.nota.id);
  }

  diasRestantes(r: Removida) {
    return Math.max(0, Math.ceil(DIAS_LIXEIRA - (Date.now() - Date.parse(r.removido)) / 86400000));
  }

  async salvar() {
    const f = this.form();
    if (!f) return;
    if (this.cofre.bloqueado() && f.blocos.some((b) => b.secreto)) return this.pedirCofre();
    const blocos = f.blocos
      .map((b) => (b.tabela ? { ...b, conteudo: paraTsv(this.grades.get(b.id) ?? []) } : b))
      .filter((b) => b.label.trim() || b.conteudo.trim());
    if (!f.titulo.trim()) {
      if (!blocos.length) return this.form.set(null);
      this.semTitulo.set(true);
      document.querySelector<HTMLInputElement>('.dialogo .titulo')?.focus();
      return this.ui.avisar('Informe o título da nota');
    }
    this.form.set(null);
    this.selId.set(f.id);
    const tags = [...new Set(this.tagsTxt().split(',').map((t) => t.trim()).filter(Boolean))];
    this.store.salvarNota(await this.cofre.selar({ ...f, blocos, tags, atualizado: new Date().toISOString() }));
  }

  remover(n: Nota) {
    this.form.set(null);
    if (this.abertaId() === n.id) this.abertaId.set(null);
    if (!this.store.notas().some((x) => x.id === n.id)) return;
    this.store.removerNota(n.id);
    this.ui.avisar(`Nota movida para a lixeira (${DIAS_LIXEIRA} dias)`);
  }

  fixar(n: Nota) {
    this.store.salvarNota({ ...n, fixada: !n.fixada });
  }

  alternarVisivel(b: Bloco) {
    if (this.cofre.ler(b) === null) return this.pedirCofre();
    this.visiveis.update((s) => {
      const novo = new Set(s);
      novo.has(b.id) ? novo.delete(b.id) : novo.add(b.id);
      return novo;
    });
  }

  // primeira linha não secreta, para a lista
  resumo(n: Nota) {
    const b = n.blocos.find((b) => !b.secreto && !b.tabela && b.conteudo.trim());
    return b?.conteudo.trim().split('\n')[0] ?? '';
  }

  // texto dos blocos para o card; secretos ficam ocultos
  previa(n: Nota) {
    return n.blocos.map((b) => ({ id: b.id, label: b.label, texto: b.secreto ? '•'.repeat(12) : b.tabela ? b.conteudo.replaceAll('\t', '  ') : b.conteudo }));
  }

  // no markdown, clicar num link abre sem copiar
  clicarBloco(e: MouseEvent, b: Bloco) {
    if (!(e.target as HTMLElement).closest('a')) this.copiarBloco(b);
  }

  copiarBloco(b: Bloco) {
    const txt = this.cofre.ler(b);
    if (txt === null) return this.pedirCofre();
    this.copiarComVars(txt);
  }

  copiarTudo(n: Nota) {
    const partes = n.blocos.map((b) => this.cofre.ler(b));
    if (partes.includes(null)) return this.pedirCofre();
    this.copiarComVars(n.blocos.map((b, i) => (b.label ? `${b.label}\n${partes[i]}` : partes[i])).join('\n\n'));
  }

  // texto com {{variavel}} abre o formulário para preencher antes de copiar
  private copiarComVars(texto: string) {
    if (copiarOuPreencher(this.ui, texto)) this.preencher.set(texto);
  }

  protected readonly partes = partesVars;

  // null quando a tabela está oculta ou bloqueada (mostra os pontos)
  celulas(b: Bloco) {
    if (!b.tabela || (b.secreto && !this.visiveis().has(b.id))) return null;
    const t = this.cofre.ler(b);
    return t === null ? null : lerTsv(t);
  }

  linhasBloco(b: Bloco) {
    return Math.min(20, b.conteudo.split('\n').length + 1);
  }

  editandoCel(b: Bloco, i: number, j: number) {
    const r = this.rapida();
    return r?.bloco === b.id && r.i === i && r.j === j;
  }

  editandoBloco(b: Bloco) {
    const r = this.rapida();
    return r?.bloco === b.id && r.i === undefined;
  }

  // secreto cai no editor completo (precisa do cofre)
  editarRapido(n: Nota, b: Bloco, i?: number, j?: number) {
    if (b.secreto) return this.editar(n);
    this.rapida.set({ bloco: b.id, i, j });
    setTimeout(() => {
      const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>('.rapida');
      el?.focus();
      el?.select();
    });
  }

  cancelarRapida(e: Event) {
    e.stopPropagation();
    this.rapida.set(null);
  }

  // dir: 1/-1 confirma e vai para a célula seguinte/anterior (Tab)
  confirmarRapida(n: Nota, b: Bloco, valor: string, dir = 0) {
    const r = this.rapida();
    if (!r) return;
    this.rapida.set(null);
    const g = lerTsv(b.conteudo);
    const { i, j } = r;
    let conteudo = valor;
    if (i !== undefined && j !== undefined) {
      conteudo = (g[i]?.[j] ?? '') === valor ? b.conteudo : paraTsv(g.map((l, x) => (x === i ? l.map((c, y) => (y === j ? valor : c)) : l)));
    }
    if (conteudo !== b.conteudo) {
      this.store.salvarNota({ ...n, blocos: n.blocos.map((x) => (x.id === b.id ? { ...x, conteudo } : x)), atualizado: new Date().toISOString() });
    }
    if (!dir || i === undefined || j === undefined) return;
    const k = i * g[0].length + j + dir;
    if (k >= 0 && k < g.length * g[0].length) this.editarRapido(n, b, Math.floor(k / g[0].length), k % g[0].length);
  }

  copiarCelula(txt: string) {
    if (txt) this.copiarComVars(txt);
  }

  exibir(b: Bloco) {
    if (!b.secreto) return b.conteudo;
    if (!this.visiveis().has(b.id)) return '•'.repeat(12);
    return this.cofre.ler(b) ?? '🔒 bloqueado';
  }

  private pedirCofre() {
    this.ui.avisar('Desbloqueie o cofre');
    this.ui.painel.set('cofre');
  }

  addBloco(f: Nota) {
    f.blocos.push(bloco());
  }

  addTabela(f: Nota) {
    const b = { ...bloco(), tabela: true };
    this.grades.set(b.id, gradeVazia());
    f.blocos.push(b);
  }

  addLinha(g: string[][], i = g.length) {
    g.splice(i, 0, Array(g[0]?.length || 1).fill(''));
  }

  addColuna(g: string[][]) {
    g.forEach((l) => l.push(''));
  }

  removerLinha(g: string[][], i: number) {
    if (g.length > 1) g.splice(i, 1);
  }

  removerColuna(g: string[][], j: number) {
    if (g[0].length > 1) g.forEach((l) => l.splice(j, 1));
  }

  // Enter desce para a célula de baixo, criando linha no fim
  descer(e: Event, id: string, g: string[][], i: number, j: number) {
    e.preventDefault();
    if (i === g.length - 1) this.addLinha(g);
    setTimeout(() => document.querySelector<HTMLInputElement>(`[data-cel="${id}-${i + 1}-${j}"]`)?.focus());
  }

  // colar várias células (do Excel) espalha a partir da célula atual
  colar(e: ClipboardEvent, g: string[][], i: number, j: number) {
    const txt = e.clipboardData?.getData('text/plain').replace(/\r?\n$/, '') ?? '';
    if (!/[\t\n]/.test(txt)) return;
    e.preventDefault();
    lerTsv(txt).forEach((linha, di) => {
      while (g.length <= i + di) this.addLinha(g);
      linha.forEach((v, dj) => {
        while (g[0].length <= j + dj) this.addColuna(g);
        g[i + di][j + dj] = v;
      });
    });
  }

  alternarSelecao() {
    this.selecionando.update((v) => !v);
    this.marcadas.set(new Set());
  }

  marcar(n: Nota) {
    this.marcadas.update((s) => {
      const novo = new Set(s);
      novo.has(n.id) ? novo.delete(n.id) : novo.add(n.id);
      return novo;
    });
  }

  // marca as visíveis com o filtro atual
  marcarTodas() {
    this.marcadas.set(new Set(this.ordenadas().map((n) => n.id)));
  }

  desmarcarTodas() {
    this.marcadas.set(new Set());
  }

  excluirMarcadas() {
    const ids = [...this.marcadas()];
    if (!ids.length || !confirm(`Mover ${ids.length} nota(s) para a lixeira?`)) return;
    ids.forEach((id) => this.store.removerNota(id));
    this.marcadas.set(new Set());
    this.ui.avisar(`${ids.length} nota(s) movida(s) para a lixeira`);
  }

  // JSON com conteúdo legível (secretos decifrados), sem ids, para compartilhar
  exportar() {
    const notas = this.store.notas().filter((n) => this.marcadas().has(n.id));
    const blocos = notas.flatMap((n) => n.blocos);
    if (blocos.some((b) => this.cofre.ler(b) === null)) return this.pedirCofre();
    if (blocos.some((b) => b.secreto) && !confirm('Há blocos secretos; eles vão abertos no arquivo. Exportar mesmo assim?')) return;
    const dados: Exportacao = {
      tipo: TIPO_EXPORT,
      notas: notas.map((n) => ({
        titulo: n.titulo,
        cor: n.cor,
        tags: n.tags ?? [],
        blocos: n.blocos.map(({ id, ...b }) => ({ ...b, conteudo: this.cofre.ler({ id, conteudo: b.conteudo })! })),
      })),
    };
    this.ui.baixar(`notas-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(dados, null, 2));
    this.ui.avisar(`${notas.length} nota(s) exportada(s)`);
  }

  async importar(input: HTMLInputElement) {
    const arq = input.files?.[0];
    input.value = '';
    if (!arq) return;
    let lista: unknown;
    try {
      const d = JSON.parse(await arq.text());
      lista = Array.isArray(d) ? d : d?.notas;
    } catch {
      return this.ui.avisar('Arquivo não é um JSON válido');
    }
    const notas = Array.isArray(lista) ? lista.filter((n) => n && typeof n.titulo === 'string' && Array.isArray(n.blocos)) : [];
    if (!notas.length) return this.ui.avisar('Nenhuma nota encontrada no arquivo');
    if (notas.some((n) => n.blocos.some((b: Bloco) => b?.secreto)) && this.cofre.bloqueado()) return this.pedirCofre();
    const agora = new Date().toISOString();
    for (const n of notas) {
      const blocos: Bloco[] = n.blocos
        .filter((b: Bloco) => b && typeof b.conteudo === 'string')
        .map((b: Bloco) => ({ id: novoId(), label: String(b.label ?? ''), conteudo: b.conteudo, secreto: !!b.secreto, tabela: !!b.tabela, sql: !!b.sql }));
      const tags = Array.isArray(n.tags) ? n.tags.map(String) : [];
      const cor = CORES.includes(n.cor) ? n.cor : '';
      this.store.salvarNota(await this.cofre.selar({ id: novoId(), titulo: n.titulo, blocos, tags, cor, fixada: false, atualizado: agora }));
    }
    this.ui.avisar(`${notas.length} nota(s) importada(s)`);
  }

  // Ctrl+Z fora de campo desfaz a última alteração de nota
  teclaDesfazer(e: KeyboardEvent) {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
    if (this.form() || (e.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    const n = this.store.desfazerNota();
    this.ui.avisar(n ? `Desfeito em "${n.titulo}"` : 'Nada para desfazer');
  }

  async abrirVersoes(n: Nota) {
    this.versoesDe.set(n);
    this.versaoSel.set(null);
    this.versoes.set(await lerVersoes(n.id));
  }

  // nota atual vira versão também (dá para voltar)
  restaurarVersao(v: Versao) {
    this.store.salvarNota({ ...v.nota, fixada: this.versoesDe()?.fixada ?? v.nota.fixada, atualizado: new Date().toISOString() });
    this.versoesDe.set(null);
    this.ui.avisar('Versão restaurada (Ctrl+Z desfaz)');
  }

  dataHora(iso: string) {
    return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }

  // texto aberto do bloco para exportar; secreto só com confirmação
  private leitor(n: Nota) {
    const secretos = n.blocos.some((b) => b.secreto);
    if (secretos && n.blocos.some((b) => b.secreto && this.cofre.ler(b) === null)) {
      this.pedirCofre();
      return null;
    }
    const incluir = secretos && confirm('Incluir os blocos secretos (vão abertos)?\nCancelar = exporta sem eles');
    return (b: Bloco) => (b.secreto && !incluir ? null : this.cofre.ler(b));
  }

  exportarMd(n: Nota, baixar: boolean) {
    const ler = this.leitor(n);
    if (!ler) return;
    const md = notaMarkdown(n, ler);
    if (baixar) this.ui.baixar(`${nomeArquivo(n.titulo)}.md`, md, 'text/markdown');
    else this.ui.copiar(md, 'Markdown copiado');
  }

  exportarPdf(n: Nota) {
    const ler = this.leitor(n);
    if (ler) imprimir(notaHtml(n, ler, markdown));
  }

  moverBloco(f: Nota, i: number, d: number) {
    const j = i + d;
    if (j < 0 || j >= f.blocos.length) return;
    [f.blocos[i], f.blocos[j]] = [f.blocos[j], f.blocos[i]];
  }
}

const nomeArquivo = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'nota';

const bloco = (): Bloco => ({ id: novoId(), label: '', conteudo: '' });

type Vista = 'mural' | 'cards' | 'baixo' | 'lado';

const SEM_TAG = 'Sem tag';
const TIPO_EXPORT = 'devtools-notas';
interface Exportacao {
  tipo: typeof TIPO_EXPORT;
  notas: (Pick<Nota, 'titulo' | 'cor' | 'tags'> & { blocos: Omit<Bloco, 'id'>[] })[];
}

