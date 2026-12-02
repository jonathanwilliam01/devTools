# devTools

Notas copiáveis, registro de cards concluídos e tarefas. Dados ficam no `localStorage`, com espelho comprimido em cookies (até ~10 KB) e backup automático em pasta (Chrome/Edge/Vivaldi) pelo menu **Dados**.

Atalhos: `/` buscar, `n` novo, `1` `2` `3` trocar de tela, `Esc` fechar, `Ctrl+Enter` salvar, `?` ajuda.

```bash
npm install
npm start        # http://localhost:4200
npm run build    # dist/devtools/browser
```

Deploy na Vercel: importar o repositório; `vercel.json` já define build, saída e rewrite da SPA.

## Extensão de navegador

Gerador, Dados fake, JWT, Formatador, Comparar textos, CEP e Imagem → texto em popup (Chrome/Edge, Manifest V3), reaproveitando os componentes de `src/app/ferramentas`.

```bash
npm run build:ext   # dist/extensao
npm run zip:ext     # dist/devtools/browser/devtools-extensao.zip (versão do package.json)
```

`npm run build` já gera tudo; o botão **Extensão** do menu superior baixa o zip.

Chrome: `chrome://extensions` → Modo do desenvolvedor → Carregar sem compactação → pasta `dist/extensao`. O OCR roda offline (worker, core e modelos por/eng empacotados em `ocr/`); o CEP consulta o ViaCEP.
