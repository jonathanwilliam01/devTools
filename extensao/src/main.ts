import { bootstrapApplication } from '@angular/platform-browser';
import { provideBrowserGlobalErrorListeners } from '@angular/core';
import { opcoesOcr } from '../../src/app/ferramentas/lib/ocr';
import { imagemPendente } from '../../src/app/compartilhado';
import { Ui } from '../../src/app/ui';
import { App } from './app';

const url = (p: string) => chrome.runtime.getURL(p);
Object.assign(opcoesOcr, {
  workerPath: url('ocr/worker.min.js'),
  corePath: url('ocr/tesseract-core-simd-lstm.wasm.js'),
  langPath: url('ocr'),
  workerBlobURL: false,
});

if (location.search.includes('aba=')) document.body.classList.add('ext-aba');

const escuro = matchMedia('(prefers-color-scheme: dark)');
const tema = () => (document.documentElement.dataset['theme'] = escuro.matches ? 'dark' : 'light');
tema();
escuro.addEventListener('change', tema);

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

imagemDoMenu()
  .then(async (aviso) => {
    const app = await bootstrapApplication(App, { providers: [provideBrowserGlobalErrorListeners()] });
    if (aviso) {
      const ui = app.injector.get(Ui);
      ui.toast.set(aviso);
      setTimeout(() => ui.toast.set(''), 10000);
    }
  })
  .catch((e) => console.error(e));
