// checklist guardada como texto no conteúdo do bloco: "- [x] item" por linha
export interface Item {
  ok: boolean;
  t: string;
}

export function lerChecklist(s: string): Item[] {
  return s
    .replace(/\r/g, '')
    .split('\n')
    .filter((l) => l.trim())
    .map((l) => {
      const m = /^\s*(?:[-*]\s*)?\[([ xX])\]\s?(.*)$/.exec(l);
      return m ? { ok: m[1] !== ' ', t: m[2] } : { ok: false, t: l.trim() };
    });
}

export function paraChecklist(itens: Item[]) {
  return itens
    .filter((i) => i.t.trim())
    .map((i) => `- [${i.ok ? 'x' : ' '}] ${i.t.replace(/[\r\n]+/g, ' ').trim()}`)
    .join('\n');
}

// "- [x] a" vira "☑ a" para prévias
export const comMarcas = (s: string) => s.replace(/^- \[([ x])\] /gm, (_, c) => (c === 'x' ? '☑ ' : '☐ '));
