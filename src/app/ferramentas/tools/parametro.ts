import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Ui } from '../../ui';
import { lembrado } from '../lib/estado';
import { Parametro, lerLoteParametros, sqlParametro } from '../lib/parametro';

@Component({
  selector: 'ft-parametro',
  imports: [FormsModule],
  template: `
    <div class="ft">
      <div class="ft-linha">
        <div class="ft-seg">
          <button [class.on]="!lote()" (click)="lote.set(false)">Um</button>
          <button [class.on]="lote()" (click)="lote.set(true)">Lote</button>
        </div>
      </div>
      <div class="ft-duas">
        <div class="ft-painel">
          @if (lote()) {
            <h4 class="ft-titulo">Linhas <span class="ft-selo">{{ lista().length }}</span></h4>
            <textarea class="ft-texto" [(ngModel)]="texto" rows="16" spellcheck="false"
              placeholder="Cole do Excel (TAB) ou separado por ; na ordem: modulo, parametro, tamanho, tipo, valor, descricao, descricao_completa"></textarea>
          } @else {
            <div class="pm-form">
              <label class="campo">Módulo <input class="ft-mono" [(ngModel)]="modulo" placeholder="ISSW" /></label>
              <label class="campo">Parâmetro <input class="ft-mono" [(ngModel)]="parametro" placeholder="NFSTNORM" maxlength="20" /></label>
              <label class="campo">Tamanho <input class="ft-mono" [(ngModel)]="tamanho" inputmode="numeric" /></label>
              <label class="campo">
                Tipo
                <input class="ft-mono" [(ngModel)]="tipo" list="pm-tipos" />
                <datalist id="pm-tipos">
                  <option value="C">Caractere</option>
                  <option value="N">Numérico</option>
                  <option value="D">Data</option>
                  <option value="L">Lógico</option>
                </datalist>
              </label>
              <label class="campo largo">Valor <input [(ngModel)]="valor" placeholder="vazio = NULL" /></label>
              <label class="campo largo">Descrição <input [(ngModel)]="descricao" /></label>
              <label class="campo largo">Descrição completa <textarea [(ngModel)]="descricaoCompleta" rows="3"></textarea></label>
            </div>
          }
        </div>
        <div class="ft-painel">
          <h4 class="ft-titulo">
            SQL
            <button class="btn mini fim" [disabled]="!saida()" (click)="ui.copiar(saida())">Copiar</button>
          </h4>
          <textarea class="ft-texto" readonly rows="16" spellcheck="false" [value]="saida()"></textarea>
        </div>
      </div>
      <p class="ft-dica">INSERT ... SELECT ... WHERE NOT EXISTS: rodar de novo não duplica. Módulo e parâmetro vão em maiúsculas; decimais, validação, items e máscara ficam NULL, visível 'S' e competência ''.</p>
    </div>
  `,
  styles: `
    .pm-form {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
    }
    .pm-form .largo {
      grid-column: 1 / -1;
    }
  `,
})
export class ParametroTool {
  protected readonly ui = inject(Ui);
  protected readonly lote = lembrado('parametro.lote', false);
  protected readonly texto = lembrado('parametro.texto', '');
  protected readonly modulo = lembrado('parametro.modulo', '');
  protected readonly parametro = lembrado('parametro.parametro', '');
  protected readonly tamanho = lembrado('parametro.tamanho', '');
  protected readonly tipo = lembrado('parametro.tipo', 'C');
  protected readonly valor = lembrado('parametro.valor', '');
  protected readonly descricao = lembrado('parametro.descricao', '');
  protected readonly descricaoCompleta = lembrado('parametro.descricaoCompleta', '');

  protected readonly lista = computed<Parametro[]>(() =>
    this.lote()
      ? lerLoteParametros(this.texto())
      : this.modulo().trim() && this.parametro().trim()
        ? [{ modulo: this.modulo(), parametro: this.parametro(), tamanho: this.tamanho(), tipo: this.tipo(), valor: this.valor(), descricao: this.descricao(), descricaoCompleta: this.descricaoCompleta() }]
        : [],
  );
  protected readonly saida = computed(() => this.lista().map(sqlParametro).join('\n\n'));
}
