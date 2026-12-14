import qrcode from 'qrcode-generator';

export interface Qr {
  d: string;
  tam: number;
}

// margem de 4 módulos, como pede o padrão
export function gerarQr(texto: string): Qr {
  const q = qrcode(0, 'M');
  q.addData(texto, 'Byte');
  q.make();
  const n = q.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) d += `M${k + 4},${r + 4}h1v1h-1z`;
  return { d, tam: n + 8 };
}

export const qrSvg = (q: Qr, px = 8) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${q.tam} ${q.tam}" width="${q.tam * px}" height="${q.tam * px}" shape-rendering="crispEdges"><rect width="${q.tam}" height="${q.tam}" fill="#fff"/><path d="${q.d}" fill="#000"/></svg>`;

export async function qrPng(q: Qr, lado = 600): Promise<Blob> {
  const px = Math.max(1, Math.floor(lado / q.tam));
  const img = new Image();
  const url = URL.createObjectURL(new Blob([qrSvg(q, px)], { type: 'image/svg+xml' }));
  try {
    await new Promise((ok, erro) => {
      img.onload = ok;
      img.onerror = erro;
      img.src = url;
    });
    const c = document.createElement('canvas');
    c.width = c.height = q.tam * px;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('png'))), 'image/png'));
  } finally {
    URL.revokeObjectURL(url);
  }
}
