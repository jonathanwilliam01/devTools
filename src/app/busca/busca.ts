import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '../store';
import { Ui } from '../ui';
import { Cofre } from '../cofre';
import { chaveNome, dataBr, Nota, Bloco } from '../models';
import { FERRAMENTAS } from '../ferramentas/catalogo';
import { copiarOuPreencher } from '../notas/preencher';

const MAX = 30;
const STATUS: Record<string, string> = { todo: 'A fazer', doing: 'Fazendo', blocked: 'Impedida', done: 'Concluída' };

// resultado da barra de pesquisa do topo
@Component({
  selector: 'app-busca',
  template: `
    @if (!termos().length) {
      <p class="vazio">Digite na barra de pesquisa do topo para buscar em notas, tarefas, cards, ferramentas e receitas.</p>
    } @else if (!total()) {
      <p class="vazio">Nada encontrado para "{{ ui.busca() }}".</p>
    } @else {
      <h2>{{ total() }} resultado(s) para "{{ ui.busca() }}"</h2>
      @if (notas().length) {
        <section>
          <h3><button type="button" (click)="alternar('notas')" [attr.aria-expanded]="!fechadas().includes('notas')"><span class="seta" [class.fechada]="fechadas().includes('notas')">▾</span> Notas <small>{{ notas().length }}</small></button></h3>
          @if (!fechadas().includes('notas')) {
          @for (r of notas(); track r.bloco.id) {
            <div class="item" (click)="abrirNota(r.nota)">
              <div class="linha">
                <b>{{ r.nota.titulo }}</b>
                @if (r.bloco.label) {
                  <span class="sel">{{ r.bloco.label }}</span>
                }
                <button class="btn mini ghost fim" (click)="copiar(r.bloco); $event.stopPropagation()">Copiar</button>
              </div>
              <span class="previa">{{ previa(r.bloco) }}</span>
            </div>
          }
                  }
        </section>
      }
      @if (tarefas().length) {
        <section>
          <h3><button type="button" (click)="alternar('tarefas')" [attr.aria-expanded]="!fechadas().includes('tarefas')"><span class="seta" [class.fechada]="fechadas().includes('tarefas')">▾</span> Tarefas <small>{{ tarefas().length }}</small></button></h3>
          @if (!fechadas().includes('tarefas')) {
          @for (t of tarefas(); track t.id) {
            <div class="item" (click)="abrir('/tarefas', t.titulo)">
              <div class="linha">
                <b>{{ t.titulo }}</b>
                <span class="sel">{{ STATUS[t.status] }}</span>
                @if (t.numeroCard) {
                  <span class="sel">card #{{ t.numeroCard }}</span>
                }
              </div>
              @if (t.descricao) {
                <span class="previa">{{ t.descricao }}</span>
              }
            </div>
          }
                  }
        </section>
      }
      @if (cards().length) {
        <section>
          <h3><button type="button" (click)="alternar('cards')" [attr.aria-expanded]="!fechadas().includes('cards')"><span class="seta" [class.fechada]="fechadas().includes('cards')">▾</span> Cards <small>{{ cards().length }}</small></button></h3>
          @if (!fechadas().includes('cards')) {
          @for (c of cards(); track c.id) {
            <div class="item" (click)="abrirCard(c.numero, c.data)">
              <div class="linha">
                <b>#{{ c.numero }} {{ c.descricao }}</b>
                <span class="sel">{{ c.sistema }}</span>
                <span class="sel">{{ dataBr(c.data) }}</span>
              </div>
              @if (c.obs) {
                <span class="previa">{{ c.obs }}</span>
              }
            </div>
          }
                  }
        </section>
      }
      @if (ferramentas().length) {
        <section>
          <h3><button type="button" (click)="alternar('ferramentas')" [attr.aria-expanded]="!fechadas().includes('ferramentas')"><span class="seta" [class.fechada]="fechadas().includes('ferramentas')">▾</span> Ferramentas <small>{{ ferramentas().length }}</small></button></h3>
          @if (!fechadas().includes('ferramentas')) {
          @for (f of ferramentas(); track f.id) {
            <div class="item" (click)="irFerramenta(f.id)">
              <div class="linha">
                <b>{{ f.icone }} {{ f.nome }}</b>
                <span class="sel">{{ f.grupo }}</span>
              </div>
              <span class="previa">{{ f.desc }}</span>
            </div>
          }
                  }
        </section>
      }
      @if (receitas().length) {
        <section>
          <h3><button type="button" (click)="alternar('receitas')" [attr.aria-expanded]="!fechadas().includes('receitas')"><span class="seta" [class.fechada]="fechadas().includes('receitas')">▾</span> Receitas <small>{{ receitas().length }}</small></button></h3>
          @if (!fechadas().includes('receitas')) {
          @for (r of receitas(); track r.id) {
            <div class="item" (click)="irFerramenta('receitas')">
              <div class="linha">
                <b>⛓ {{ r.nome }}</b>
                <span class="sel">{{ r.passos.length }} passo(s)</span>
              </div>
            </div>
          }
                  }
        </section>
      }
    }
  `,
  styles: `
    :host {
      display: block;
      max-width: 860px;
      margin: 0 auto;
    }
    h2 {
      font-size: 16px;
      margin: 0 0 14px;
    }
    h3 {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--texto-2);
      margin: 18px 0 6px;
    }
    h3 button {
      all: unset;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    h3 button:hover {
      color: var(--texto);
    }
    .seta {
      display: inline-block;
      transition: transform 0.15s;
    }
    .seta.fechada {
      transform: rotate(-90deg);
    }
    h3 small {
      opacity: 0.7;
    }
    .vazio {
      color: var(--texto-2);
    }
    .item {
      padding: 8px 12px;
      border: 1px solid var(--borda);
      border-radius: 8px;
      background: var(--bg-elev);
      margin-bottom: 6px;
      cursor: pointer;
    }
    .item:hover {
      background: var(--acento-bg);
    }
    .linha {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .linha b {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .fim {
      margin-left: auto;
    }
    .sel {
      font-size: 11px;
      color: var(--texto-2);
      border: 1px solid var(--borda);
      border-radius: 999px;
      padding: 0 8px;
      white-space: nowrap;
    }
    .previa {
      display: block;
      font-family: var(--mono);
      font-size: 11.5px;
      color: var(--texto-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      margin-top: 2px;
    }
  `,
})
export class Busca {
  protected readonly ui = inject(Ui);
  private readonly store = inject(Store);
  private readonly cofre = inject(Cofre);
  private readonly router = inject(Router);
  protected readonly STATUS = STATUS;
  protected readonly fechadas = signal<string[]>(['notas', 'tarefas', 'cards', 'ferramentas', 'receitas']);

  alternar(k: string) {
    this.fechadas.update((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]));
  }
  protected readonly dataBr = dataBr;

  protected readonly termos = computed(() => chaveNome(this.ui.busca()).split(' ').filter(Boolean));
  private casa(texto: string) {
    const t = chaveNome(texto);
    return this.termos().every((x) => t.includes(x));
  }

  protected readonly notas = computed(() => {
    if (!this.termos().length) return [];
    return this.store
      .notas()
      .flatMap((nota) =>
        nota.blocos
          .filter((b) => b.conteudo.trim() && this.casa(`${nota.titulo} ${b.label} ${(nota.tags ?? []).join(' ')} ${b.secreto ? '' : b.conteudo}`))
          .map((bloco) => ({ nota, bloco })),
      )
      .slice(0, MAX);
  });

  protected readonly tarefas = computed(() =>
    this.termos().length
      ? this.store.tarefas().filter((t) => this.casa(`${t.titulo} ${t.descricao} ${t.numeroCard ?? ''} ${(t.tags ?? []).join(' ')}`)).slice(0, MAX)
      : [],
  );

  protected readonly cards = computed(() =>
    this.termos().length
      ? this.store.cards().filter((c) => this.casa(`${c.numero} ${c.descricao} ${c.sistema} ${c.linguagem} ${c.obs}`)).slice(0, MAX)
      : [],
  );

  protected readonly ferramentas = computed(() =>
    this.termos().length ? FERRAMENTAS.filter((f) => this.casa(`${f.nome} ${f.grupo} ${f.desc}`)) : [],
  );

  protected readonly receitas = computed(() => (this.termos().length ? this.store.receitas().filter((r) => this.casa(r.nome)) : []));

  protected readonly total = computed(() => this.notas().length + this.tarefas().length + this.cards().length + this.ferramentas().length + this.receitas().length);

  previa(b: Bloco) {
    if (b.secreto) return '••••••••';
    return b.conteudo.trim().split('\n')[0].replace(/\t/g, ' │ ');
  }

  copiar(b: Bloco) {
    const txt = this.cofre.ler(b);
    if (txt === null) {
      this.ui.avisar('Desbloqueie o cofre');
      return this.ui.painel.set('cofre');
    }
    if (copiarOuPreencher(this.ui, txt)) this.ui.avisar('Tem {{variáveis}}: abra a nota para preencher');
  }

  abrirNota(n: Nota) {
    this.router.navigate(['/notas'], { queryParams: { nota: n.id } });
  }

  abrir(rota: string, busca: string) {
    this.router.navigate([rota], { queryParams: { busca } });
  }

  abrirCard(numero: number, data: string) {
    this.router.navigate(['/cards'], { queryParams: { busca: numero, ano: +data.slice(0, 4) } });
  }

  irFerramenta(id: string) {
    this.router.navigate(['/ferramentas', id]);
  }
}
