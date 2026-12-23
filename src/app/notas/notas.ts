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
import { linguagem, realcarJson, realcarSql } from './sql';
import { Preencher, copiarOuPreencher, partesVars } from './preencher';
import { Item, comMarcas, lerChecklist, paraChecklist } from './checklist';
import { gradeVazia, letraColuna, lerTsv, paraTsv } from './tabela';
import { markdown } from '../markdown';
import { lerPref, prefSignal, salvarPref } from '../pref';
import { LISTAS, Texto, Vistas } from '../vistas';
import { Versao, imprimir, lerVersoes, notaHtml, notaMarkdown, resumoMudanca } from './versoes';

const CHAVE_ORDEM = 'devtools:notas-ordem';
const CHAVE_GRUPOS = 'devtools:notas-grupos';
function lerOrdem(chave = CHAVE_ORDEM): string[] {
  try {
    const o = JSON.parse(lerPref(chave, '[]'));
    return Array.isArray(o) ? o : [];
  } catch {
    return [];
  }
}

const CHAVE_CORES_TAG = 'devtools:cores-tags';

function lerCoresTag(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_CORES_TAG) ?? '{}');
  } catch {
    return {};
  }
}

const TITULO_RAPIDA = 'Notas rápidas';

@Component({
  selector: 'app-notas',
  imports: [FormsModule, NgTemplateOutlet, Preencher, Vistas],
  templateUrl: './notas.html',
  styleUrl: './notas.css',
  host: { '(document:keydown)': 'teclaDesfazer($event)', '(document:click)': 'menuNota.set(null); menuBarra.set(false); menuNovo.set(false); menuCorTag.set(null)' },
})
export class Notas {
  private readonly store = inject(Store);
  protected readonly ui = inject(Ui);
  protected readonly cofre = inject(Cofre);
  protected readonly CORES = CORES;
  protected readonly EXEMPLO = '{{variavel}}';

  protected readonly busca = signal('');
  protected readonly visiveis = signal(new Set<string>());
  private readonly expandidos = signal(new Map<string, boolean>());
  protected readonly form = signal<Nota | null>(null);
  protected readonly preencher = signal<string | null>(null);
  protected readonly semTitulo = signal(false);
  protected readonly tagsTxt = signal('');
  protected readonly tag = signal<string | null>(null);
  protected readonly verLixeira = signal(false);
  protected readonly lixeira = this.store.lixeira;
  protected readonly DIAS_LIXEIRA = DIAS_LIXEIRA;
  protected readonly linguagem = linguagem;
  protected readonly realcar = (texto: string, l: 'sql' | 'json') => (l === 'json' ? realcarJson : realcarSql)(texto);
  protected readonly todasTags = computed(() => [...new Set(this.store.notas().flatMap((n) => n.tags ?? []))].sort((a, b) => a.localeCompare(b)));
  // células das tabelas em edição, por id do bloco
  protected readonly grades = new Map<string, string[][]>();
  // itens das checklists em edição, por id do bloco
  protected readonly listas = new Map<string, Item[]>();
  protected readonly letra = letraColuna;
  // edição rápida no lugar: célula (i, j) ou bloco de texto (sem i)
  protected readonly rapida = signal<{ bloco: string; i?: number; j?: number } | null>(null);
  // nota aberta pelo início
  protected readonly destaque = signal(inject(ActivatedRoute).snapshot.queryParamMap.get('nota'));

  private readonly ordem = signal<string[]>(lerOrdem());
  protected readonly modo = prefSignal('devtools:notas-ordem-modo', 'manual' as Modo, ['manual', 'recentes', 'titulo']);
  protected readonly MODOS = [{ v: 'manual', t: 'Ordem manual' }, { v: 'recentes', t: 'Mais recentes' }, { v: 'titulo', t: 'Título (A-Z)' }];
  protected readonly menuBarra = signal(false);
  protected readonly menuNovo = signal(false);
  protected readonly todasTotal = computed(() => this.store.notas().length);
  private readonly todas = computed(() => {
    const m = this.modo();
    if (m === 'recentes') return [...this.store.notas()].sort((a, b) => b.atualizado.localeCompare(a.atualizado));
    if (m === 'titulo') return [...this.store.notas()].sort((a, b) => a.titulo.localeCompare(b.titulo));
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
    this.modo.set('manual');
    salvarPref(CHAVE_ORDEM, JSON.stringify(ids));
  }

  private readonly termo = computed(() => this.busca().toLowerCase().trim());

  protected dest(txt: string) {
    const t = this.termo();
    const low = txt.toLowerCase();
    const out: { t: string; v: boolean }[] = [];
    let i = 0;
    for (let k = t ? low.indexOf(t) : -1; k >= 0; k = low.indexOf(t, i)) {
      if (k > i) out.push({ t: txt.slice(i, k), v: false });
      out.push({ t: txt.slice(k, k + t.length), v: true });
      i = k + t.length;
    }
    if (i < txt.length) out.push({ t: txt.slice(i), v: false });
    return out;
  }

  protected blocoAchou(b: Bloco) {
    const t = this.termo();
    return !!t && !b.secreto && (b.label.toLowerCase().includes(t) || b.conteudo.toLowerCase().includes(t));
  }

  // trecho do primeiro bloco que casa com a busca
  protected trecho(n: Nota) {
    const t = this.termo();
    const b = t ? n.blocos.find((x) => this.blocoAchou(x)) : null;
    if (!b) return null;
    const flat = b.conteudo.replace(/\s+/g, ' ');
    const k = flat.toLowerCase().indexOf(t);
    const texto = k < 0 ? flat.slice(0, 80) : (k > 30 ? '…' : '') + flat.slice(Math.max(0, k - 30), k + t.length + 50);
    return { label: b.label, texto };
  }

  protected saltar() {
    if (!this.termo()) return;
    setTimeout(() => document.querySelector('.modal-nota .achou, .lp-previa .achou')?.scrollIntoView({ block: 'center' }), 60);
  }

  protected abrir(n: Nota) {
    this.abertaId.set(n.id);
    this.saltar();
  }

  protected escolher(n: Nota) {
    this.selId.set(n.id);
    this.saltar();
  }

  protected limparFiltros() {
    this.busca.set('');
    this.tag.set(null);
  }

  protected quando(iso: string) {
    const a = new Date(iso);
    if (isNaN(+a)) return '';
    const h = new Date();
    const d = Math.round((Date.UTC(h.getFullYear(), h.getMonth(), h.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000);
    if (d <= 0) return 'hoje';
    if (d === 1) return 'ontem';
    if (d < 30) return `há ${d}d`;
    if (d < 365) return `há ${Math.floor(d / 30)} mes.`;
    return `há ${Math.floor(d / 365)} ano(s)`;
  }

  protected readonly verUnificar = signal(false);
  protected readonly escolhaUnir = signal<Record<string, string>>({});
  protected readonly gruposDup = computed(() => {
    const cont = new Map<string, number>();
    for (const n of this.store.notas()) for (const t of new Set(n.tags ?? [])) cont.set(t, (cont.get(t) ?? 0) + 1);
    const g = new Map<string, string[]>();
    for (const t of cont.keys()) {
      const k = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
      g.set(k, [...(g.get(k) ?? []), t]);
    }
    return [...g.entries()]
      .filter(([, v]) => v.length > 1)
      .map(([k, v]) => ({ k, tags: v.sort((a, b) => cont.get(b)! - cont.get(a)! || a.localeCompare(b)), cont }));
  });

  protected destinoUnir(g: { k: string; tags: string[] }) {
    return this.escolhaUnir()[g.k] ?? g.tags[0];
  }

  protected escolherUnir(k: string, t: string) {
    this.escolhaUnir.update((m) => ({ ...m, [k]: t }));
  }

  protected unirTags(g: { k: string; tags: string[] }) {
    const alvo = this.destinoUnir(g);
    const set = new Set(g.tags);
    let qtd = 0;
    for (const n of this.store.notas()) {
      if (!n.tags?.some((t) => set.has(t))) continue;
      const tags = [...new Set(n.tags.map((t) => (set.has(t) ? alvo : t)))];
      if (tags.length === n.tags.length && tags.every((t, i) => t === n.tags![i])) continue;
      this.store.salvarNota({ ...n, tags });
      qtd++;
    }
    const m = { ...this.coresTag() };
    const cor = g.tags.map((t) => m[t]).find(Boolean);
    for (const t of g.tags) delete m[t];
    if (cor) m[alvo] = cor;
    this.coresTag.set(m);
    localStorage.setItem(CHAVE_CORES_TAG, JSON.stringify(m));
    if (this.tag() && set.has(this.tag()!)) this.tag.set(alvo);
    this.ui.avisar(`${qtd} nota(s) unificada(s) em "${alvo}"`);
  }

  protected readonly PALETA_TAG = ['#e5484d', '#f76b15', '#e5a50a', '#30a46c', '#12a594', '#3e63dd', '#8e4ec6', '#d6409f', '#8b8d98'];
  protected readonly coresTag = signal<Record<string, string>>(lerCoresTag());
  protected readonly menuCorTag = signal<{ t: string; x: number; y: number } | null>(null);

  protected abrirCorTag(e: MouseEvent, t: string) {
    e.preventDefault();
    e.stopPropagation();
    this.menuCorTag.set({ t, x: Math.min(e.clientX, window.innerWidth - 200), y: Math.min(e.clientY, window.innerHeight - 90) });
  }

  protected definirCorTag(t: string, cor: string | null) {
    const m = { ...this.coresTag() };
    if (cor) m[t] = cor;
    else delete m[t];
    this.coresTag.set(m);
    localStorage.setItem(CHAVE_CORES_TAG, JSON.stringify(m));
    this.menuCorTag.set(null);
  }

  protected corTag(t: string) {
    const c = this.coresTag()[t];
    if (c) return c;
    let h = 0;
    for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 360;
    return `hsl(${h} 55% 52%)`;
  }

  protected temVars(n: Nota) {
    return n.blocos.some((b) => !b.secreto && partesVars(b.conteudo).some((p) => p.v));
  }

  protected tipos(n: Nota) {
    const r: { i: string; t: string }[] = [];
    if (n.blocos.some((b) => b.linhas)) r.push({ i: 'raio', t: 'Nota rápida' });
    if (n.blocos.some((b) => b.tabela)) r.push({ i: '▦', t: 'Tem tabela' });
    if (n.blocos.some((b) => b.checklist)) r.push({ i: '☑', t: 'Tem checklist' });
    if (n.blocos.some((b) => linguagem(b) === 'sql')) r.push({ i: 'SQL', t: 'Tem SQL' });
    if (n.blocos.some((b) => linguagem(b) === 'json')) r.push({ i: 'JSON', t: 'Tem JSON' });
    if (n.blocos.some((b) => b.secreto)) r.push({ i: '🔒', t: 'Tem bloco secreto' });
    if (this.temVars(n)) r.push({ i: '{ }', t: 'Tem variáveis para preencher' });
    return r;
  }

  protected sumario(n: Nota) {
    const l = n.blocos.filter((b) => b.label.trim());
    return n.blocos.length >= 4 && l.length >= 2 ? l : [];
  }

  protected irBloco(b: Bloco) {
    document.getElementById('bl-' + b.id)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  private readonly filtradas = computed(() => {
    const t = this.termo();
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
  protected readonly abertos = signal(new Set<string>(lerOrdem(CHAVE_GRUPOS)));
  protected readonly grupos = computed(() => {
    const m = new Map<string, Nota[]>();
    for (const n of this.ordenadas()) for (const t of n.tags?.length ? n.tags : [SEM_TAG]) m.set(t, [...(m.get(t) ?? []), n]);
    return [...m]
      .map(([tag, notas]) => ({ tag, notas: notas.sort((a, b) => a.titulo.localeCompare(b.titulo)) }))
      .sort((a, b) => (a.tag === SEM_TAG ? 1 : b.tag === SEM_TAG ? -1 : a.tag.localeCompare(b.tag)));
  });

  protected grupoAberto(tag: string) {
    return !!this.termo() || this.abertos().has(tag);
  }

  protected readonly todosAbertos = computed(() => this.grupos().every((g) => this.abertos().has(g.tag)));

  alternarGrupo(tag: string) {
    const s = new Set(this.abertos());
    s.has(tag) ? s.delete(tag) : s.add(tag);
    this.guardarGrupos(s);
  }

  alternarTodos() {
    this.guardarGrupos(this.todosAbertos() ? new Set() : new Set(this.grupos().map((g) => g.tag)));
  }

  private guardarGrupos(s: Set<string>) {
    this.abertos.set(s);
    salvarPref(CHAVE_GRUPOS, JSON.stringify([...s]));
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

  nova(tipo: 'texto' | 'tabela' | 'checklist' | 'sql' | 'rapida' = 'texto') {
    this.grades.clear();
    this.listas.clear();
    const unica = tipo === 'rapida' && this.store.notas().find((n) => this.ehRapida(n));
    if (unica) return this.editar(unica);
    this.semTitulo.set(false);
    this.tagsTxt.set(this.tag() ?? '');
    const f: Nota = { id: novoId(), titulo: '', blocos: [], fixada: false, cor: '', atualizado: '' };
    if (tipo === 'tabela') this.addTabela(f);
    else if (tipo === 'checklist') this.addChecklist(f);
    else {
      this.addBloco(f);
      if (tipo === 'sql') f.blocos[0].sql = true;
      if (tipo === 'rapida') {
        f.titulo = TITULO_RAPIDA;
        f.blocos[0].linhas = true;
      }
    }
    this.form.set(f);
  }

  protected ehRapida(n: Nota) {
    return n.blocos.some((b) => b.linhas);
  }

  editar(n: Nota) {
    if (this.cofre.bloqueado() && n.blocos.some((b) => b.secreto)) {
      // relê do store: desbloquear pode cifrar blocos pendentes
      return this.pedirCofre(() => this.editar(this.store.notas().find((x) => x.id === n.id) ?? n));
    }
    const f = this.cofre.abrirNota(n);
    // nota rápida: um bloco por linha, cada um com seu rótulo
    f.blocos = f.blocos.flatMap((b) => (b.linhas && b.conteudo.includes('\n') ? this.linhasCopiaveis(b).map((conteudo, i) => ({ ...b, id: i ? novoId() : b.id, label: i ? '' : b.label, conteudo })) : [b]));
    this.grades.clear();
    this.listas.clear();
    f.blocos.filter((b) => b.tabela).forEach((b) => this.grades.set(b.id, lerTsv(b.conteudo)));
    f.blocos.filter((b) => b.checklist).forEach((b) => this.listas.set(b.id, lerChecklist(b.conteudo)));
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
    if (b.checklist) this.listas.set(c.id, structuredClone(this.listas.get(b.id) ?? []));
    return c;
  }

  formatar(b: Bloco) {
    if (linguagem(b) !== 'json') return void (b.conteudo = formatarSql(b.conteudo, { caixa: 'manter', indent: 2 }));
    try {
      b.conteudo = JSON.stringify(JSON.parse(b.conteudo), null, 2);
    } catch {
      this.ui.avisar('JSON inválido');
    }
  }

  marcarLinguagem(b: Bloco, l: 'sql' | 'json', marcado: boolean) {
    b.sql = marcado && l === 'sql';
    b.json = marcado && l === 'json';
  }

  restaurar(r: Removida) {
    if (this.ehRapida(r.nota) && this.store.notas().some((n) => this.ehRapida(n))) return this.ui.avisar('Já existe uma nota rápida');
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
      .map((b) => (b.tabela ? { ...b, conteudo: paraTsv(this.grades.get(b.id) ?? []) } : b.checklist ? { ...b, conteudo: paraChecklist(this.listas.get(b.id) ?? []) } : b))
      .filter((b) => b.label.trim() || b.conteudo.trim());
    if (this.ehRapida(f) && !blocos.length) blocos.push(f.blocos[0] ?? { ...bloco(), linhas: true });
    if (!f.titulo.trim()) {
      if (!blocos.length) return this.form.set(null);
      this.semTitulo.set(true);
      document.querySelector<HTMLInputElement>('.dialogo .titulo')?.focus();
      return this.ui.avisar('Informe o título da nota');
    }
    this.form.set(null);
    this.selId.set(f.id);
    const tags = [...new Set(this.tagsTxt().split(',').map((t) => t.trim()).filter(Boolean))];
    const nota = { ...f, blocos, tags, atualizado: new Date().toISOString() };
    const final = this.ehRapida(f) ? { ...nota, titulo: TITULO_RAPIDA, tags: [], cor: '', blocos: blocos.map((b) => ({ ...b, secreto: false })) } : nota;
    this.store.salvarNota(await this.cofre.selar(final));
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
    return comMarcas(b?.conteudo.trim().split('\n')[0] ?? '');
  }

  // texto dos blocos para o card; secretos ficam ocultos
  previa(n: Nota) {
    return n.blocos.map((b) => ({
      id: b.id,
      label: b.label,
      lang: b.secreto ? null : linguagem(b),
      grade: b.tabela && !b.secreto ? lerTsv(b.conteudo).slice(0, 4).map((l) => l.slice(0, 4)) : null,
      texto: b.secreto ? '•'.repeat(12) : b.tabela ? b.conteudo.replaceAll('\t', '  ') : b.checklist ? comMarcas(b.conteudo) : b.conteudo,
    }));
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

  linhasTotal(b: Bloco) {
    return b.conteudo.split('\n').length;
  }

  longo(b: Bloco) {
    if (b.secreto || !b.conteudo) return false;
    return this.linhasTotal(b) > (b.tabela ? 12 : 14) || b.conteudo.length > 2000;
  }

  retraido(b: Bloco) {
    if (!this.longo(b)) return false;
    return !(this.expandidos().get(b.id) ?? false);
  }

  alternarExpansao(b: Bloco) {
    const m = new Map(this.expandidos());
    m.set(b.id, this.retraido(b));
    this.expandidos.set(m);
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

  editandoNota(n: Nota) {
    const r = this.rapida();
    return !!r && n.blocos.some((b) => b.id === r.bloco);
  }

  salvarRapida(n: Nota) {
    const r = this.rapida();
    const b = n.blocos.find((x) => x.id === r?.bloco);
    const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>('.rapida');
    if (b && el) this.confirmarRapida(n, b, el.value);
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

  linhasCopiaveis(b: Bloco) {
    return b.conteudo.split('\n').filter((l) => l.trim());
  }

  copiarCelula(txt: string) {
    if (txt) this.copiarComVars(txt);
  }

  exibir(b: Bloco) {
    if (!b.secreto) return b.conteudo;
    if (!this.visiveis().has(b.id)) return '•'.repeat(12);
    return this.cofre.ler(b) ?? '🔒 bloqueado';
  }

  private pedirCofre(aoAbrir?: () => void) {
    this.cofre.aoAbrir = aoAbrir;
    this.ui.avisar('Desbloqueie o cofre');
    this.ui.painel.set('cofre');
  }

  addBloco(f: Nota) {
    f.blocos.push(bloco());
  }

  addLinhaRapida(f: Nota) {
    const b = { ...bloco(), linhas: true };
    f.blocos.push(b);
    setTimeout(() => document.querySelector<HTMLInputElement>(`[name="l${b.id}"]`)?.focus());
  }

  addChecklist(f: Nota) {
    const b = { ...bloco(), checklist: true };
    this.listas.set(b.id, [{ ok: false, t: '' }]);
    f.blocos.push(b);
  }

  // arrastar item: de (posição) para a posição do item solto
  protected readonly ckDrag = signal<{ b: string; de: number; sobre: number | null } | null>(null);

  ckInicio(e: DragEvent, b: string, de: number) {
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', '');
      const row = (e.target as HTMLElement).closest('.ck-item');
      if (row) e.dataTransfer.setDragImage(row, 10, 10);
    }
    this.ckDrag.set({ b, de, sobre: null });
  }

  ckSobre(e: DragEvent, b: string, i: number) {
    const d = this.ckDrag();
    if (!d || d.b !== b) return;
    e.preventDefault();
    e.stopPropagation();
    if (d.sobre !== i) this.ckDrag.set({ ...d, sobre: i });
  }

  ckAlvo(b: string, i: number) {
    const d = this.ckDrag();
    if (!d || d.b !== b || d.sobre !== i || d.de === i) return '';
    return d.de > i ? 'cima' : 'baixo';
  }

  ckArrasto(b: string, i: number) {
    const d = this.ckDrag();
    return d?.b === b && d.de === i;
  }

  ckFim() {
    this.ckDrag.set(null);
  }

  // devolve a lista reordenada, ou null se nada mudou
  private ckSoltar(e: DragEvent, b: string, l: Item[], para: number) {
    const d = this.ckDrag();
    this.ckDrag.set(null);
    if (!d || d.b !== b) return null;
    e.preventDefault();
    e.stopPropagation();
    if (d.de === para) return null;
    const novo = [...l];
    novo.splice(para, 0, novo.splice(d.de, 1)[0]);
    return novo;
  }

  soltarItem(e: DragEvent, n: Nota, b: Bloco, para: number) {
    const l = this.ckSoltar(e, b.id, this.itens(b), para);
    if (l) this.gravarItens(n, b, l);
  }

  soltarItemEdit(e: DragEvent, id: string, para: number) {
    const l = this.ckSoltar(e, id, this.listas.get(id)!, para);
    if (l) this.listas.set(id, l);
  }

  removerItemEdit(l: Item[], i: number) {
    l.splice(i, 1);
    if (!l.length) l.push({ ok: false, t: '' });
  }

  // Enter cria item logo abaixo e foca nele
  itemAbaixo(e: Event, id: string, l: Item[], i: number) {
    e.preventDefault();
    l.splice(i + 1, 0, { ok: false, t: '' });
    setTimeout(() => document.querySelector<HTMLInputElement>(`[data-ck="${id}-${i + 1}"]`)?.focus());
  }

  // visualização: cada ação grava na hora
  itens(b: Bloco) {
    return lerChecklist(b.conteudo);
  }

  feitos(b: Bloco) {
    const l = this.itens(b);
    return `${l.filter((i) => i.ok).length}/${l.length}`;
  }

  private gravarItens(n: Nota, b: Bloco, l: Item[]) {
    const conteudo = paraChecklist(l);
    this.store.salvarNota({ ...n, blocos: n.blocos.map((x) => (x.id === b.id ? { ...x, conteudo } : x)), atualizado: new Date().toISOString() });
  }

  alternarItem(n: Nota, b: Bloco, i: number) {
    const l = this.itens(b);
    l[i].ok = !l[i].ok;
    this.gravarItens(n, b, l);
  }

  excluirItem(n: Nota, b: Bloco, i: number) {
    const l = this.itens(b);
    l.splice(i, 1);
    this.gravarItens(n, b, l);
  }

  zerarItens(n: Nota, b: Bloco) {
    this.gravarItens(n, b, this.itens(b).map((i) => ({ ...i, ok: false })));
  }

  novoItem(n: Nota, b: Bloco, el: HTMLInputElement) {
    const t = el.value.trim();
    if (!t) return;
    el.value = '';
    this.gravarItens(n, b, [...this.itens(b), { ok: false, t }]);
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
        .map((b: Bloco) => ({ id: novoId(), label: String(b.label ?? ''), conteudo: b.conteudo, secreto: !!b.secreto, tabela: !!b.tabela, checklist: !!b.checklist, sql: b.sql, json: b.json }));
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

type Modo = 'manual' | 'recentes' | 'titulo';
type Vista = 'mural' | 'cards' | 'baixo' | 'lado';

const SEM_TAG = 'Sem tag';
const TIPO_EXPORT = 'devtools-notas';
interface Exportacao {
  tipo: typeof TIPO_EXPORT;
  notas: (Pick<Nota, 'titulo' | 'cor' | 'tags'> & { blocos: Omit<Bloco, 'id'>[] })[];
}

