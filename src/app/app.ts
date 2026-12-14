import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Store } from './store';
import { Ui } from './ui';
import { Backup } from './backup';
import { Cofre } from './cofre';
import { MENUS, Status, chaveNome, hoje, mudarStatus, novoId, semKanban } from './models';
import { Github } from './github';
import { VERSAO } from './versao';
import { ehNova, FERRAMENTAS } from './ferramentas/catalogo';
import { PainelDados } from './shell/painel-dados';
import { PainelCofre } from './shell/painel-cofre';
import { PainelNovidades } from './shell/painel-novidades';
import { Paleta } from './shell/paleta';
import { NOVIDADES, marcarVisto, pendentes } from './novidades';
import { iniciarPonte } from './ponte';
import { Notificar } from './notificar';
import { Registro } from './registro';
import { ATALHOS_EMBRAS } from './contexto';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, PainelDados, PainelCofre, PainelNovidades, Paleta],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
  host: { '(document:keydown)': 'tecla($event)', '(document:click)': 'menuTema.set(false); menuSino.set(false)' },
})
export class App {
  protected readonly store = inject(Store);
  protected readonly ui = inject(Ui);
  protected readonly backup = inject(Backup);
  protected readonly cofre = inject(Cofre);
  private readonly router = inject(Router);
  private readonly github = inject(Github);
  private readonly notificar = inject(Notificar);
  protected readonly registro = inject(Registro);
  protected readonly versao = VERSAO;

  protected baixarBackup() {
    this.ui.baixar(`devtools-${hoje()}.json`, JSON.stringify(this.store.snapshot(), null, 2));
    this.backup.marcar();
  }
  protected readonly NAVEGADORES = [
    { nome: 'Chrome', url: 'chrome://extensions' },
    { nome: 'Edge', url: 'edge://extensions' },
    { nome: 'Vivaldi', url: 'vivaldi://extensions' },
    { nome: 'Firefox', url: 'about:debugging#/runtime/this-firefox' },
  ];
  protected readonly versaoData = new Date(VERSAO.data).toLocaleString('pt-BR');
  protected readonly MODOS = MODOS;
  protected readonly CORES_TEMA = CORES_TEMA;
  protected readonly tema = signal(lerTema());
  protected readonly cor = signal(lerPref('devtools:cor') ?? 'azul');
  protected readonly corCustom = signal(lerPref('devtools:cor-custom') ?? '#e0a030');
  protected readonly compacto = signal((lerPref('devtools:densidade') ?? (ATALHOS_EMBRAS ? 'compacta' : '')) === 'compacta');
  private readonly escuroSo = matchMedia('(prefers-color-scheme: dark)');
  // modo efetivo (auto segue o sistema)
  protected readonly modo = signal<'dark' | 'light'>('dark');
  protected readonly menuTema = signal(false);
  protected readonly menuSino = signal(false);

  protected alternarSino() {
    this.menuTema.set(false);
    const abrir = !this.menuSino();
    this.menuSino.set(abrir);
    if (abrir) this.registro.marcarLidas();
  }

  protected abrirMov(rota: string) {
    this.menuSino.set(false);
    this.router.navigateByUrl(rota);
  }

  protected quando(iso: string) {
    const d = new Date(iso);
    const hojeStr = new Date().toDateString();
    const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    return d.toDateString() === hojeStr ? `hoje ${hora}` : `${d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${hora}`;
  }
  // abre sozinho na primeira carga de uma versão nova ou do dia, em qualquer tela
  protected readonly novidades = signal(pendentes(VERSAO.numero));
  protected readonly atrasadas = computed(
    () => this.store.tarefas().filter((t) => t.status !== 'done' && t.prazo && t.prazo < hoje()).length,
  );

  protected readonly temNova = computed(() => FERRAMENTAS.some((f) => ehNova(f, this.store.config().vistas)));

  protected readonly MENUS = MENUS;
  // menus que vão no link de compartilhar
  protected readonly menusLink = signal<string[]>([]);
  protected readonly link = computed(() => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}?menus=${this.menusLink().join(',')}`);

  protected pesquisar(v: string) {
    this.ui.busca.set(v);
    if (v.trim() && !this.router.url.startsWith('/busca')) this.router.navigateByUrl('/busca');
  }

  protected visivel(id: string) {
    return this.store.menusVisiveis().some((m) => m.id === id);
  }

  constructor() {
    this.aplicarLinkCompartilhado();
    this.aplicarTema();
    this.escuroSo.addEventListener('change', () => this.aplicarTema());
    iniciarPonte();
    navigator.storage?.persist?.();
    this.ui.novidades.subscribe(() => this.abrirNovidades());
    // no celular nav e lista de ferramentas rolam na horizontal: mantém o item ativo à vista
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationEnd)
        setTimeout(() => document.querySelectorAll('nav a.ativo, .ferr-lista a.ativo').forEach((a) => a.scrollIntoView({ block: 'nearest', inline: 'nearest' })));
    });
    // espera a restauração dos cookies antes da primeira checagem
    setTimeout(() => this.sincronizarIssues(), 3000);
    setInterval(() => this.sincronizarIssues(), 5 * 60_000);
  }

  // issue atribuída nova vira tarefa em "A fazer"
  private async sincronizarIssues() {
    const l = await this.github.atribuidas();
    if (!l) return;
    await this.adicionarAtribuidas(l);
    const atribuidas = new Set(l.map((i) => i.numero));
    const status = await this.github.statusProjeto([...new Set(this.store.tarefas().filter((t) => t.tipo === 'card' && t.numeroCard && atribuidas.has(t.numeroCard)).map((t) => t.numeroCard!))]);
    this.moverPeloQuadro(status);
    if (!ATALHOS_EMBRAS) await this.registrarValidados(atribuidas, status);
  }

  // Status do quadro do GitHub move a tarefa de card; só age quando o status do quadro muda,
  // para não desfazer o que foi movido à mão. Tarefa já concluída sem histórico do quadro só registra o status
  private moverPeloQuadro(status: Map<number, { status: string; data: string }>) {
    let mudou = false;
    const l = this.store.tarefas().map((t) => {
      const s = t.tipo === 'card' && t.numeroCard ? status.get(t.numeroCard) : undefined;
      if (!s || t.statusGh === s.status) return t;
      mudou = true;
      const alvo = STATUS_QUADRO.find(([k]) => chaveNome(s.status).includes(k))?.[1];
      const novo = { ...t, statusGh: s.status };
      return alvo && alvo !== t.status && !(t.status === 'done' && t.statusGh === undefined) ? mudarStatus(novo, alvo) : novo;
    });
    if (mudou) this.store.setTarefas(l);
  }

  // tarefa de card que foi para Validar ou Fechar versão no quadro vira card registrado; card já registrado não repete (demanda que volta).
  // Só registra se a issue ainda está atribuída a mim: repassada a outro dev não entra no histórico
  private async registrarValidados(atribuidas: Set<number>, status: Map<number, { status: string; data: string }>) {
    const registrados = new Set(this.store.cards().map((c) => c.numero));
    const tarefas = this.store
      .tarefas()
      .filter((t) => t.tipo === 'card' && t.numeroCard && atribuidas.has(t.numeroCard) && !registrados.has(t.numeroCard));
    for (const t of tarefas) {
      const s = status.get(t.numeroCard!);
      if (!s || !/VALIDA|FECHAR/.test(chaveNome(s.status)) || this.store.cards().some((c) => c.numero === t.numeroCard)) continue;
      const i = await this.github.issue(t.numeroCard!);
      if (!i) continue;
      const obs = (await this.github.trabalhoExecutado(t.numeroCard!, i.descricao)) || t.trabalho || '';
      const campos = this.store.camposDaIssue(i);
      this.store.salvarCard({
        id: `c-${t.numeroCard}-${s.data}`,
        numero: t.numeroCard!,
        descricao: t.titulo,
        ...campos,
        data: s.data,
        obs,
        ...(!campos.linguagem || !obs ? { incompleto: true } : {}),
      });
      const falta = [!campos.linguagem && 'linguagem', !obs && 'o que foi feito'].filter(Boolean).join(' e ');
      this.ui.avisar(`Card #${t.numeroCard} registrado` + (falta ? ` (incompleto: falta ${falta})` : ''));
      this.notificar.enviar(`Card #${t.numeroCard} registrado no histórico`, t.titulo + (falta ? `\nIncompleto: falta ${falta}` : ''), '/cards');
    }
  }

  private async adicionarAtribuidas(l: { numero: number; titulo: string; descricao: string }[]) {
    const vistas = new Set(this.store.config().issuesVistas ?? []);
    const conhecidas = new Set<number | null | undefined>([
      ...this.store.tarefas().map((t) => t.numeroCard),
      ...this.store.cards().map((c) => c.numero),
    ]);
    const novas = l.filter((i) => !vistas.has(i.numero) && !conhecidas.has(i.numero));
    const atuais = l.map((i) => i.numero).sort((a, b) => a - b);
    if (atuais.join() !== [...vistas].sort((a, b) => a - b).join()) {
      this.store.config.update((c) => ({ ...c, issuesVistas: atuais }));
    }
    if (!novas.length) return;
    this.store.setTarefas([
      ...novas.map((i) => ({
        id: novoId(),
        titulo: i.titulo,
        descricao: i.descricao,
        status: 'todo' as const,
        prioridade: 'media' as const,
        tipo: 'card' as const,
        numeroCard: i.numero,
        criado: hoje(),
      })),
      ...this.store.tarefas(),
    ]);
    const msg = novas.length === 1 ? `Issue #${novas[0].numero} adicionada às tarefas` : `${novas.length} issues adicionadas às tarefas`;
    this.ui.avisar(msg);
    this.notificar.enviar(msg, novas.map((i) => `#${i.numero} ${i.titulo}`).join('\n'), '/tarefas');
  }

  // issue nova no repo do devTools, já com versão e tela atual
  protected urlBug() {
    const corpo = `**O que aconteceu**\n\n\n**Como reproduzir**\n1. \n\n---\nVersão: v${VERSAO.numero}${VERSAO.commit ? ' · ' + VERSAO.commit : ''}\nTela: ${this.router.url}\nNavegador: ${navigator.userAgent}`;
    return `${REPO_DEVTOOLS}/issues/new?body=${encodeURIComponent(corpo)}`;
  }

  abrirCompartilhar() {
    this.menusLink.set(this.store.menusVisiveis().map((m) => m.id));
    this.ui.painel.set('compartilhar');
  }

  alternarMenuLink(id: string) {
    this.menusLink.update((l) => (l.includes(id) ? l.filter((x) => x !== id) : MENUS.map((m) => m.id).filter((x) => x === id || l.includes(x))));
  }

  // ?menus=notas,ferramentas: deixa só esses menus e limpa a URL
  private aplicarLinkCompartilhado() {
    const url = new URL(location.href);
    const p = url.searchParams.get('menus');
    if (p === null) return;
    const ids = semKanban(p.split(','));
    this.store.config.update((c) => ({ ...c, menusOcultos: MENUS.map((m) => m.id).filter((id) => !ids.includes(id)) }));
    url.searchParams.delete('menus');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }

  abrirNovidades() {
    this.novidades.set(NOVIDADES);
  }

  fecharNovidades() {
    marcarVisto(VERSAO.numero);
    this.novidades.set([]);
  }

  escolherTema(tema: Modo, cor = this.cor()) {
    this.tema.set(tema);
    this.cor.set(cor);
    this.aplicarTema();
  }

  escolherCustom(hex: string) {
    this.corCustom.set(hex);
    this.escolherTema(this.tema(), 'custom');
  }

  abrirCor(input: HTMLInputElement) {
    const r = input.parentElement!.getBoundingClientRect();
    const x = Math.max(0, Math.min(r.left, window.innerWidth - 300));
    input.style.left = `${x}px`;
    input.style.top = `${r.bottom}px`;
    input.showPicker();
  }

  alternarCompacto() {
    this.compacto.update((v) => !v);
    this.aplicarTema();
  }

  private aplicarTema() {
    const t = this.tema() === 'auto' ? (this.escuroSo.matches ? 'dark' : 'light') : (this.tema() as 'dark' | 'light');
    this.modo.set(t);
    const h = document.documentElement;
    h.dataset['theme'] = t;
    h.dataset['cor'] = this.cor();
    h.dataset['densidade'] = this.compacto() ? 'compacta' : '';
    if (this.cor() === 'custom') h.style.setProperty('--acento', this.corCustom());
    else h.style.removeProperty('--acento');
    try {
      localStorage.setItem('devtools:tema', this.tema());
      localStorage.setItem('devtools:cor', this.cor());
      localStorage.setItem('devtools:cor-custom', this.corCustom());
      localStorage.setItem('devtools:densidade', this.compacto() ? 'compacta' : '');
    } catch {}
  }

  tecla(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      if (this.novidades().length) return this.fecharNovidades();
      this.ui.painel.set(null);
      this.menuTema.set(false);
      this.menuSino.set(false);
      this.ui.atalhos.next('esc');
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.ui.painel.set(this.ui.painel() === 'paleta' ? null : 'paleta');
      return;
    }
    const alvo = e.target as HTMLElement;
    if (e.ctrlKey || e.metaKey || e.altKey || this.ui.painel() || this.novidades().length || alvo.closest('input, textarea, select, [contenteditable]')) return;
    const menu = this.store.menusVisiveis().find((m) => m.tecla === e.key);
    if (e.key === '/') document.querySelector<HTMLInputElement>('[data-busca]')?.focus();    else if (e.key === 'n') this.ui.atalhos.next('novo');
    else if (e.key === '?') this.ui.painel.set('atalhos');
    else if (e.key === '0') this.router.navigateByUrl('/inicio');
    else if (menu) this.router.navigateByUrl('/' + menu.id);
    else return;
    e.preventDefault();
  }
}

// Status do quadro do GitHub (sem acento) -> coluna da tarefa
const STATUS_QUADRO: [string, Status][] = [
  ['EXECUCAO', 'doing'],
  ['IMPEDID', 'blocked'],
  ['PAUSAD', 'todo'],
];

const REPO_DEVTOOLS = 'https://github.com/jonathanwilliam01/devTools';

type Modo = 'dark' | 'light' | 'auto';

const MODOS: { valor: Modo; label: string }[] = [
  { valor: 'dark', label: 'Escuro' },
  { valor: 'light', label: 'Claro' },
  { valor: 'auto', label: 'Auto' },
];

// mesmos tons de --acento do styles.css
const CORES_TEMA = [
  { valor: 'azul', dark: '#6fa3ff', light: '#2f6fde' },
  { valor: 'vermelho', dark: '#ff7b84', light: '#c9363e' },
  { valor: 'verde', dark: '#5ccf7f', light: '#2b8a47' },
  { valor: 'roxo', dark: '#b293ff', light: '#7c4dcc' },
  { valor: 'laranja', dark: '#ff9e5c', light: '#c4570f' },
  { valor: 'rosa', dark: '#ff7ab8', light: '#c2367a' },
  { valor: 'ciano', dark: '#4fd1de', light: '#0f7f8f' },
  { valor: 'grafite', dark: '#b0b8c4', light: '#4b5563' },
];

function lerPref(chave: string) {
  try {
    return localStorage.getItem(chave);
  } catch {
    return null;
  }
}

function lerTema(): Modo {
  const t = lerPref('devtools:tema');
  return t === 'dark' || t === 'light' ? t : 'auto';
}
