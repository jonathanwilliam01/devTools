import { Component, HostListener, inject, signal } from '@angular/core';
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
const CHAVE = 'devtools:ext:aba';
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
  imports: [Gerador, Validador, Fake, JwtTool, Formatador, Diff, Cep, Ocr],
  template: `
    <div class="ferr ext">
      <div class="ext-barra">
        <nav class="ext-abas">
          @for (a of abas; track a.id) {
            <button [class.on]="aba() === a.id" [title]="'Alt+' + ($index + 1)" (click)="abrir(a.id)">{{ a.nome }}</button>
          }
        </nav>
        <div class="ext-acoes">
          <button [title]="'Tema: ' + tema()" (click)="alternarTema()">{{ icone[tema()] }}</button>
          @if (!naAba) {
            <button title="Abrir em janela (não fecha ao clicar fora)" (click)="abrirFora('janela')">⧉</button>
            <button title="Abrir em aba" (click)="abrirFora('aba')">↗</button>
          }
        </div>
      </div>
      <section class="ferr-corpo">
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
      @if (ui.toast()) {
        <div class="toast">{{ ui.toast() }}</div>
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
  protected readonly tema = signal<Tema>((localStorage.getItem(CHAVE_TEMA) as Tema) ?? 'auto');

  constructor() {
    this.aoTrocar();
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
