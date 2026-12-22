if (document.querySelector('meta[name="devtools-app"]')) {
  let t;
  const enviar = () => {
    try {
      const d = JSON.parse(localStorage.getItem('devtools:dados') || '{}');
      const notas = (d.notas || []).map((n) => ({
        id: n.id,
        titulo: n.titulo,
        tags: n.tags || [],
        blocos: (n.blocos || []).filter((b) => !b.secreto && b.conteudo && b.conteudo.trim()).map((b) => ({ label: b.label, conteudo: b.conteudo, linhas: !!b.linhas })),
      }));
      chrome.storage.local.set({ notas });
    } catch {}
  };
  enviar();
  addEventListener('devtools:salvo', () => {
    clearTimeout(t);
    t = setTimeout(enviar, 800);
  });
}
