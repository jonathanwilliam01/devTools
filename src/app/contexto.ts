// ?atalhos_embras: devTools embutido no Atalhos Embras, sem histórico de cards.
// Lido uma vez no carregamento (a URL pode mudar na navegação) e lembrado na sessão da aba.
const CHAVE = 'devtools:atalhos-embras';

function detectar() {
  try {
    if (new URL(location.href).searchParams.has('atalhos_embras')) {
      sessionStorage.setItem(CHAVE, '1');
      return true;
    }
    return sessionStorage.getItem(CHAVE) === '1';
  } catch {
    return false;
  }
}

export const ATALHOS_EMBRAS = detectar();
