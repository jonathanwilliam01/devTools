import { Component, computed, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Store } from '../store';
import { Ui } from '../ui';
import { Cofre } from '../cofre';
import { Bloco, Card, Nota, Receita, Tarefa, chaveNome } from '../models';
import { preencher } from '../ferramentas/lib/estado';
import { FERRAMENTAS, Ferramenta } from '../ferramentas/catalogo';
import { comMarcas } from '../notas/checklist';
import { Preencher, copiarOuPreencher } from '../notas/preencher';

interface Item {
  nota: Nota;
  bloco: Bloco;
  nome: string;
  busca: string;
}

type Linha = { receita?: Receita; ferramenta?: Ferramenta; tarefa?: Tarefa; card?: Card; it?: Item };

// Ctrl+K: acha um bloco de qualquer nota pelo título/rótulo e copia; receita aplica no texto copiado; ferramenta abre
@Component({
  selector: 'app-paleta',
  imports: [FormsModule, Preencher],
  template: `
    @if (preencher(); as p) {
      <app-preencher [texto]="p" (fechar)="fechar.emit()" />
    } @else {
      <div class="overlay topo" (mousedown)="$event.target === $event.currentTarget ? fechar.emit() : null">
        <div class="dialogo paleta" (click)="$event.stopPropagation()">
          <input
            class="busca"
            placeholder="Nota, receita, ferramenta, tarefa ou card... (↑↓ escolhe, Enter usa, Shift+Enter abre)"
            [ngModel]="q()"
            (ngModelChange)="q.set($event); sel.set(0)"
            (keydown)="tecla($event)"
            autofocus
          />
          <ul>
            @for (l of linhas(); track l.receita?.id ?? l.ferramenta?.id ?? l.tarefa?.id ?? l.card?.id ?? l.it!.bloco.id; let i = $index) {
              <li [class.on]="i === sel()" (mouseenter)="sel.set(i)" (click)="escolher(l, false)" [attr.data-i]="i">
                @if (l.receita; as r) {
                  <span class="nome">⛓ {{ r.nome }}</span>
                  <span class="nota">receita</span>
                  <span class="previa">aplica no texto copiado: {{ r.passos.length }} passo(s)</span>
                } @else if (l.ferramenta; as f) {
                  <span class="nome">{{ f.icone }} {{ f.nome }}</span>
                  <span class="nota">ferramenta · {{ f.grupo }}</span>
                  <span class="previa">{{ f.desc }}</span>
                } @else if (l.tarefa; as t) {
                  <span class="nome">☑ {{ t.titulo }}</span>
                  <span class="nota">tarefa · {{ t.status }}</span>
                  <span class="previa">{{ t.descricao || (t.numeroCard ? 'card #' + t.numeroCard : '') }}</span>
                } @else if (l.card; as c) {
                  <span class="nome">▤ #{{ c.numero }} {{ c.descricao }}</span>
                  <span class="nota">card · {{ c.data }}</span>
                  <span class="previa">{{ c.sistema }}{{ c.obs ? ' · ' + c.obs : '' }}</span>
                } @else if (l.it; as it) {
                  <span class="nome">{{ it.nome }}</span>
                  <span class="nota">{{ it.nota.titulo }}</span>
                  <span class="previa">{{ previa(it.bloco) }}</span>
                }
              </li>
            } @empty {
              <li class="vazio">Nenhum bloco encontrado.</li>
            }
          </ul>
        </div>
      </div>
    }
  `,
  styles: `
    .overlay.topo {
      place-items: start center;
      padding-top: 12vh;
    }
    .paleta {
      width: min(620px, 100%);
      padding: 10px;
      gap: 8px;
    }
    .busca {
      font-size: 15px;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
      max-height: 55vh;
      overflow: auto;
    }
    li {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0 10px;
      padding: 6px 10px;
      border-radius: 8px;
      cursor: pointer;
    }
    li.on {
      background: var(--acento-bg);
    }
    .nome {
      font-weight: 500;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .nota {
      font-size: 11px;
      color: var(--texto-2);
    }
    .previa {
      grid-column: 1 / -1;
      font-family: var(--mono);
      font-size: 11.5px;
      color: var(--texto-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vazio {
      color: var(--texto-2);
      cursor: default;
    }
  `,
})
export class Paleta {
  private readonly store = inject(Store);
  private readonly ui = inject(Ui);
  private readonly cofre = inject(Cofre);
  private readonly router = inject(Router);
  readonly fechar = output();
  protected readonly q = signal('');
  protected readonly sel = signal(0);
  protected readonly preencher = signal<string | null>(null);

  private readonly todos = computed<Item[]>(() =>
    this.store.notas().flatMap((nota) =>
      nota.blocos
        .filter((b) => b.conteudo.trim())
        .map((bloco) => {
          const nome = bloco.label || (bloco.secreto ? '(secreto)' : bloco.conteudo.trim().split('\n')[0].slice(0, 80));
          return { nota, bloco, nome, busca: chaveNome(`${nota.titulo} ${bloco.label} ${(nota.tags ?? []).join(' ')} ${bloco.secreto ? '' : bloco.conteudo}`) };
        }),
    ),
  );

  // todas as palavras precisam aparecer; rótulo e título contam antes do conteúdo
  protected readonly itens = computed(() => {
    const termos = chaveNome(this.q()).split(' ').filter(Boolean);
    const l = this.todos().filter((it) => termos.every((t) => it.busca.includes(t)));
    const peso = (it: Item) => termos.filter((t) => chaveNome(`${it.bloco.label} ${it.nota.titulo}`).includes(t)).length;
    return termos.length ? l.sort((a, b) => peso(b) - peso(a)).slice(0, 50) : l.slice(0, 50);
  });

  private readonly receitas = computed(() => {
    const termos = chaveNome(this.q()).split(' ').filter(Boolean);
    return this.store.receitas().filter((r) => termos.every((t) => chaveNome(r.nome + ' receita').includes(t)));
  });

  // nome, grupo e descrição; inclui as escondidas do menu; nome pesa mais
  private readonly ferramentas = computed(() => {
    const termos = chaveNome(this.q()).split(' ').filter(Boolean);
    const nome = (f: Ferramenta) => termos.filter((t) => chaveNome(`${f.nome} ${f.grupo}`).includes(t)).length;
    return FERRAMENTAS.filter((f) => termos.every((t) => chaveNome(`${f.nome} ${f.grupo} ${f.desc} ferramenta`).includes(t)))
      .sort((a, b) => nome(b) - nome(a))
      .slice(0, 5);
  });

  // sem busca: favoritas primeiro
  private readonly favoritas = computed(() =>
    (this.store.config().favoritas ?? []).map((id) => FERRAMENTAS.find((f) => f.id === id)).filter((f): f is Ferramenta => !!f),
  );

  private readonly tarefas = computed(() => {
    const termos = chaveNome(this.q()).split(' ').filter(Boolean);
    return this.store
      .tarefas()
      .filter((t) => termos.every((x) => chaveNome(`${t.titulo} ${t.descricao} ${t.numeroCard ?? ''} ${(t.tags ?? []).join(' ')} tarefa`).includes(x)))
      .slice(0, 5);
  });

  private readonly cards = computed(() => {
    const termos = chaveNome(this.q()).split(' ').filter(Boolean);
    return this.store
      .cards()
      .filter((c) => termos.every((x) => chaveNome(`${c.numero} ${c.descricao} ${c.sistema} ${c.obs} card`).includes(x)))
      .slice(0, 5);
  });

  // receitas, ferramentas, tarefas e cards só aparecem com busca, para não esconder as notas; sem busca, só favoritas
  protected readonly linhas = computed<Linha[]>(() => {
    const busca = !!this.q().trim();
    return [
      ...(busca ? this.receitas().map((receita) => ({ receita })) : this.favoritas().map((ferramenta) => ({ ferramenta }))),
      ...(busca ? this.ferramentas().map((ferramenta) => ({ ferramenta })) : []),
      ...(busca ? this.tarefas().map((tarefa) => ({ tarefa })) : []),
      ...(busca ? this.cards().map((card) => ({ card })) : []),
      ...this.itens().map((it) => ({ it })),
    ];
  });

  previa(b: Bloco) {
    if (b.secreto) return '••••••••';
    if (b.tabela) return b.conteudo.split('\n')[0].replace(/\t/g, ' │ ');
    if (b.checklist) return comMarcas(b.conteudo.split('\n')[0]);
    return b.label ? b.conteudo.trim().split('\n')[0] : b.conteudo.trim().split('\n').slice(1, 2).join('');
  }

  tecla(e: KeyboardEvent) {
    const n = this.linhas().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      this.sel.update((i) => (n ? (i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n : 0));
      setTimeout(() => document.querySelector(`.paleta [data-i="${this.sel()}"]`)?.scrollIntoView({ block: 'nearest' }));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const l = this.linhas()[this.sel()];
      if (l) this.escolher(l, e.shiftKey);
    }
  }

  escolher(l: Linha, abrir: boolean) {
    if (l.receita) return abrir ? this.abrirReceita(l.receita) : this.aplicar(l.receita);
    if (l.ferramenta) {
      this.fechar.emit();
      return this.router.navigate(['/ferramentas', l.ferramenta.id]);
    }
    if (l.tarefa) {
      this.fechar.emit();
      return this.router.navigate(['/tarefas'], { queryParams: { busca: l.tarefa.titulo } });
    }
    if (l.card) {
      this.fechar.emit();
      return this.router.navigate(['/cards'], { queryParams: { busca: l.card.numero, ano: +l.card.data.slice(0, 4) } });
    }
    if (!l.it) return;
    if (!abrir) return this.copiar(l.it);
    this.fechar.emit();
    this.router.navigate(['/notas'], { queryParams: { nota: l.it.nota.id } });
  }

  private abrirReceita(r: Receita, entrada?: string) {
    preencher('receitas', { sel: r.id, ...(entrada !== undefined && { entrada }) });
    this.fechar.emit();
    this.router.navigate(['/ferramentas', 'receitas'], { queryParams: { t: Date.now() } });
  }

  async aplicar(r: Receita) {
    let texto = '';
    try {
      texto = await navigator.clipboard.readText();
    } catch {}
    if (!texto.trim()) {
      this.ui.avisar('Nada copiado (ou leitura bloqueada): cole na entrada');
      return this.abrirReceita(r);
    }
    const { executar } = await import('../ferramentas/lib/receitas');
    const res = executar(texto, r.passos);
    if (res.erro) {
      this.ui.avisar(res.erro, 'erro');
      return this.abrirReceita(r, texto);
    }
    await this.ui.copiar(res.saida, `${r.nome}: resultado copiado`);
    this.fechar.emit();
  }

  copiar(it: Item) {
    const txt = this.cofre.ler(it.bloco);
    if (txt === null) {
      this.ui.avisar('Desbloqueie o cofre');
      return this.ui.painel.set('cofre');
    }
    if (copiarOuPreencher(this.ui, txt)) this.preencher.set(txt);
    else this.fechar.emit();
  }
}
