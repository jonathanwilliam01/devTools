import { Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';

export type Atalho = 'novo' | 'esc';
export type TipoToast = 'ok' | 'erro' | 'aviso' | 'info';
export interface Toast {
  id: number;
  msg: string;
  tipo: TipoToast;
  saindo: boolean;
}

const MAX_TOASTS = 5;
const ERRO = /falha|inv[aá]lid|recusou|n[aã]o deixou|erro|exclu[ií]d|lixeira|removid/i;
const AVISO = /^(desbloqueie|nada|nenhum|nenhuma|informe|j[aá] existe|tem \{\{|conte[uú]do n[aã]o|arquivo n[aã]o)/i;
const INFO = /^(lendo|aberto|movido|atualizado|desfeito|escondida|de volta)/i;

export type Painel = 'dados' | 'cofre' | 'atalhos' | 'paleta' | 'compartilhar' | 'extensao' | null;

@Injectable({ providedIn: 'root' })
export class Ui {
  readonly toasts = signal<Toast[]>([]);
  private seq = 0;
  readonly atalhos = new Subject<Atalho>();
  readonly painel = signal<Painel>(null);
  // barra de pesquisa do topo
  readonly busca = signal('');
  readonly novidades = new Subject<void>();

  avisar(msg: string, tipo: TipoToast = ERRO.test(msg) ? 'erro' : AVISO.test(msg) ? 'aviso' : INFO.test(msg) ? 'info' : 'ok') {
    const id = ++this.seq;
    this.toasts.update((l) => [...l.filter((t) => !t.saindo), { id, msg, tipo, saindo: false }].slice(-MAX_TOASTS));
    setTimeout(() => this.fechar(id), tipo === 'erro' ? 4500 : 2600);
  }

  fechar(id: number) {
    if (!this.toasts().some((t) => t.id === id && !t.saindo)) return;
    this.toasts.update((l) => l.map((t) => (t.id === id ? { ...t, saindo: true } : t)));
    setTimeout(() => this.toasts.update((l) => l.filter((t) => t.id !== id)), 220);
  }

  async copiar(texto: string, msg = 'Copiado!') {
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = texto;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    this.avisar(msg);
  }

  baixar(nome: string, conteudo: string, tipo = 'application/json') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
    a.download = nome;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(a.href);
    }, 10000);
  }
}
