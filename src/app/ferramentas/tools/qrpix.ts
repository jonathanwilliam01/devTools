import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Ui } from '../../ui';
import { lembrado } from '../lib/estado';
import { gerarPix } from '../lib/pix';
import { gerarQr, qrPng, qrSvg } from '../lib/qr';

@Component({
  selector: 'ft-qrpix',
  imports: [FormsModule],
  template: `
    <div class="ft">
      <div class="ft-painel">
        <div class="ft-duas">
          <label class="ft-rotulo">Chave * <input [(ngModel)]="chave" placeholder="CPF, CNPJ, e-mail, telefone (+55...) ou aleatória" /></label>
          <label class="ft-rotulo">Valor <input [(ngModel)]="valor" placeholder="Em branco = pagador informa" /></label>
          <label class="ft-rotulo">Recebedor <input [(ngModel)]="nome" maxlength="25" /></label>
          <label class="ft-rotulo">Cidade <input [(ngModel)]="cidade" maxlength="15" /></label>
          <label class="ft-rotulo">TXID <input [(ngModel)]="txid" maxlength="25" placeholder="*** (sem identificador)" /></label>
          <label class="ft-rotulo">Descrição <input [(ngModel)]="descricao" /></label>
        </div>
      </div>
      @if (gerado().erro; as e) {
        <p class="ft-aviso">{{ e }}</p>
      } @else if (gerado().codigo; as c) {
        <div class="ft-painel qrp">
          <h4 class="ft-titulo">
            QR Code
            <span class="fim qrp-acoes">
              <button class="btn mini" (click)="png()">Baixar PNG</button>
              <button class="btn mini ghost" (click)="copiarImagem()">Copiar imagem</button>
              <button class="btn mini ghost" (click)="svg()">Baixar SVG</button>
            </span>
          </h4>
          @if (qr(); as q) {
            <svg [attr.viewBox]="'0 0 ' + q.tam + ' ' + q.tam" shape-rendering="crispEdges">
              <rect [attr.width]="q.tam" [attr.height]="q.tam" fill="#fff" />
              <path [attr.d]="q.d" fill="#000" />
            </svg>
          }
          <button class="ft-valor" (click)="ui.copiar(c)" style="font-size: 13px">{{ c }}</button>
        </div>
      }
      <p class="ft-dica">Pix estático. Nome e cidade perdem os acentos e são cortados em 25 e 15 caracteres, como pede o padrão. Os campos são os mesmos de Pix copia e cola › Gerar código.</p>
    </div>
  `,
  styles: `
    .qrp svg {
      width: 280px;
      height: 280px;
      border-radius: 6px;
      justify-self: start;
    }
    .qrp-acoes {
      display: inline-flex;
      gap: 6px;
    }
  `,
})
export class QrPix {
  protected readonly ui = inject(Ui);
  protected readonly chave = lembrado('pix.chave', '');
  protected readonly nome = lembrado('pix.nome', '');
  protected readonly cidade = lembrado('pix.cidade', '');
  protected readonly valor = lembrado('pix.valor', '');
  protected readonly txid = lembrado('pix.txid', '');
  protected readonly descricao = lembrado('pix.descricao', '');

  protected readonly gerado = computed(() => {
    if (!this.chave().trim()) return { codigo: '', erro: '' };
    try {
      const d = { chave: this.chave(), nome: this.nome(), cidade: this.cidade(), valor: this.valor(), txid: this.txid(), descricao: this.descricao() };
      return { codigo: gerarPix(d), erro: '' };
    } catch (e) {
      return { codigo: '', erro: (e as Error).message };
    }
  });

  protected readonly qr = computed(() => (this.gerado().codigo ? gerarQr(this.gerado().codigo) : null));

  async png() {
    const q = this.qr();
    if (!q) return;
    const b = await qrPng(q);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = 'pix.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  async copiarImagem() {
    const q = this.qr();
    if (!q) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': qrPng(q) })]);
      this.ui.avisar('Imagem copiada!');
    } catch {
      this.ui.avisar('Navegador não deixou copiar a imagem: use Baixar PNG');
    }
  }

  svg() {
    const q = this.qr();
    if (q) this.ui.baixar('pix.svg', qrSvg(q), 'image/svg+xml');
  }
}
