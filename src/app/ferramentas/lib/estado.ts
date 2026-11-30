import { effect, signal, WritableSignal } from '@angular/core';

// última entrada de cada ferramenta: devtools:ft:<id>.<campo>
const PREFIXO = 'devtools:ft:';

export function lembrado<T>(chave: string, inicial: T): WritableSignal<T> {
  const k = PREFIXO + chave;
  let v = inicial;
  try {
    const s = localStorage.getItem(k);
    if (s !== null) v = JSON.parse(s);
  } catch {}
  const sinal = signal<T>(v);
  effect(() => {
    const x = sinal();
    try {
      if (x === inicial) localStorage.removeItem(k);
      else localStorage.setItem(k, JSON.stringify(x));
    } catch {}
  });
  return sinal;
}

export function preencher(id: string, campos: Record<string, unknown>) {
  try {
    for (const [c, v] of Object.entries(campos)) localStorage.setItem(`${PREFIXO}${id}.${c}`, JSON.stringify(v));
  } catch {}
}

export function limpar(id: string) {
  try {
    Object.keys(localStorage)
      .filter((k) => k.startsWith(`${PREFIXO}${id}.`))
      .forEach((k) => localStorage.removeItem(k));
  } catch {}
}

// últimas entradas de cada ferramenta (guardadas ao sair dela, limpar ou recarregar)
const HIST = 'devtools:fthist:';
const MAX_ENTRADAS = 10;
const MAX_BYTES = 200_000;

export interface Entrada {
  em: string;
  campos: Record<string, unknown>;
  previa: string;
}

export function camposDe(id: string) {
  const c: Record<string, unknown> = {};
  try {
    for (const k of Object.keys(localStorage))
      if (k.startsWith(`${PREFIXO}${id}.`)) c[k.slice(PREFIXO.length + id.length + 1)] = JSON.parse(localStorage.getItem(k)!);
  } catch {}
  return c;
}

export function lerEntradas(id: string): Entrada[] {
  try {
    return JSON.parse(localStorage.getItem(HIST + id) ?? '[]');
  } catch {
    return [];
  }
}

export function guardarEntrada(id: string) {
  const campos = camposDe(id);
  const textos = Object.values(campos).filter((v): v is string => typeof v === 'string' && !!v.trim());
  if (!textos.length) return;
  const json = JSON.stringify(campos);
  if (json.length > MAX_BYTES) return;
  const maior = textos.sort((a, b) => b.length - a.length)[0];
  const previa = maior.trim().split('\n')[0].slice(0, 80);
  const l = lerEntradas(id).filter((e) => JSON.stringify(e.campos) !== json);
  try {
    localStorage.setItem(HIST + id, JSON.stringify([{ em: new Date().toISOString(), campos, previa }, ...l].slice(0, MAX_ENTRADAS)));
  } catch {}
}
