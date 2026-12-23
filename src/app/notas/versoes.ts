import { Bloco, Nota } from '../models';
import { idbGet, idbSet } from '../persist';
import { lerChecklist } from './checklist';
import { linguagem } from './sql';
import { lerTsv } from './tabela';

// versões anteriores de cada nota ficam no IndexedDB (fora do localStorage, cookies e backup)
export interface Versao {
  em: string; // ISO de quando foi substituída
  nota: Nota;
}

const MAX = 30;
const chave = (id: string) => 'versoes:' + id;

const conteudo = (n: Nota) => JSON.stringify([n.titulo, n.blocos, n.tags ?? [], n.cor]);
export const mudouConteudo = (a: Nota, b: Nota) => conteudo(a) !== conteudo(b);

export async function lerVersoes(id: string): Promise<Versao[]> {
  return (await idbGet<Versao[]>(chave(id)).catch(() => undefined)) ?? [];
}

export async function guardarVersao(n: Nota) {
  const l = await lerVersoes(n.id);
  await idbSet(chave(n.id), [{ em: new Date().toISOString(), nota: n }, ...l].slice(0, MAX)).catch(() => {});
}

// o que mudou da versão para a nota atual, em poucas palavras
export function resumoMudanca(v: Nota, atual: Nota) {
  const r: string[] = [];
  if (v.titulo !== atual.titulo) r.push('título');
  const ids = new Set(atual.blocos.map((b) => b.id));
  const antes = new Map(v.blocos.map((b) => [b.id, b]));
  const nome = (b: Bloco, i: number) => b.label || (b.tabela ? 'tabela' : b.checklist ? 'checklist' : `bloco ${i + 1}`);
  atual.blocos.forEach((b, i) => {
    const a = antes.get(b.id);
    if (!a) r.push(`+${nome(b, i)}`);
    else if (a.conteudo !== b.conteudo || a.label !== b.label) r.push(nome(b, i));
  });
  v.blocos.forEach((b, i) => !ids.has(b.id) && r.push(`−${nome(b, i)}`));
  if (JSON.stringify(v.tags ?? []) !== JSON.stringify(atual.tags ?? [])) r.push('tags');
  if (v.cor !== atual.cor) r.push('cor');
  return r.join(', ') || 'sem diferença';
}

// secreto: null = não incluir; senão o texto aberto
type Ler = (b: Bloco) => string | null;

export function notaMarkdown(n: Nota, ler: Ler) {
  const out = [`# ${n.titulo}`];
  if (n.tags?.length) out.push('', n.tags.map((t) => `\`${t}\``).join(' '));
  for (const b of n.blocos) {
    const txt = ler(b);
    if (txt === null) continue;
    out.push('');
    if (b.label) out.push(`## ${b.label}`, '');
    const lang = linguagem({ ...b, conteudo: txt });
    if (b.tabela) {
      const g = lerTsv(txt).map((l) => l.map((c) => c.replace(/\|/g, '\\|')));
      out.push(`| ${g[0].join(' | ')} |`, `|${g[0].map(() => ' --- ').join('|')}|`, ...g.slice(1).map((l) => `| ${l.join(' | ')} |`));
    } else if (lang) out.push('```' + lang, txt, '```');
    else if (b.checklist) out.push(...lerChecklist(txt).map((i, k) => `${k + 1}. [${i.ok ? 'x' : ' '}] ${i.t}`));
    else out.push(txt);
  }
  return out.join('\n') + '\n';
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function notaHtml(n: Nota, ler: Ler, md: (s: string) => string) {
  const blocos = n.blocos
    .map((b) => {
      const txt = ler(b);
      if (txt === null) return '';
      const corpo = b.tabela
        ? `<table>${lerTsv(txt).map((l, i) => `<tr>${l.map((c) => `<${i ? 'td' : 'th'}>${esc(c)}</${i ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table>`
        : b.checklist
          ? `<ul style="list-style:none;padding:0">${lerChecklist(txt).map((i) => `<li>${i.ok ? '☑' : '☐'} ${esc(i.t)}</li>`).join('')}</ul>`
          : linguagem({ ...b, conteudo: txt })
            ? `<pre>${esc(txt)}</pre>`
            : `<div class="md">${md(txt)}</div>`;
      return `${b.label ? `<h2>${esc(b.label)}</h2>` : ''}${corpo}`;
    })
    .join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(n.titulo)}</title><style>
body{font:13px/1.5 system-ui,sans-serif;color:#111;margin:24px}h1{font-size:20px;margin:0 0 4px}h2{font-size:14px;margin:18px 0 6px;color:#444}
.tags{color:#666;font-size:11px}pre{background:#f4f4f4;padding:8px;border-radius:4px;white-space:pre-wrap;font:12px ui-monospace,Consolas,monospace}
table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:3px 8px;text-align:left}th{background:#eee}code{background:#f0f0f0;padding:0 3px}
</style></head><body><h1>${esc(n.titulo)}</h1>${n.tags?.length ? `<div class="tags">${n.tags.map(esc).join(' · ')}</div>` : ''}${blocos}</body></html>`;
}

// imprime num iframe escondido (funciona dentro do git-calm, sem pop-up); "Salvar como PDF" no diálogo
export function imprimir(html: string) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.appendChild(f);
  const d = f.contentDocument!;
  d.open();
  d.write(html);
  d.close();
  setTimeout(() => {
    f.contentWindow!.focus();
    f.contentWindow!.print();
    setTimeout(() => f.remove(), 1000);
  }, 100);
}
