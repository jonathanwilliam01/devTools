import { bootstrapApplication } from '@angular/platform-browser';
import { provideBrowserGlobalErrorListeners } from '@angular/core';
import { opcoesOcr } from '../../src/app/ferramentas/lib/ocr';
import { imagemPendente } from '../../src/app/compartilhado';
import { Ui } from '../../src/app/ui';
import { detectar } from '../../src/app/ferramentas/lib/detectar';
import { guardarEntrada, preencher } from '../../src/app/ferramentas/lib/estado';
import { ABAS, App, aplicarTema } from './app';

const url = (p: string) => chrome.runtime.getURL(p);
Object.assign(opcoesOcr, {
  workerPath: url('ocr/worker.min.js'),
  corePath: url('ocr/tesseract-core-simd-lstm.wasm.js'),
  langPath: url('ocr'),
  workerBlobURL: false,
});

const CHAVE_ABA = 'devtools:ext:aba';

// texto vindo do menu de contexto, da seleção da página ou da área de transferência
async function selecao() {
  try {
    const [t] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!t?.id) return '';
    const [r] = await chrome.scripting.executeScript({ target: { tabId: t.id }, func: () => getSelection()?.toString() ?? '' });
    return r?.result?.trim() ?? '';
  } catch {
    return '';
  }
}

async function area() {
  try {
    return (await navigator.clipboard.readText()).trim();
  } catch {
    return '';
  }
}

function destino(texto: string) {
  const d = detectar(texto);
  return d && ABAS.some((a) => a.id === d.id) ? d : null;
}

function encaminhar(id: string, campos: Record<string, unknown>) {
  guardarEntrada(id);
  preencher(id, campos);
}

async function entradaDeTexto() {
  const params = new URLSearchParams(location.search);
  if (params.get('aba') === 'auto') {
    const sessao = chrome.storage?.session;
    const { selecao: texto } = (await sessao?.get(['selecao'])) ?? {};
    await sessao?.remove(['selecao']);
    const d = texto ? destino(texto) : null;
    if (d) encaminhar(d.id, d.campos);
    else if (texto) encaminhar('formatador', { texto });
    history.replaceState(null, '', `?aba=${d?.id ?? 'formatador'}`);
  } else if (!location.search) {
    const texto = (await selecao()) || (await area());
    if (!texto || texto === localStorage.getItem('devtools:ext:ultimo')) return;
    localStorage.setItem('devtools:ext:ultimo', texto);
    const d = destino(texto);
    if (!d) return;
    encaminhar(d.id, d.campos);
    localStorage.setItem(CHAVE_ABA, d.id);
  }
}

aplicarTema();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema);

// imagem enviada pelo menu de contexto (background.js); devolve o aviso de erro, se houver
async function imagemDoMenu() {
  const sessao = chrome.storage?.session;
  if (!sessao) return '';
  try {
    const { imagem, erro } = await sessao.get(['imagem', 'erro']);
    if (!imagem) return '';
    await sessao.remove(['imagem', 'erro']);
    if (!location.search.includes('aba=')) localStorage.setItem('devtools:ext:aba', 'ocr');
    if (erro) return `Falha ao baixar a imagem (${erro})`;
    try {
      imagemPendente.set(await (await fetch(imagem)).blob());
    } catch (e) {
      return `Não deu para baixar a imagem (${erro ?? e})`;
    }
    return '';
  } catch (e) {
    return `Erro ao receber a imagem: ${e}`;
  }
}

entradaDeTexto()
  .catch(() => {})
  .then(() => {
    if (location.search.includes('aba=')) document.body.classList.add('ext-aba');
    return imagemDoMenu();
  })
  .then(async (aviso) => {
    const app = await bootstrapApplication(App, { providers: [provideBrowserGlobalErrorListeners()] });
    if (aviso) {
      const ui = app.injector.get(Ui);
      ui.toast.set(aviso);
      setTimeout(() => ui.toast.set(''), 10000);
    }
  })
  .catch((e) => console.error(e));
