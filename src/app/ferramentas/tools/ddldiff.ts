import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Ui } from '../../ui';
import { lembrado } from '../lib/estado';
import { compararDdl } from '../lib/ddldiff';

@Component({
  selector: 'ft-ddldiff',
  imports: [FormsModule],
  template: `
    <div class="ft">
      <div class="ft-linha">
        <button class="btn mini ghost fim" (click)="trocar()">⇄ Trocar lados</button>
      </div>
      <div class="ft-duas">
        <div class="ft-painel">
          <h4 class="ft-titulo">Antes (banco atual)</h4>
          <textarea class="ft-texto" [(ngModel)]="antes" rows="12" spellcheck="false" placeholder="CREATE TABLE ... (pode colar o pg_dump -s)"></textarea>
        </div>
        <div class="ft-painel">
          <h4 class="ft-titulo">Depois (como deve ficar)</h4>
          <textarea class="ft-texto" [(ngModel)]="depois" rows="12" spellcheck="false" placeholder="CREATE TABLE ..."></textarea>
        </div>
      </div>
      @if (resultado(); as r) {
        @if (r.erro) {
          <p class="ft-aviso">{{ r.erro }}</p>
        } @else if (!r.tabelas[0] && !r.tabelas[1]) {
          <p class="ft-aviso">Nenhum CREATE TABLE encontrado.</p>
        } @else {
          <div class="ft-painel">
            <h4 class="ft-titulo">
              Diferenças
              <span class="ft-selo">{{ r.tabelas[0] }} → {{ r.tabelas[1] }} tabela(s)</span>
              @if (!r.difs.length) {
                <span class="ft-selo ok">✓ Estruturas iguais</span>
              }
            </h4>
            @if (r.difs.length) {
              <table class="ft-tabela">
                <thead><tr><th></th><th>Tabela</th><th>O quê</th><th>Nome</th><th>Antes</th><th>Depois</th></tr></thead>
                <tbody>
                  @for (d of r.difs; track $index) {
                    <tr>
                      <td [class]="'dd ' + (d.tipo === '-' ? 'rem' : d.tipo === '+' ? 'inc' : 'alt')">{{ d.tipo }}</td>
                      <td class="ft-mono">{{ d.tabela }}</td>
                      <td>{{ d.alvo }}</td>
                      <td class="ft-mono">{{ d.nome }}</td>
                      <td class="ft-mono">{{ d.antes ?? '' }}</td>
                      <td class="ft-mono">{{ d.depois ?? '' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            }
          </div>
          @if (r.script) {
            <div class="ft-painel">
              <h4 class="ft-titulo">
                Script Antes → Depois
                <button class="btn mini fim" (click)="ui.copiar(r.script)">Copiar</button>
              </h4>
              <textarea class="ft-texto" readonly rows="14" spellcheck="false" [value]="r.script"></textarea>
            </div>
          }
        }
      }
      <p class="ft-dica">Compara tabelas, colunas (tipo, NULL, DEFAULT), chave primária e índices. Nomes sem aspas não diferenciam maiúsculas; public. é ignorado. DROP de tabela e coluna sai comentado.</p>
    </div>
  `,
  styles: `
    .dd {
      width: 1%;
      font-family: var(--mono);
      font-weight: 700;
      text-align: center;
    }
    .dd.rem {
      color: var(--perigo);
    }
    .dd.inc {
      color: var(--p-baixa);
    }
    .dd.alt {
      color: var(--acento);
    }
  `,
})
export class DdlDiff {
  protected readonly ui = inject(Ui);
  protected readonly antes = lembrado('ddldiff.antes', '');
  protected readonly depois = lembrado('ddldiff.depois', '');

  protected readonly resultado = computed(() => {
    if (!this.antes().trim() && !this.depois().trim()) return null;
    try {
      return { erro: '', ...compararDdl(this.antes(), this.depois()) };
    } catch (e) {
      return { erro: (e as Error).message, difs: [], tabelas: [0, 0], script: '' };
    }
  });

  trocar() {
    const a = this.antes();
    this.antes.set(this.depois());
    this.depois.set(a);
  }
}
