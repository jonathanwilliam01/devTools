import { Injectable, computed, inject, signal } from '@angular/core';
import { Ui } from './ui';

const CHAVE = 'devtools:movimentos';
const CHAVE_LIDO = 'devtools:movimentos-lido';
const MAX = 200;

export type TipoMov = 'criado' | 'excluido' | 'movido';

export interface Movimento {
  id: string;
  em: string; // ISO
  tipo: TipoMov;
  texto: string;
  rota: string;
}

// Histórico de movimentações de tarefas, notas e cards, mostrado no sino do topo
@Injectable({ providedIn: 'root' })
export class Registro {
  private readonly ui = inject(Ui);
  readonly itens = signal<Movimento[]>(ler<Movimento[]>(CHAVE, []));
  private readonly lidoAte = signal(ler<string>(CHAVE_LIDO, ''));
  readonly naoLidos = computed(() => this.itens().filter((m) => m.em > this.lidoAte()).length);

  registrar(tipo: TipoMov, texto: string, rota: string) {
    const m: Movimento = { id: crypto.randomUUID(), em: new Date().toISOString(), tipo, texto, rota };
    this.itens.update((l) => [m, ...l].slice(0, MAX));
    gravar(CHAVE, this.itens());
  }

  // log + aviso na tela
  avisar(tipo: TipoMov, texto: string, rota: string) {
    this.registrar(tipo, texto, rota);
    this.ui.avisar(texto, tipo === 'excluido' ? 'erro' : tipo === 'movido' ? 'info' : 'ok');
  }

  marcarLidas() {
    this.lidoAte.set(new Date().toISOString());
    gravar(CHAVE_LIDO, this.lidoAte());
  }

  limpar() {
    this.itens.set([]);
    gravar(CHAVE, []);
  }
}

function ler<T>(chave: string, padrao: T): T {
  try {
    const s = localStorage.getItem(chave);
    return s ? JSON.parse(s) : padrao;
  } catch {
    return padrao;
  }
}

function gravar(chave: string, v: unknown) {
  try {
    localStorage.setItem(chave, JSON.stringify(v));
  } catch {}
}
