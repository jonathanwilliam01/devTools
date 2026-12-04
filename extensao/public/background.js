chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'ocr', title: 'Imagem → texto (devTools)', contexts: ['image'] });
    chrome.contextMenus.create({ id: 'sel', title: 'Abrir seleção no devTools', contexts: ['selection'] });
  });
});

const RESTRITA = /^(chrome|edge|about|devtools|view-source|chrome-extension):|^https:\/\/(chrome\.google\.com\/webstore|chromewebstore\.google\.com)/;

async function paraDataUrl(b) {
  const bytes = new Uint8Array(await b.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${b.type};base64,${btoa(bin)}`;
}

async function daExtensao(url) {
  const r = await fetch(url, { credentials: 'include' });
  const b = await r.blob();
  if (!r.ok || !b.type.startsWith('image/')) throw new Error(`HTTP ${r.status} ${b.type || 'sem tipo'}`);
  return b;
}

async function daPagina(tabId, url) {
  const [r] = await chrome.scripting.executeScript({
    target: { tabId },
    args: [url],
    func: async (u) => {
      try {
        const res = await fetch(u, { credentials: 'include' });
        const b = await res.blob();
        if (!res.ok || !b.type.startsWith('image/')) return { erro: `HTTP ${res.status} ${b.type}` };
        const dados = await new Promise((ok) => {
          const f = new FileReader();
          f.onload = () => ok(f.result);
          f.readAsDataURL(b);
        });
        return { dados };
      } catch (e) {
        return { erro: String(e) };
      }
    },
  });
  if (!r?.result?.dados) throw new Error(r?.result?.erro ?? 'sem retorno');
  return r.result.dados;
}

function mostrar(url) {
  return new Promise((ok) => {
    document.getElementById('devtools-captura')?.remove();
    const img = new Image();
    img.id = 'devtools-captura';
    img.onload = img.onerror = async () => {
      const iw = document.documentElement.clientWidth;
      const ih = document.documentElement.clientHeight;
      if (!img.naturalWidth) return ok(null);
      const f = Math.min(1, iw / img.naturalWidth, ih / img.naturalHeight);
      const w = Math.floor(img.naturalWidth * f);
      const h = Math.floor(img.naturalHeight * f);
      img.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:2147483647;background:#fff`;
      document.documentElement.append(img);
      await img.decode().catch(() => {});
      await new Promise((r) => setTimeout(r, 150));
      ok({ w, h, iw });
    };
    img.src = url;
  });
}

function esconder() {
  document.getElementById('devtools-captura')?.remove();
}

async function capturar(tab, url) {
  const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: mostrar, args: [url] });
  try {
    const m = r?.result;
    if (!m) throw new Error('imagem não carregou na página');
    const foto = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
    const bmp = await createImageBitmap(await (await fetch(foto)).blob());
    const k = bmp.width / m.iw;
    const c = new OffscreenCanvas(Math.round(m.w * k), Math.round(m.h * k));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height, 0, 0, c.width, c.height);
    return await paraDataUrl(await c.convertToBlob({ type: 'image/png' }));
  } finally {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: esconder }).catch(() => {});
  }
}

async function baixar(url, tab) {
  const erros = [];
  const restrita = !tab?.id || !tab.url || RESTRITA.test(tab.url);
  if (!url.startsWith('blob:')) {
    try {
      return { imagem: await paraDataUrl(await daExtensao(url)) };
    } catch (e) {
      erros.push(`extensão: ${e.message}`);
    }
  }
  if (!restrita) {
    try {
      return { imagem: await daPagina(tab.id, url) };
    } catch (e) {
      erros.push(`página: ${e.message}`);
    }
    try {
      return { imagem: await capturar(tab, url) };
    } catch (e) {
      erros.push(`captura: ${e.message}`);
    }
  }
  console.warn('devTools OCR:', erros.join(' | '));
  const motivo = restrita ? 'o navegador não deixa ler esta página' : 'o site bloqueou o download';
  return { imagem: url, erro: `${motivo}. Salve a imagem e envie pelo botão` };
}

async function abrir(aba) {
  chrome.windows.create({ url: chrome.runtime.getURL(`index.html?aba=${aba}`), type: 'popup', width: 1200, height: 800 });
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'sel' && info.selectionText) {
    await chrome.storage.session.set({ selecao: info.selectionText });
    return abrir('auto');
  }
  if (info.menuItemId !== 'ocr' || !info.srcUrl) return;
  const dados = await baixar(info.srcUrl, tab);
  await chrome.storage.session.set(dados);
  abrir('ocr');
});
