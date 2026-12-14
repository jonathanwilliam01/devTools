import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Ui } from '../../ui';
import { lembrado } from '../lib/estado';
import { lorem, OpcoesLorem } from '../lib/lorem';

@Component({
  selector: 'ft-lorem',
  imports: [FormsModule],
  template: `
    <div class="ft">
      <div class="ft-linha">
        <div class="ft-seg">
          <button [class.on]="tipo() === 'paragrafos'" (click)="tipo.set('paragrafos')">Parágrafos</button>
          <button [class.on]="tipo() === 'frases'" (click)="tipo.set('frases')">Frases</button>
          <button [class.on]="tipo() === 'palavras'" (click)="tipo.set('palavras')">Palavras</button>
        </div>
        <label class="ft-chk">Quantidade <input type="number" min="1" max="500" [(ngModel)]="qtd" style="width: 80px" /></label>
        <div class="ft-seg">
          <button [class.on]="idioma() === 'pt'" (click)="idioma.set('pt')">Português</button>
          <button [class.on]="idioma() === 'latim'" (click)="idioma.set('latim')">Latim</button>
        </div>
        <label class="ft-chk"><input type="checkbox" [(ngModel)]="inicio" /> Começar com o texto padrão</label>
        @if (tipo() === 'paragrafos') {
          <label class="ft-chk"><input type="checkbox" [(ngModel)]="html" /> HTML (&lt;p&gt;)</label>
        }
        <button class="btn primario fim" (click)="gerar()">↻ Gerar</button>
      </div>
      @if (texto()) {
        <div class="ft-painel">
          <h4 class="ft-titulo">
            Texto <small>{{ texto().length }} caracteres</small>
            <button class="btn mini fim" (click)="ui.copiar(texto())">Copiar</button>
          </h4>
          <textarea class="ft-texto" readonly rows="12" [value]="texto()"></textarea>
        </div>
      }
      <p class="ft-dica">Português usa palavras do dia a dia de sistemas de gestão; Latim é o lorem ipsum clássico. Cada clique em Gerar sorteia um texto novo.</p>
    </div>
  `,
})
export class Lorem {
  protected readonly ui = inject(Ui);
  protected readonly tipo = lembrado<OpcoesLorem['tipo']>('lorem.tipo', 'paragrafos');
  protected readonly qtd = lembrado('lorem.qtd', 3);
  protected readonly idioma = lembrado<OpcoesLorem['idioma']>('lorem.idioma', 'pt');
  protected readonly inicio = lembrado('lorem.inicio', true);
  protected readonly html = lembrado('lorem.html', false);
  private readonly rodada = signal(0);

  protected readonly texto = computed(() => {
    this.rodada();
    return lorem({ tipo: this.tipo(), qtd: this.qtd(), idioma: this.idioma(), inicio: this.inicio(), html: this.html() });
  });

  gerar() {
    this.rodada.update((n) => n + 1);
  }
}
