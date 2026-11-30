export interface Parametro {
  modulo: string;
  parametro: string;
  tamanho: string;
  tipo: string;
  valor: string;
  descricao: string;
  descricaoCompleta: string;
}

export const CAMPOS_PARAMETRO: (keyof Parametro)[] = ['modulo', 'parametro', 'tamanho', 'tipo', 'valor', 'descricao', 'descricaoCompleta'];

const str = (s: string) => `'${s.replace(/'/g, "''")}'`;
const ouNull = (s: string) => (s.trim() ? str(s.trim()) : 'NULL');

// INSERT idempotente em aac_parametros (modelo padrão: demais colunas fixas)
export function sqlParametro(p: Parametro) {
  const modulo = str(p.modulo.trim().toUpperCase());
  const param = str(p.parametro.trim().toUpperCase());
  const tamanho = /^\d+$/.test(p.tamanho.trim()) ? p.tamanho.trim() : 'NULL';
  return `INSERT INTO aac_parametros
    (modulo, parametro, tamanho, tipo, valor, descricao, decimais, validacao, items, visivel, competencia, mascara, descricao_completa)
SELECT ${modulo}, ${param}, ${tamanho}, ${ouNull(p.tipo.toUpperCase())}, ${ouNull(p.valor)},
       ${ouNull(p.descricao)},
       NULL, NULL, NULL, 'S', '', NULL,
       ${ouNull(p.descricaoCompleta)}
WHERE NOT EXISTS (
    SELECT 1 FROM aac_parametros
    WHERE modulo = ${modulo} AND parametro = ${param}
);`;
}

// linhas TSV (do Excel) ou ; na ordem de CAMPOS_PARAMETRO; cabeçalho é ignorado
export function lerLoteParametros(texto: string): Parametro[] {
  const linhas = texto.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const sep = linhas.some((l) => l.includes('\t')) ? '\t' : ';';
  return linhas
    .map((l) => l.split(sep).map((c) => c.trim().replace(/^"(.*)"$/, '$1')))
    .filter((c) => c[0] && c[1] && !/^modulo$/i.test(c[0]))
    .map((c) => Object.fromEntries(CAMPOS_PARAMETRO.map((k, i) => [k, c[i] ?? ''])) as unknown as Parametro);
}
