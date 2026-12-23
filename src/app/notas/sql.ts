import { PALAVRAS } from '../ferramentas/lib/sqlfmt';
import type { Bloco } from '../models';

const FUNCOES = new Set('COUNT SUM AVG MIN MAX COALESCE NULLIF EXTRACT SUBSTRING TRIM UPPER LOWER ROUND ROW_NUMBER RANK DENSE_RANK CAST'.split(' '));

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const RE = /(\{\{\s*[\w.-]+\s*\}\})|(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^']|'')*'?)|(\b\d+(?:\.\d+)?\b)|((?<!:):[A-Za-z_]\w*)|([A-Za-z_][\w$]*)/g;

// html com spans por tipo de token; {{var}} e :param ficam marcados
export function realcarSql(sql: string) {
  let html = '';
  let pos = 0;
  for (const m of sql.matchAll(RE)) {
    html += esc(sql.slice(pos, m.index));
    pos = m.index! + m[0].length;
    const v = esc(m[0]);
    if (m[1] || m[5]) html += `<mark>${v}</mark>`;
    else if (m[2]) html += `<span class="sq-c">${v}</span>`;
    else if (m[3]) html += `<span class="sq-s">${v}</span>`;
    else if (m[4]) html += `<span class="sq-n">${v}</span>`;
    else {
      const u = m[0].toUpperCase();
      html += FUNCOES.has(u) ? `<span class="sq-f">${v}</span>` : PALAVRAS.has(u) ? `<span class="sq-k">${v}</span>` : v;
    }
  }
  return html + esc(sql.slice(pos));
}

const RE_JSON = /(\{\{\s*[\w.-]+\s*\}\})|("(?:\\.|[^"\\\n])*"(?=\s*:))|("(?:\\.|[^"\\\n])*")|(-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(\b(?:true|false|null)\b)/g;
const CLASSES_JSON = ['', '', 'sq-f', 'sq-s', 'sq-n', 'sq-k'];

export function realcarJson(json: string) {
  let html = '';
  let pos = 0;
  for (const m of json.matchAll(RE_JSON)) {
    const g = m.findIndex((x, i) => i && x !== undefined);
    const v = esc(m[0]);
    html += esc(json.slice(pos, m.index)) + (g === 1 ? `<mark>${v}</mark>` : `<span class="${CLASSES_JSON[g]}">${v}</span>`);
    pos = m.index! + m[0].length;
  }
  return html + esc(json.slice(pos));
}

const INICIO_SQL = /^(select\s[\s\S]*?(\bfrom\b|;)|insert\s+into\s|delete\s+from\s|update\s+[\w."]+(\s+(as\s+)?\w+)?\s+set\s+[\w."]+\s*=|with\s+(recursive\s+)?\w+[\s\S]*?\bas\s*\(|(create|alter|drop)\s+(or\s+replace\s+)?((temp|temporary|unique|materialized)\s+)?(table|view|index|function|trigger|sequence|schema|procedure|type)\s)/i;
const PREAMBULO = /^(\s+|--[^\n]*|\/\*[\s\S]*?\*\/|begin\s*;)+/i;

export const pareceSql = (t: string) => INICIO_SQL.test(t.replace(PREAMBULO, ''));

export function pareceJson(t: string) {
  if (!/^\s*[[{]/.test(t)) return false;
  try {
    JSON.parse(t);
    return true;
  } catch {
    return false;
  }
}

// marcação manual (true/false) vence a detecção
export function linguagem(b: Bloco): 'sql' | 'json' | null {
  if (b.tabela || b.checklist || b.linhas) return null;
  // sql false sem json é anterior à detecção: não conta como manual
  const sql = b.json === undefined && b.sql === false ? undefined : b.sql;
  if (b.json ?? (sql !== true && pareceJson(b.conteudo))) return 'json';
  return (sql ?? pareceSql(b.conteudo)) ? 'sql' : null;
}
