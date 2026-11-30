// Compara dois scripts DDL do PostgreSQL (CREATE TABLE/INDEX, ALTER TABLE do pg_dump) e gera o ALTER de Antes → Depois
export interface Coluna {
  nome: string;
  tipo: string;
  nulo: boolean;
  padrao: string;
}

interface Tabela {
  nome: string;
  colunas: Map<string, Coluna>;
  pk: string[];
  sql: string;
}

interface Indice {
  nome: string;
  tabela: string;
  def: string;
  sql: string;
}

interface Esquema {
  tabelas: Map<string, Tabela>;
  indices: Map<string, Indice>;
}

export interface DifDdl {
  tipo: '+' | '-' | '~';
  tabela: string;
  alvo: 'tabela' | 'coluna' | 'índice' | 'chave primária';
  nome: string;
  antes?: string;
  depois?: string;
}

const RESERVADAS = /^(not|null|default|primary|references|constraint|unique|check|collate|generated)\b/i;

const semComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, ' ');

// separa por ; fora de aspas e de $$
function comandos(s: string) {
  const out: string[] = [];
  let atual = '';
  let aspas = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (aspas) {
      if (s.startsWith(aspas, i)) {
        atual += aspas;
        i += aspas.length - 1;
        aspas = '';
      } else atual += c;
      continue;
    }
    const dolar = s.slice(i).match(/^\$\w*\$/)?.[0];
    if (dolar) aspas = dolar;
    else if (c === "'" || c === '"') aspas = c;
    if (c === ';') {
      if (atual.trim()) out.push(atual.trim());
      atual = '';
    } else atual += dolar ?? c;
    if (dolar) i += dolar.length - 1;
  }
  if (atual.trim()) out.push(atual.trim());
  return out;
}

// separa por vírgula no nível de cima (fora de parênteses e aspas)
function itens(s: string) {
  const out: string[] = [];
  let nivel = 0;
  let aspas = '';
  let atual = '';
  for (const c of s) {
    if (aspas) {
      if (c === aspas) aspas = '';
    } else if (c === "'" || c === '"') aspas = c;
    else if (c === '(') nivel++;
    else if (c === ')') nivel--;
    else if (c === ',' && !nivel) {
      out.push(atual.trim());
      atual = '';
      continue;
    }
    atual += c;
  }
  if (atual.trim()) out.push(atual.trim());
  return out;
}

export const nomeObj = (s: string) =>
  s
    .trim()
    .split('.')
    .map((p) => (p.startsWith('"') ? p.slice(1, -1) : p.toLowerCase()))
    .filter((p, i, l) => !(l.length > 1 && i === 0 && p === 'public'))
    .join('.');

const ALIAS: [RegExp, string][] = [
  [/^int4$|^int$/, 'integer'],
  [/^int8$/, 'bigint'],
  [/^int2$/, 'smallint'],
  [/^serial4?$/, 'integer'],
  [/^bigserial$|^serial8$/, 'bigint'],
  [/^float8$/, 'double precision'],
  [/^float4$/, 'real'],
  [/^bool$/, 'boolean'],
  [/^varchar\b/, 'character varying'],
  [/^char\b(?! varying)/, 'character'],
  [/^bpchar\b/, 'character'],
  [/^decimal\b/, 'numeric'],
  [/^timestamptz$/, 'timestamp with time zone'],
  [/^timestamp$/, 'timestamp without time zone'],
  [/^timetz$/, 'time with time zone'],
  [/^time$/, 'time without time zone'],
];

export function normalizarTipo(t: string) {
  let x = t.toLowerCase().replace(/\s+/g, ' ').replace(/\s*\(\s*/g, '(').replace(/\s*,\s*/g, ',').replace(/\s*\)/g, ')').trim();
  for (const [r, v] of ALIAS) x = x.replace(r, v);
  return x;
}

// "nome tipo [constraints]" de uma linha do CREATE TABLE
function lerColuna(item: string, t: Tabela) {
  const m = item.match(/^("[^"]+"|[\w$]+)\s+([\s\S]+)$/);
  if (!m) return;
  const nome = nomeObj(m[1]);
  const resto = m[2];
  const palavras = resto.split(/\s+/);
  const tipo: string[] = [];
  let i = 0;
  for (; i < palavras.length && !RESERVADAS.test(palavras[i]); i++) tipo.push(palavras[i]);
  const restricoes = palavras.slice(i).join(' ');
  const padrao = restricoes.match(/\bdefault\s+([\s\S]+?)(?=\s+(?:not\s+null|null|primary\s+key|references|constraint|unique|check|collate|generated)\b|$)/i)?.[1]?.trim() ?? '';
  const pk = /\bprimary\s+key\b/i.test(restricoes);
  const serial = /^(big)?serial[248]?$/i.test(tipo[0] ?? '');
  if (pk) t.pk = [nome];
  t.colunas.set(nome, {
    nome,
    tipo: normalizarTipo(tipo.join(' ')),
    nulo: !/\bnot\s+null\b/i.test(restricoes) && !pk,
    padrao: serial ? `nextval('${t.nome}_${nome}_seq'::regclass)` : padrao,
  });
}

const listaCols = (s: string) => s.split(',').map(nomeObj);

export function lerDdl(sql: string): Esquema {
  const e: Esquema = { tabelas: new Map(), indices: new Map() };
  for (const cmd of comandos(semComentarios(sql))) {
    const c = cmd.replace(/\s+/g, ' ');
    let m = c.match(/^create\s+(?:(?:global|local)\s+)?(?:temp(?:orary)?\s+|unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?("[^"]+"(?:\."[^"]+")?|[\w$."]+)\s*\(([\s\S]*)\)[^)]*$/i);
    if (m) {
      const t: Tabela = { nome: nomeObj(m[1]), colunas: new Map(), pk: [], sql: cmd };
      for (const it of itens(m[2])) {
        const pk = it.match(/^(?:constraint\s+\S+\s+)?primary\s+key\s*\(([^)]+)\)/i);
        if (pk) t.pk = listaCols(pk[1]);
        else if (!/^(constraint|unique|foreign|check|exclude|like)\b/i.test(it)) lerColuna(it, t);
      }
      e.tabelas.set(t.nome, t);
      continue;
    }
    m = c.match(/^create\s+(unique\s+)?index\s+(?:concurrently\s+)?(?:if\s+not\s+exists\s+)?(\S+)\s+on\s+(?:only\s+)?(\S+)\s*([\s\S]*)$/i);
    if (m) {
      const nome = nomeObj(m[2]);
      const tabela = nomeObj(m[3]);
      e.indices.set(nome, { nome, tabela, def: `${m[1] ? 'unique ' : ''}${tabela} ${m[4].toLowerCase().replace(/\s+/g, ' ').replace(/"/g, '')}`.trim(), sql: cmd });
      continue;
    }
    m = c.match(/^alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(\S+)\s+([\s\S]+)$/i);
    if (m) {
      const t = e.tabelas.get(nomeObj(m[1]));
      if (!t) continue;
      for (const acao of itens(m[2])) {
        let a = acao.match(/^add\s+(?:constraint\s+\S+\s+)?primary\s+key\s*\(([^)]+)\)/i);
        if (a) {
          t.pk = listaCols(a[1]);
          t.pk.forEach((k) => t.colunas.get(k) && (t.colunas.get(k)!.nulo = false));
          continue;
        }
        a = acao.match(/^alter\s+(?:column\s+)?(\S+)\s+set\s+default\s+([\s\S]+)$/i);
        if (a && t.colunas.get(nomeObj(a[1]))) {
          t.colunas.get(nomeObj(a[1]))!.padrao = a[2].trim();
          continue;
        }
        a = acao.match(/^alter\s+(?:column\s+)?(\S+)\s+set\s+not\s+null/i);
        if (a && t.colunas.get(nomeObj(a[1]))) {
          t.colunas.get(nomeObj(a[1]))!.nulo = false;
          continue;
        }
        a = acao.match(/^add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?([\s\S]+)$/i);
        if (a && !/^(constraint|unique|foreign|check|primary)\b/i.test(a[1])) lerColuna(a[1], t);
      }
    }
  }
  return e;
}

// identificador com maiúscula ou símbolo volta a ter aspas
const q = (n: string) => n.split('.').map((p) => (/^[a-z_][a-z0-9_$]*$/.test(p) ? p : `"${p}"`)).join('.');
const defColuna = (c: Coluna) => `${q(c.nome)} ${c.tipo}${c.padrao ? ` DEFAULT ${c.padrao}` : ''}${c.nulo ? '' : ' NOT NULL'}`;
const normPadrao = (s: string) => s.toLowerCase().replace(/\s+/g, '').replace(/'public\./g, "'").replace(/::[\w ]+(\[\])?$/, '').replace(/^'(.*)'$/, '$1');

export function compararDdl(antes: string, depois: string) {
  const a = lerDdl(antes);
  const d = lerDdl(depois);
  const difs: DifDdl[] = [];
  const sql: string[] = [];
  for (const [nome, td] of d.tabelas) {
    const ta = a.tabelas.get(nome);
    if (!ta) {
      difs.push({ tipo: '+', tabela: nome, alvo: 'tabela', nome });
      sql.push(td.sql.replace(/^create\s+table\s+(?!if\s+not\s+exists)/i, 'CREATE TABLE IF NOT EXISTS ') + ';');
      continue;
    }
    for (const [cn, cd] of td.colunas) {
      const ca = ta.colunas.get(cn);
      if (!ca) {
        difs.push({ tipo: '+', tabela: nome, alvo: 'coluna', nome: cn, depois: defColuna(cd) });
        sql.push(`ALTER TABLE ${q(nome)} ADD COLUMN IF NOT EXISTS ${defColuna(cd)};`);
        continue;
      }
      if (ca.tipo !== cd.tipo) {
        difs.push({ tipo: '~', tabela: nome, alvo: 'coluna', nome: `${cn} (tipo)`, antes: ca.tipo, depois: cd.tipo });
        sql.push(`ALTER TABLE ${q(nome)} ALTER COLUMN ${q(cn)} TYPE ${cd.tipo} USING ${q(cn)}::${cd.tipo};`);
      }
      if (ca.nulo !== cd.nulo) {
        difs.push({ tipo: '~', tabela: nome, alvo: 'coluna', nome: `${cn} (nulo)`, antes: ca.nulo ? 'NULL' : 'NOT NULL', depois: cd.nulo ? 'NULL' : 'NOT NULL' });
        sql.push(`ALTER TABLE ${q(nome)} ALTER COLUMN ${q(cn)} ${cd.nulo ? 'DROP' : 'SET'} NOT NULL;`);
      }
      if (normPadrao(ca.padrao) !== normPadrao(cd.padrao)) {
        difs.push({ tipo: '~', tabela: nome, alvo: 'coluna', nome: `${cn} (default)`, antes: ca.padrao || '—', depois: cd.padrao || '—' });
        sql.push(`ALTER TABLE ${q(nome)} ALTER COLUMN ${q(cn)} ${cd.padrao ? `SET DEFAULT ${cd.padrao}` : 'DROP DEFAULT'};`);
      }
    }
    for (const cn of ta.colunas.keys())
      if (!td.colunas.has(cn)) {
        difs.push({ tipo: '-', tabela: nome, alvo: 'coluna', nome: cn, antes: defColuna(ta.colunas.get(cn)!) });
        sql.push(`-- ALTER TABLE ${q(nome)} DROP COLUMN IF EXISTS ${q(cn)};`);
      }
    if (ta.pk.join() !== td.pk.join()) {
      difs.push({ tipo: '~', tabela: nome, alvo: 'chave primária', nome: 'PK', antes: ta.pk.join(', ') || '—', depois: td.pk.join(', ') || '—' });
      sql.push(`-- chave primária de ${nome}: (${ta.pk.join(', ')}) → (${td.pk.join(', ')}); ajuste a constraint à mão`);
    }
  }
  for (const nome of a.tabelas.keys())
    if (!d.tabelas.has(nome)) {
      difs.push({ tipo: '-', tabela: nome, alvo: 'tabela', nome });
      sql.push(`-- DROP TABLE IF EXISTS ${q(nome)};`);
    }
  const criarIndice = (i: Indice) => i.sql.replace(/^create\s+(unique\s+)?index\s+(concurrently\s+)?(if\s+not\s+exists\s+)?/i, (_, u) => `CREATE ${u ? 'UNIQUE ' : ''}INDEX IF NOT EXISTS `) + ';';
  for (const [nome, id] of d.indices) {
    const ia = a.indices.get(nome);
    if (!ia) {
      difs.push({ tipo: '+', tabela: id.tabela, alvo: 'índice', nome });
      sql.push(criarIndice(id));
    } else if (ia.def !== id.def) {
      difs.push({ tipo: '~', tabela: id.tabela, alvo: 'índice', nome, antes: ia.sql, depois: id.sql });
      sql.push(`DROP INDEX IF EXISTS ${q(nome)};`, criarIndice(id));
    }
  }
  for (const [nome, ia] of a.indices)
    if (!d.indices.has(nome)) {
      difs.push({ tipo: '-', tabela: ia.tabela, alvo: 'índice', nome });
      sql.push(`DROP INDEX IF EXISTS ${q(nome)};`);
    }
  return {
    difs,
    tabelas: [a.tabelas.size, d.tabelas.size],
    script: sql.length ? ['BEGIN;', '', ...sql, '', 'COMMIT;'].join('\n') : '',
  };
}
