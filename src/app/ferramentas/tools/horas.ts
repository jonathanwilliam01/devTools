import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Ui } from '../../ui';
import { lembrado } from '../lib/estado';
import { decimal, fmtHoras, jornada, lerDuracao, somar } from '../lib/horas';

@Component({
  selector: 'ft-horas',
  imports: [FormsModule],
  template: `
    <div class="ft">
      <div class="ft-seg">
        <button [class.on]="modo() === 'somar'" (click)="modo.set('somar')">Somar e subtrair</button>
        <button [class.on]="modo() === 'jornada'" (click)="modo.set('jornada')">Jornada (entrada/saída)</button>
      </div>

      @if (modo() === 'somar') {
        <div class="ft-painel">
          <h4 class="ft-titulo">Durações <small>uma por linha; - subtrai</small></h4>
          <textarea class="ft-texto" [(ngModel)]="texto" rows="7" spellcheck="false" placeholder="1:30&#10;2h15&#10;45min&#10;-0:20&#10;1,5"></textarea>
        </div>
        @if (soma(); as s) {
          @if (s.linhas.length) {
            <div class="ft-cards">
              <div class="ft-painel">
                <h4 class="ft-titulo">Total</h4>
                <button class="ft-grande ft-copia" (click)="ui.copiar(fmt(s.total))">{{ fmt(s.total) }}</button>
              </div>
              <div class="ft-painel">
                <h4 class="ft-titulo">Em horas decimais</h4>
                <button class="ft-grande ft-copia" (click)="ui.copiar(dec(s.total))">{{ dec(s.total) }}</button>
              </div>
              <div class="ft-painel">
                <h4 class="ft-titulo">Em minutos</h4>
                <span class="ft-grande">{{ minutos(s.total) }}</span>
              </div>
            </div>
            @if (s.erros) {
              <p class="ft-aviso">{{ s.erros }} linha(s) não entendida(s), ignorada(s): {{ invalidas() }}</p>
            }
          }
        }
      } @else {
        <div class="ft-painel">
          <h4 class="ft-titulo">
            Dias <small>um por linha: 08:00 12:00 13:00 17:30</small>
            <label class="ft-chk fim">Jornada diária (h) <input type="number" min="0" step="0.25" [(ngModel)]="meta" style="width: 80px" /></label>
          </h4>
          <textarea class="ft-texto" [(ngModel)]="textoJ" rows="7" spellcheck="false" placeholder="08:00 12:00 13:00 17:30&#10;08:15 12:10 13:10 18:00"></textarea>
        </div>
        @if (jor(); as j) {
          @if (j.dias.length) {
            <div class="ft-cards">
              <div class="ft-painel">
                <h4 class="ft-titulo">Total trabalhado</h4>
                <button class="ft-grande ft-copia" (click)="ui.copiar(fmt(j.total))">{{ fmt(j.total) }}</button>
              </div>
              <div class="ft-painel">
                <h4 class="ft-titulo">Saldo da jornada</h4>
                <button class="ft-grande ft-copia" (click)="ui.copiar(fmt(j.saldo))">{{ j.saldo > 0 ? '+' : '' }}{{ fmt(j.saldo) }}</button>
              </div>
            </div>
            <div class="ft-painel">
              <table class="ft-tabela">
                <thead>
                  <tr><th>Dia</th><th>Horários</th><th>Trabalhado</th><th>Saldo</th></tr>
                </thead>
                <tbody>
                  @for (d of j.dias; track $index) {
                    <tr>
                      <td>{{ $index + 1 }}</td>
                      <td class="ft-mono">{{ d.texto }}</td>
                      @if (d.erro) {
                        <td colspan="2"><span class="ft-selo erro">✕ {{ d.erro }}</span></td>
                      } @else {
                        <td class="ft-mono">{{ fmt(d.min!) }}</td>
                        <td class="ft-mono">{{ d.min! - metaMin() > 0 ? '+' : '' }}{{ fmt(d.min! - metaMin()) }}</td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        }
      }
      <p class="ft-dica">Aceita 1:30, 1h30, 45min, 90m e 1,5 (horas decimais). Na jornada, a saída menor que a entrada conta como virada de dia. Clique no resultado para copiar.</p>
    </div>
  `,
})
export class Horas {
  protected readonly ui = inject(Ui);
  protected readonly modo = lembrado<'somar' | 'jornada'>('horas.modo', 'somar');
  protected readonly texto = lembrado('horas.texto', '');
  protected readonly textoJ = lembrado('horas.jornada', '');
  protected readonly meta = lembrado('horas.meta', 8);

  protected readonly fmt = fmtHoras;
  protected readonly dec = decimal;
  protected readonly minutos = (n: number) => Math.round(n).toLocaleString('pt-BR');
  protected readonly metaMin = computed(() => Math.round((this.meta() || 0) * 60));
  protected readonly soma = computed(() => somar(this.texto()));
  protected readonly jor = computed(() => jornada(this.textoJ(), this.metaMin()));
  protected readonly invalidas = computed(() =>
    this.texto()
      .split(/\r?\n/)
      .filter((l) => l.trim() && lerDuracao(l) === null)
      .join(' | '),
  );
}
