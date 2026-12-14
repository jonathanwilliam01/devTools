const LATIM =
  'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'.split(' ');

const PT =
  'sistema cidade projeto serviço processo usuário cadastro registro consulta relatório pagamento documento prazo valor contribuinte município empresa nota fiscal imposto taxa guia boleto parcela cobrança sobre para com por entre durante conforme segundo quando também ainda mesmo cada outro novo antigo grande pequeno simples completo necessário disponível responsável público federal estadual anual mensal diário primeiro segundo último importante possível diferente específico geral principal seguinte anterior atual futuro permite garante exige mantém recebe envia gera atualiza valida confere calcula emite registra consulta altera remove inclui apresenta informa define resulta depende atende'.split(' ');

const aleatorio = (n: number) => Math.floor(Math.random() * n);
const maiuscula = (s: string) => s[0].toUpperCase() + s.slice(1);

export interface OpcoesLorem {
  tipo: 'paragrafos' | 'frases' | 'palavras';
  qtd: number;
  idioma: 'latim' | 'pt';
  inicio: boolean;
  html: boolean;
}

function palavras(n: number, base: string[]) {
  const l: string[] = [];
  while (l.length < n) l.push(base[aleatorio(base.length)]);
  return l;
}

// frase de 6 a 14 palavras, com vírgula no meio quando longa
function frase(base: string[]) {
  const p = palavras(6 + aleatorio(9), base);
  if (p.length > 9) p[3 + aleatorio(3)] += ',';
  return maiuscula(p.join(' ')).replace(/,$/, '') + '.';
}

export function lorem(o: OpcoesLorem): string {
  const base = o.idioma === 'latim' ? LATIM : PT;
  const qtd = Math.max(1, Math.min(o.qtd || 1, 500));
  const abertura = o.idioma === 'latim' ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.' : 'Este é um texto de exemplo para preencher o espaço do conteúdo.';
  if (o.tipo === 'palavras') {
    const l = palavras(qtd, base);
    if (o.inicio) {
      const ini = abertura.toLowerCase().replace(/[.,]/g, '').split(' ');
      l.splice(0, Math.min(qtd, ini.length), ...ini.slice(0, qtd));
    }
    return l.join(' ');
  }
  const frases = (n: number, primeira: boolean) => Array.from({ length: n }, (_, i) => (primeira && i === 0 ? abertura : frase(base)));
  if (o.tipo === 'frases') return frases(qtd, o.inicio).join(' ');
  const ps = Array.from({ length: qtd }, (_, i) => frases(3 + aleatorio(4), o.inicio && i === 0).join(' '));
  return o.html ? ps.map((p) => `<p>${p}</p>`).join('\n') : ps.join('\n\n');
}
