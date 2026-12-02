import { Component, inject, signal } from '@angular/core';
import { Ui } from '../../src/app/ui';
import { Gerador } from '../../src/app/ferramentas/tools/gerador';
import { JwtTool } from '../../src/app/ferramentas/tools/jwt';
import { Formatador } from '../../src/app/ferramentas/tools/formatador';
import { Cep } from '../../src/app/ferramentas/tools/cep';
import { Ocr } from '../../src/app/ferramentas/tools/ocr';
import { Fake } from '../../src/app/ferramentas/tools/fake';
import { Diff } from '../../src/app/ferramentas/tools/diff';
import { Validador } from '../../src/app/ferramentas/tools/validador';

const ABAS = [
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

@Component({
  selector: 'ext-root',
  imports: [Gerador, Validador, Fake, JwtTool, Formatador, Diff, Cep, Ocr],
  template: `
    <div class="ferr ext">
      <nav class="ext-abas">
        @for (a of abas; track a.id) {
          <button [class.on]="aba() === a.id" (click)="abrir(a.id)">{{ a.nome }}</button>
        }
        @if (!naAba) {
          <button class="ext-aba-nova" title="Abrir em aba" (click)="emAba()">↗</button>
        }
      </nav>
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

  private inicial() {
    const id = new URLSearchParams(location.search).get('aba') ?? localStorage.getItem(CHAVE);
    return ABAS.some((a) => a.id === id) ? id! : ABAS[0].id;
  }

  protected abrir(id: string) {
    this.aba.set(id);
    localStorage.setItem(CHAVE, id);
  }

  protected emAba() {
    chrome.tabs.create({ url: chrome.runtime.getURL(`index.html?aba=${this.aba()}`) });
  }
}
