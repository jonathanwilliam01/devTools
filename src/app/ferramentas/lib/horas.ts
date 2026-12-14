// aceita 1:30, 01:30:00, 1h30, 1h, 45min, 90m, 1,5 (horas decimais); sinal - ou + na frente
export function lerDuracao(s: string): number | null {
  const t = s.trim().toLowerCase().replace(/\s+/g, '');
  const m = /^([+-]?)(.+)$/.exec(t);
  if (!m) return null;
  const sinal = m[1] === '-' ? -1 : 1;
  const v = m[2];
  let min: number | null = null;
  let r: RegExpExecArray | null;
  if ((r = /^(\d+):(\d{1,2})(?::(\d{1,2}))?$/.exec(v))) min = +r[1] * 60 + +r[2] + (r[3] ? +r[3] / 60 : 0);
  else if ((r = /^(?:(\d+)h)?(?:(\d+)(?:m|min)?)?$/.exec(v)) && (r[1] || r[2])) min = (r[1] ? +r[1] * 60 : 0) + (r[2] ? +r[2] : 0);
  else if ((r = /^(\d+(?:[.,]\d+)?)$/.exec(v))) min = parseFloat(r[1].replace(',', '.')) * 60;
  return min === null ? null : sinal * min;
}

// "08:30" -> minutos desde 00:00
export function lerHora(s: string): number | null {
  const r = /^(\d{1,2})(?::|h)?(\d{2})?$/.exec(s.trim().toLowerCase());
  if (!r || +r[1] > 24 || +(r[2] ?? 0) > 59) return null;
  return +r[1] * 60 + +(r[2] ?? 0);
}

export function fmtHoras(min: number): string {
  const neg = min < 0;
  const t = Math.round(Math.abs(min));
  return `${neg ? '-' : ''}${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export const decimal = (min: number) => (min / 60).toLocaleString('pt-BR', { maximumFractionDigits: 2 });

export interface Linha {
  texto: string;
  min: number | null;
}

export function somar(texto: string) {
  const linhas: Linha[] = texto
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => ({ texto: l.trim(), min: lerDuracao(l) }));
  return { linhas, total: linhas.reduce((a, l) => a + (l.min ?? 0), 0), erros: linhas.filter((l) => l.min === null).length };
}

export interface Dia {
  texto: string;
  min: number | null;
  erro: string;
}

// cada linha é um dia: horários em sequência (entrada saída entrada saída...); passou da meia-noite soma 24h
export function jornada(texto: string, meta: number) {
  const dias: Dia[] = texto
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l) => {
      const h = l.split(/[\s;,-]+/).filter(Boolean).map(lerHora);
      if (h.length < 2 || h.length % 2) return { texto: l.trim(), min: null, erro: 'use pares entrada/saída' };
      if (h.includes(null)) return { texto: l.trim(), min: null, erro: 'horário inválido' };
      let total = 0;
      for (let i = 0; i < h.length; i += 2) {
        const d = h[i + 1]! - h[i]!;
        total += d < 0 ? d + 1440 : d;
      }
      return { texto: l.trim(), min: total, erro: '' };
    });
  const ok = dias.filter((d) => d.min !== null);
  const total = ok.reduce((a, d) => a + d.min!, 0);
  return { dias, total, saldo: total - ok.length * meta, erros: dias.length - ok.length };
}
