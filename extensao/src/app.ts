import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { chaveNome } from '../../src/app/models';
import { Ui } from '../../src/app/ui';
import { Gerador } from '../../src/app/ferramentas/tools/gerador';
import { JwtTool } from '../../src/app/ferramentas/tools/jwt';
import { Formatador } from '../../src/app/ferramentas/tools/formatador';
import { Cep } from '../../src/app/ferramentas/tools/cep';
import { Ocr } from '../../src/app/ferramentas/tools/ocr';
import { Fake } from '../../src/app/ferramentas/tools/fake';
import { Diff } from '../../src/app/ferramentas/tools/diff';
import { Validador } from '../../src/app/ferramentas/tools/validador';

export const ABAS = [
  { id: 'gerador', nome: 'Gerador' },
  { id: 'validador', nome: 'Validador' },
  { id: 'fake', nome: 'Dados fake' },
  { id: 'jwt', nome: 'JWT' },
  { id: 'formatador', nome: 'Formatador' },
  { id: 'diff', nome: 'Comparar' },
  { id: 'cep', nome: 'CEP' },
  { id: 'ocr', nome: 'Imagem → texto' },
];
interface NotaExt {
  id: string;
  titulo: string;
  tags?: string[];
  blocos: { label: string; conteudo: string }[];
}
const CHAVE = 'devtools:ext:aba';
const CHAVE_FAV = 'devtools:ext:favoritas';
const CHAVE_TEMA = 'devtools:ext:tema';
const TEMAS = ['auto', 'claro', 'escuro'] as const;
type Tema = (typeof TEMAS)[number];
const ICONE: Record<Tema, string> = { auto: '◐', claro: '☀', escuro: '☾' };

export function aplicarTema() {
  const t = localStorage.getItem(CHAVE_TEMA);
  const escuro = t === 'escuro' || (t !== 'claro' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset['theme'] = escuro ? 'dark' : 'light';
}

@Component({
  selector: 'ext-root',
  imports: [FormsModule, Gerador, Validador, Fake, JwtTool, Formatador, Diff, Cep, Ocr],
  template: `
    <div class="ferr ext">
      <div class="ext-barra">
        <input class="ext-busca" type="search" placeholder="Pesquisar notas e ferramentas" [(ngModel)]="busca" (keydown.enter)="abrirPrimeira()" />
        <div class="ext-acoes">
          <button [title]="'Tema: ' + tema()" (click)="alternarTema()">{{ icone[tema()] }}</button>
          @if (!naAba) {
            <button title="Abrir em janela (não fecha ao clicar fora)" (click)="abrirFora('janela')">⧉</button>
            <button title="Abrir em aba" (click)="abrirFora('aba')">↗</button>
          }
        </div>
      </div>
      <div class="ext-chips">
        @for (a of visiveis(); track a.id) {
          <span class="ext-chip" [class.on]="aba() === a.id">
            <button class="ext-nome" [title]="'Alt+' + (indice(a.id) + 1)" (click)="abrir(a.id)">{{ a.nome }}</button>
            <button class="ext-estrela" [class.fav]="favoritas().includes(a.id)" (click)="favoritar(a.id)"
              [title]="favoritas().includes(a.id) ? 'Remover dos favoritos' : 'Favoritar'">{{ favoritas().includes(a.id) ? '★' : '☆' }}</button>
          </span>
        } @empty {
          @if (!notasAchadas().length) {
            <span class="ext-vazio">Nada encontrado.</span>
          }
        }
        @if (temMais()) {
          <button class="ext-mais" (click)="verMais.set(!verMais())">{{ verMais() ? 'Ver menos' : 'Ver mais (' + restantes() + ')' }}</button>
        }
      </div>
      @if (notaAberta(); as n) {
        <div class="ext-aberta">
          <div class="ext-aberta-topo">
            <button (click)="notaAberta.set(null)">← Voltar</button>
            <b>{{ n.titulo }}</b>
          </div>
          @for (b of n.blocos; track $index) {
            <div class="ext-bloco">
              <div class="ext-bloco-topo">
                <span class="ext-sel">{{ b.label || 'Bloco ' + ($index + 1) }}</span>
                <button (click)="copiarNota(b.conteudo)">Copiar</button>
              </div>
              <pre>{{ b.conteudo }}</pre>
            </div>
          }
        </div>
      } @else if (notasAchadas().length) {
        <div class="ext-notas">
          @for (r of notasAchadas(); track r.nota.id) {
            <button class="ext-nota" title="Abrir nota" (click)="notaAberta.set(r.nota)">
              <b>{{ r.nota.titulo }}</b>
              @if (r.labels) {
                <span class="ext-sel">{{ r.labels }}</span>
              }
              <span class="ext-previa">{{ r.previa }}</span>
            </button>
          }
        </div>
      }
      <section class="ferr-corpo" [hidden]="notaAberta()">
        @switch (aba()) {
          @case ('gerador') { <ft-gerador /> }
          @case ('validador') { <ft-validador /> }
          @case ('fake') { <ft-fake /> }
          @case ('jwt') { <ft-jwt /> }
          @case ('formatador') { <ft-formatador /> }
          @case ('diff') { <ft-diff /> }
          @case ('cep') { <ft-cep /> }
          @case ('ocr') { <ft-ocr /> }
        }
      </section>
      @for (t of ui.toasts(); track t.id) {
        <div class="toast">{{ t.msg }}</div>
      }
    </div>
  `,
})
export class App {
  protected readonly ui = inject(Ui);
  protected readonly abas = ABAS;
  protected readonly naAba = new URLSearchParams(location.search).has('aba');
  protected readonly aba = signal(this.inicial());
  protected readonly icone = ICONE;
  protected readonly busca = signal('');
  protected readonly verMais = signal(false);
  protected readonly favoritas = signal<string[]>(this.lerFavoritas());

  private readonly termos = computed(() => chaveNome(this.busca()).split(' ').filter(Boolean));
  // sem favoritas mostra todas; com busca mostra o que casar, favorita ou não
  protected readonly visiveis = computed(() => {
    const t = this.termos();
    if (t.length) return ABAS.filter((a) => t.every((x) => chaveNome(a.nome + ' ' + a.id).includes(x)));
    const fav = this.favoritas();
    if (!fav.length || this.verMais()) return ABAS;
    return ABAS.filter((a) => fav.includes(a.id) || a.id === this.aba());
  });
  protected readonly temMais = computed(() => !this.termos().length && this.favoritas().length > 0 && this.restantes() > 0);
  protected readonly restantes = computed(() => ABAS.filter((a) => !this.favoritas().includes(a.id)).length);

  private readonly notas = signal<NotaExt[]>([]);
  protected readonly notaAberta = signal<NotaExt | null>(null);
  protected readonly notasAchadas = computed(() => {
    const t = this.termos();
    if (!t.length) return [];
    return this.notas()
      .map((n) => {
        const bl = n.blocos.filter((b) => t.every((x) => chaveNome(`${n.titulo} ${b.label} ${(n.tags ?? []).join(' ')} ${b.conteudo}`).includes(x)));
        return { nota: n, labels: bl.map((b) => b.label).filter(Boolean).join(', '), previa: bl[0]?.conteudo ?? '', achou: bl.length > 0 };
      })
      .filter((r) => r.achou)
      .slice(0, 20);
  });

  protected copiarNota(texto: string) {
    this.ui.copiar(texto);
  }

  private lerFavoritas(): string[] {
    try {
      return (JSON.parse(localStorage.getItem(CHAVE_FAV) ?? '[]') as string[]).filter((id) => ABAS.some((a) => a.id === id));
    } catch {
      return [];
    }
  }

  protected indice(id: string) {
    return ABAS.findIndex((a) => a.id === id);
  }

  protected favoritar(id: string) {
    const l = this.favoritas();
    const n = l.includes(id) ? l.filter((x) => x !== id) : [...l, id];
    this.favoritas.set(n);
    localStorage.setItem(CHAVE_FAV, JSON.stringify(n));
  }

  protected abrirPrimeira() {
    const a = this.visiveis()[0];
    if (!a) return;
    this.busca.set('');
    this.abrir(a.id);
  }
  protected readonly tema = signal<Tema>((localStorage.getItem(CHAVE_TEMA) as Tema) ?? 'auto');

  constructor() {
    this.aoTrocar();
    const st = chrome.storage;
    st?.local?.get(['notas']).then((r) => this.notas.set((r['notas'] as NotaExt[]) ?? []));
    st?.onChanged?.addListener((c, area) => {
      const n = (c['notas'] as { newValue?: NotaExt[] } | undefined)?.newValue;
      if (area === 'local' && n) this.notas.set(n);
    });
  }

  private inicial() {
    const id = new URLSearchParams(location.search).get('aba') ?? localStorage.getItem(CHAVE);
    return ABAS.some((a) => a.id === id) ? id! : ABAS[0].id;
  }

  protected abrir(id: string) {
    this.aba.set(id);
    localStorage.setItem(CHAVE, id);
    this.aoTrocar();
  }

  private aoTrocar() {
    setTimeout(() => {
      document.querySelector('.ext-abas .on')?.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      const campo = document.querySelector<HTMLElement>(
        '.ferr-corpo textarea, .ferr-corpo input:not([type=file],[type=checkbox],[type=radio],[type=hidden],[type=range])',
      );
      campo?.focus();
    }, 60);
  }

  protected abrirFora(como: 'aba' | 'janela', id = this.aba()) {
    const url = chrome.runtime.getURL(`index.html?aba=${id}`);
    if (como === 'aba') chrome.tabs.create({ url });
    else chrome.windows.create({ url, type: 'popup', width: 1200, height: 800 });
    close();
  }

  protected alternarTema() {
    const t = TEMAS[(TEMAS.indexOf(this.tema()) + 1) % TEMAS.length];
    this.tema.set(t);
    localStorage.setItem(CHAVE_TEMA, t);
    aplicarTema();
  }

  @HostListener('document:keydown', ['$event'])
  protected atalho(e: KeyboardEvent) {
    if (!e.altKey || e.ctrlKey || e.metaKey) return;
    const n = Number(e.code.replace('Digit', ''));
    if (n >= 1 && n <= ABAS.length) {
      e.preventDefault();
      this.abrir(ABAS[n - 1].id);
    }
  }
}
