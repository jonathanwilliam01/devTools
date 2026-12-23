// Patch notes: cada versão nova entra no topo; a janela abre uma vez por versão
export type TipoNovidade = 'novidade' | 'melhoria' | 'correcao';

export interface Versao {
  versao: string;
  data: string; // yyyy-mm-dd
  itens: { tipo: TipoNovidade; texto: string }[];
}

export const NOVIDADES: Versao[] = [
  {
    versao: '1.0.46',
    data: '2026-12-23',
    itens: [
      { tipo: 'melhoria', texto: 'Notas com bloco secreto: depois de digitar a senha no Editar, a nota já abre em edição.' },
      { tipo: 'melhoria', texto: 'Notas com cor: o degradê do título e a barra dos blocos usam a cor da própria nota.' },
      { tipo: 'melhoria', texto: 'Janelas abertas sobre a tela (nota, tarefa, card e demais modais) desfocam o fundo.' },
      { tipo: 'correcao', texto: 'Com uma janela aberta, o fundo fica parado: só a janela rola.' },
      { tipo: 'melhoria', texto: 'O título das janelas abertas (nota, tarefa, card e demais) tem um degradê na cor principal do tema.' },
      { tipo: 'melhoria', texto: 'Janelas abrem e fecham com animação, com sombra; barras de rolagem finas; transição suave ao passar o mouse; contorno visível na navegação por teclado.' },
      { tipo: 'melhoria', texto: 'Notas: faixa lateral na cor da primeira tag.' },
      { tipo: 'melhoria', texto: 'Telas vazias ganharam ícone e botão de criar.' },
      { tipo: 'melhoria', texto: 'Tamanhos de fonte e cantos arredondados padronizados.' },
      { tipo: 'correcao', texto: 'Notas: tags não somem mais sobre notas coloridas.' },
      { tipo: 'melhoria', texto: 'Notas: SQL é reconhecido e marcado sozinho, inclusive nas notas já salvas; dá para desmarcar.' },
      { tipo: 'novidade', texto: 'Notas: blocos JSON com destaque de sintaxe e formatar, marcados sozinhos ou à mão.' },
    ],
  },
  {
    versao: '1.0.45',
    data: '2026-12-22',
    itens: [
      { tipo: 'novidade', texto: 'Notas: tipo "Nota rápida" no menu "Nova nota"; nota única, onde cada item tem rótulo e é copiado com um clique.' },
      { tipo: 'novidade', texto: 'Extensão: primeira aba "Notas rápidas" reúne as notas rápidas para copiar, em destaque, e abre primeiro.' },
    ],
  },
  {
    versao: '1.0.44',
    data: '2026-12-21',
    itens: [
      { tipo: 'novidade', texto: 'Notas: o botão "Nova nota" abre um menu para escolher Texto, Tabela, Checklist ou SQL.' },
      { tipo: 'novidade', texto: 'Notas: bloco Checklist; na nota aberta dá para marcar, excluir e adicionar itens e arrastar (⠿ ou a própria linha) para mover; cada ação grava na hora.' },
      { tipo: 'novidade', texto: 'Notas: itens do checklist numerados; o botão "Zerar" desmarca todos para reusar o roteiro.' },
      { tipo: 'novidade', texto: 'Notas: tipo SQL já abre com o destaque de sintaxe ligado.' },
      { tipo: 'melhoria', texto: 'Notificações no canto superior direito, empilhadas, com cor pela ação (verde ok, vermelho erro/exclusão, laranja aviso, azul informação) e animação de entrada e saída; clique fecha.' },
      { tipo: 'melhoria', texto: 'Notas: a notificação de criação diz o tipo (Nota, Tabela, Checklist ou SQL).' },
      { tipo: 'melhoria', texto: 'Notas: no editor, Excluir, Cancelar e Salvar ficam juntos no rodapé fixo, sempre visível ao rolar.' },
      { tipo: 'correcao', texto: 'Notas: o realce de sintaxe SQL voltou a aparecer na visualização (palavras-chave em azul/negrito, funções em roxo, textos em verde, números em laranja, comentários em cinza).' },
      { tipo: 'correcao', texto: 'Notas: blocos longos sempre abrem retraídos (inclusive com busca ativa) e "Retrair"/"Expandir" funcionam normalmente.' },
    ],
  },
  {
    versao: '1.0.43',
    data: '2026-12-18',
    itens: [
      { tipo: 'correcao', texto: 'Cards: a linguagem escolhida para um sistema agora é lembrada (salva no navegador e no JSON) e preenche sozinha nos próximos cards.' },
    ],
  },
  {
    versao: '1.0.42',
    data: '2026-12-16',
    itens: [
      { tipo: 'melhoria', texto: 'Histórico: clique no "O que foi feito" para ler o texto completo; o cabeçalho da tabela fica fixo ao rolar.' },
      { tipo: 'novidade', texto: 'Histórico: semanas recolhíveis (a mais recente abre sozinha; com filtro, todas) e botão "Semanas" para abrir/recolher todas.' },
      { tipo: 'novidade', texto: 'Histórico: Sistemas e Apontamento foram para o botão Mais; botão Filtros abre linguagem, área, time e período (de/até); chips dos filtros ativos e "Limpar tudo".' },
      { tipo: 'novidade', texto: 'Histórico: ordenar clicando no cabeçalho da coluna; termo buscado fica destacado.' },
      { tipo: 'melhoria', texto: 'Histórico: tooltip do gráfico mensal (% do ano e variação vs mês anterior), mês selecionado destacado, meses vazios visíveis e ←/→ troca o mês também na tabela.' },
      { tipo: 'melhoria', texto: 'Histórico: botão ⋮ da linha com mais contraste.' },
    ],
  },
  {
    versao: '1.0.41',
    data: '2026-12-16',
    itens: [
      { tipo: 'melhoria', texto: 'Histórico: card que vai direto para Fechar versão (sem passar por Validar) também é registrado, sem repetir se já estiver no histórico.' },
      { tipo: 'melhoria', texto: 'Notas: barra fixa no topo da nota aberta, com título, tags, Copiar tudo, Duplicar, Editar e ⋯; em notas grandes não precisa mais rolar até o início.' },
      { tipo: 'melhoria', texto: 'Notas: ao editar, título, tags, Cancelar e Salvar (destacado) ficam fixos no topo.' },
      { tipo: 'melhoria', texto: 'Notas: ao editar um bloco com duplo clique, aparecem Cancelar e Salvar (destacado) na barra do topo da nota.' },
      { tipo: 'novidade', texto: 'Notas: blocos e tabelas muito longos vêm retraídos; use Expandir/Retrair embaixo do bloco.' },
      { tipo: 'novidade', texto: 'Notas: clique direito numa tag escolhe a cor dela (ou volta ao automático).' },
      { tipo: 'novidade', texto: 'Notas: botão "Unificar tags" aparece quando há tags parecidas (ex.: egov e Egov); escolha a que fica e unifique em todas as notas.' },
      { tipo: 'melhoria', texto: 'Notas: botão de fechar da nota aberta ficou discreto, ao lado do título (vermelho só ao passar o mouse).' },
      { tipo: 'melhoria', texto: 'Notas: barra do topo mais limpa; Importar, Selecionar, Menu lateral e Lixeira foram para o menu ⋯, e a dica de variáveis virou o botão ?.' },
      { tipo: 'novidade', texto: 'Notas: ordenar por ordem manual, mais recentes ou título (A-Z).' },
      { tipo: 'melhoria', texto: 'Notas: data relativa ("hoje", "há 3d"), ícones de tipo (tabela, SQL, secreto, variáveis) e cor automática por tag.' },
      { tipo: 'melhoria', texto: 'Notas: cards mostram SQL com destaque e miniatura de tabela; rótulos de bloco mais destacados.' },
      { tipo: 'novidade', texto: 'Notas: busca mostra contagem, destaca o termo nos títulos, exibe o trecho encontrado e realça (e expande) o bloco que casou.' },
      { tipo: 'novidade', texto: 'Notas: mini-sumário por rótulo em notas com muitos blocos; botão "Preencher e copiar" em notas com variáveis.' },
      { tipo: 'melhoria', texto: 'Notas: menu lateral lembra os grupos abertos, tem "Abrir/Recolher todos" e abre os grupos com resultado na busca.' },
      { tipo: 'melhoria', texto: 'Notas: estado vazio amigável (criar a primeira nota ou limpar a busca).' },
    ],
  },
  {
    versao: '1.0.40',
    data: '2026-12-15',
    itens: [
      { tipo: 'novidade', texto: 'Notas: arraste os cards para mudar a ordem no mural, nos cards e nas listas; a ordem fica salva e editar uma nota não a move mais.' },
      { tipo: 'melhoria', texto: 'Notas: botão de fechar da nota aberta agora é um círculo vermelho bem visível no canto.' },
      { tipo: 'correcao', texto: 'Extensão: a busca não diz mais "Nada encontrado" quando só achou notas.' },
      { tipo: 'melhoria', texto: 'Extensão: clicar numa nota da busca abre a nota inteira, com botão Copiar em cada bloco.' },
    ],
  },
  {
    versao: '1.0.39',
    data: '2026-12-14',
    itens: [
      { tipo: 'melhoria', texto: 'Menu superior mais limpo: logo e versão alinhados, abas sem quebra de linha e ícones padronizados (bug, compartilhar, atalhos); em telas médias o botão de bug vira só ícone.' },
      { tipo: 'novidade', texto: 'Ferramenta QR Code Pix: gera o QR do Pix estático e baixa em PNG ou SVG, ou copia a imagem.' },
      { tipo: 'novidade', texto: 'Ferramenta Lorem ipsum: parágrafos, frases ou palavras em português ou latim, com HTML opcional.' },
      { tipo: 'novidade', texto: 'Ferramenta Calculadora de horas: soma e subtrai durações (1:30, 2h15, 45min) e calcula jornada com entrada/saída e saldo.' },
      { tipo: 'novidade', texto: 'Barra de pesquisa no menu superior: digite e os resultados (notas, tarefas, cards, ferramentas e receitas) abrem numa página abaixo; clique para ir ao item.' },
      { tipo: 'novidade', texto: 'Extensão: barra de pesquisa no topo e ferramentas abaixo; favorite com ★ para mostrar só elas, o resto fica em "Ver mais" (sem favoritas, aparecem todas).' },
      { tipo: 'novidade', texto: 'Extensão: a pesquisa também acha suas notas (exceto blocos secretos); clique para copiar. As notas são sincronizadas ao abrir o devTools no navegador.' },
      { tipo: 'melhoria', texto: 'Ctrl+K agora busca também tarefas e cards (abre a tela já filtrada), acha ferramenta pela descrição e, sem digitar nada, lista suas ferramentas favoritas.' },
    ],
  },
  {
    versao: '1.0.38',
    data: '2026-12-11',
    itens: [
      { tipo: 'novidade', texto: 'Checklist da tarefa: arraste o item pelo ícone ⠿ para subir ou descer e ajustar a ordem.' },
    ],
  },
  {
    versao: '1.0.37',
    data: '2026-12-10',
    itens: [
      { tipo: 'melhoria', texto: 'Tarefas: quadro mostra 5 por coluna; "Ver todas" em cada coluna expande só aquela coluna, em botão primário com texto e quantidade centralizados.' },
      { tipo: 'novidade', texto: 'Tarefas com tags: campo de tags na tarefa (com sugestão das já usadas), tags nos cards e dropdown Tags no topo com as tags existentes; a tag escolhida aparece abaixo como "Tag filtrada".' },
      { tipo: 'correcao', texto: 'Patch notes: selo "Novidade" agora é sempre azul, independente da cor do tema.' },
    ],
  },
  {
    versao: '1.0.36',
    data: '2026-12-09',
    itens: [
      { tipo: 'correcao', texto: 'Clicar nos campos dos modais (tarefa, nota, card e demais) volta a dar foco; antes só o Tab funcionava.' },
      { tipo: 'novidade', texto: 'Notas: menu lateral agrupado por tag, com título expansível e as notas dentro, ligado por padrão (botão Agrupar liga/desliga); todos os grupos começam recolhidos e só um fica aberto por vez, mostrando os títulos das notas; funciona em todas as visualizações.' },
      { tipo: 'novidade', texto: 'Sino de notificações no topo: registra criação, exclusão e mudança de status de tarefas, notas e cards, com atalho para a tela.' },
      { tipo: 'novidade', texto: 'Aviso na tela ao criar e excluir tarefa, nota e card do histórico.' },
      { tipo: 'correcao', texto: 'Selecionar/copiar texto do título e soltar o mouse fora da janela não fecha mais o modal (tarefa, nota, card e demais painéis).' },
      { tipo: 'correcao', texto: 'Downloads (Exportar JSON, Baixar instantâneo, backup, CSV) voltam a baixar o arquivo.' },
    ],
  },
  {
    versao: '1.0.35',
    data: '2026-12-03',
    itens: [
      { tipo: 'melhoria', texto: 'Aviso de backup: o botão Fazer backup já exporta e baixa o JSON direto, sem abrir o painel Dados.' },
      { tipo: 'melhoria', texto: 'Extensão: botões ⧉ (abrir em janela, não fecha ao clicar fora) e ↗ (aba).' },
      { tipo: 'novidade', texto: 'Extensão: ao abrir, lê o texto selecionado na página (ou a área de transferência) e já cai na ferramenta certa (JWT, CEP, JSON/XML, CPF/CNPJ).' },
      { tipo: 'novidade', texto: 'Extensão: botão direito sobre texto selecionado › Abrir seleção no devTools.' },
      { tipo: 'melhoria', texto: 'Extensão: Alt+1…8 troca de ferramenta, foco automático no primeiro campo, abas com rolagem horizontal e tema Auto/Claro/Escuro.' },
      { tipo: 'correcao', texto: 'Extensão: erro ao baixar imagem para o OCR agora é uma mensagem clara; páginas restritas do navegador (chrome://, loja) não tentam injeção.' },
    ],
  },
  {
    versao: '1.0.33',
    data: '2026-12-02',
    itens: [
      { tipo: 'novidade', texto: 'Integração Atalhos Embras: abrir com ?atalhos_embras na URL esconde o Histórico e tudo do Início ligado a cards (números, daily, resumo da semana, distribuição) e não registra cards. Não altera os menus salvos em Dados. Nesse modo o tema já abre Compacto, até a pessoa escolher outro.' },
      { tipo: 'novidade', texto: 'Extensão de navegador (Chrome/Edge) com Gerador, JWT, Formatador, CEP e Imagem → texto, em extensao/. Build: npm run build:ext.' },
      { tipo: 'novidade', texto: 'Botão Extensão no menu superior: baixa o zip da extensão (gerado no build, versão igual à do app) e mostra o passo a passo de instalação. A extensão ganhou Dados fake e Comparar textos / JSON.' },
      { tipo: 'novidade', texto: 'Extensão: botão direito sobre qualquer imagem › Imagem → texto (devTools) abre uma janela do devTools já lendo a imagem.' },
    ],
  },
  {
    versao: '1.0.32',
    data: '2026-11-30',
    itens: [
      { tipo: 'correcao', texto: 'Tema: seletor de cor personalizada abre dentro da tela, sem ficar cortado na borda direita.' },
      { tipo: 'novidade', texto: 'Instantâneos (Dados): uma cópia por dia dos últimos 14 dias guardada à parte no navegador, para restaurar ou baixar depois de um erro.' },
      { tipo: 'melhoria', texto: 'Aviso de backup aparece a cada 3 dias sem exportar (antes 7), quando o backup automático em pasta não está ligado.' },
      { tipo: 'novidade', texto: 'Notas: menu ⋯ com Versões anteriores (últimas 30 de cada nota, com o que mudou e restaurar), Copiar Markdown, Baixar .md e Imprimir/PDF. Ctrl+Z fora de campo desfaz a última alteração de nota.' },
      { tipo: 'novidade', texto: 'Início: painel Resumo da semana com cards, ajudas, tarefas, tempo registrado por sistema e lista de concluídos; segunda e terça já abre na semana passada. ◀ ▶ navega e Copiar leva o texto.' },
      { tipo: 'novidade', texto: 'Ferramentas › SQL: Comparar DDL (diferença entre dois CREATE TABLE/pg_dump e ALTER idempotente) e Parâmetro (INSERT idempotente de aac_parametros, um ou em lote).' },
      { tipo: 'melhoria', texto: 'CSV ↔ JSON ↔ INSERT: opção Idempotente gera INSERT ... WHERE NOT EXISTS pelas colunas-chave.' },
      { tipo: 'novidade', texto: 'Ferramentas: 🕘 Anteriores reabre as últimas 10 entradas de cada ferramenta; ➜ Enviar para manda o resultado (ou o texto selecionado) para outra ferramenta.' },
      { tipo: 'novidade', texto: 'Tema: modo Auto (segue o sistema), cor personalizada (seletor de cor) e opção Compacto.' },
      { tipo: 'melhoria', texto: 'Atalhos (?): lista completa por tela.' },
      { tipo: 'melhoria', texto: 'Notas: duplo clique numa célula da tabela edita só a célula, no lugar. Enter confirma, Tab vai para a próxima, Esc cancela e clicar fora salva.' },
      { tipo: 'melhoria', texto: 'Notas: duplo clique num bloco de texto edita só o bloco, no lugar (Ctrl+Enter ou clicar fora salva, Esc cancela). Bloco secreto continua abrindo a edição da nota; o botão Editar e o duplo clique no título também.' },
    ],
  },
  {
    versao: '1.0.31',
    data: '2026-11-25',
    itens: [
      { tipo: 'novidade', texto: 'Notas: duplo clique num bloco ou tabela abre a edição da nota.' },
      { tipo: 'novidade', texto: 'Tarefas: card movido no quadro do GitHub acompanha a tarefa — Execução vai para Fazendo, Impedidos para Impedido, Pausados dev para A fazer. Só age quando o status do quadro muda (o que você move à mão não é desfeito).' },
      { tipo: 'melhoria', texto: 'Ferramentas › JWT: ao colar uma URL ou texto com o token, fica só o JWT válido.' },
    ],
  },
  {
    versao: '1.0.30',
    data: '2026-11-23',
    itens: [
      { tipo: 'correcao', texto: 'Card repassado a outro dev (você tirou o assign) não volta mais para o Histórico ao ir para Validar; só entra se a issue ainda estiver atribuída a você.' },
    ],
  },
  {
    versao: '1.0.29',
    data: '2026-11-18',
    itens: [
      { tipo: 'melhoria', texto: 'Buscar no banco (PG): "Texto no código" agora também acha o texto dentro de views, views materializadas e definição de triggers, além de procs/funções.' },
    ],
  },
  {
    versao: '1.0.28',
    data: '2026-11-14',
    itens: [
      { tipo: 'novidade', texto: 'Revisor de script (Ferramentas › SQL): aponta UPDATE/DELETE sem WHERE, script sem BEGIN/COMMIT, DROP/TRUNCATE, INSERT sem colunas, parâmetro :x ou {{x}} esquecido, aspas curvas, invisíveis e acentuação quebrada; gera a versão corrigida.' },
      { tipo: 'novidade', texto: 'Receitas (Ferramentas › Texto): encadeie passos (limpar, extrair, tirar repetidos, ordenar, IN, substituir, máscara, anonimizar...) e salve; vem com modelos prontos e mostra a saída de cada etapa.' },
      { tipo: 'novidade', texto: 'Ctrl+K: digite o nome de uma receita e Enter aplica no texto copiado e já copia o resultado (Shift+Enter abre a receita).' },
      { tipo: 'novidade', texto: 'Histórico › Apontamento: tempo por card, tipo, sistema e ajudas por pessoa no mês; copia para planilha ou baixa CSV.' },
      { tipo: 'novidade', texto: 'Instalável como app (ícone na barra do navegador): abre offline e recebe texto ou imagem pelo "Compartilhar" do celular/Windows, abrindo a ferramenta certa (imagem com QR/código vai para o leitor, senão OCR).' },
      { tipo: 'novidade', texto: 'App instalado: "Abrir com devTools" em .csv, .log, .sql, .txt, .json e imagens abre direto na ferramenta.' },
      { tipo: 'novidade', texto: 'git-calm: revisarSql, aplicarPassos, receitas e receita(nome, texto) pela ponte.' },
      { tipo: 'novidade', texto: 'Ferramentas: "⊘ Esconder do menu" no topo de cada ferramenta; a escondida continua na busca, no Ctrl+K e na colagem. "Mostrar ocultas" no fim do menu traz de volta.' },
      { tipo: 'novidade', texto: 'Ferramentas: conta os dias de uso de cada uma; depois de 30 dias sugere esconder as que não foram abertas no período (favoritas e novas ficam).' },
      { tipo: 'novidade', texto: 'Ctrl+K também abre ferramentas pelo nome ou grupo.' },
    ],
  },
  {
    versao: '1.0.27',
    data: '2026-11-13',
    itens: [
      { tipo: 'novidade', texto: 'Listas (Ferramentas › Texto): compara duas listas (só em A, só em B, nas duas), tira repetidos, ordena e conta ocorrências; saída em linhas, vírgula ou IN (...).' },
      { tipo: 'novidade', texto: 'Consulta CNPJ (Ferramentas › Documentos): dados da Receita pela kitana — situação, e-mail, endereço, CNAEs, sócios; vários CNPJs de uma vez com CSV.' },
      { tipo: 'novidade', texto: 'CSV → tabela formatada: modo Visualizar com filtro, ordenação por coluna e contagem de valores por coluna (clique no valor para filtrar).' },
      { tipo: 'melhoria', texto: 'Comparar textos agora aparece como "Comparar textos / JSON" no menu (o diff de JSON fica na aba JSON).' },
      { tipo: 'novidade', texto: 'git-calm: compararListas, unicos, contarValores e consultarCnpj pela ponte.' },
      { tipo: 'melhoria', texto: 'Grid → tabela agora se chama CSV → tabela formatada; abre ou arrasta arquivo .txt/.csv (UTF-8 ou Latin1) e opção "Linha entre registros" na Caixa ASCII e no texto alinhado.' },
    ],
  },
  {
    versao: '1.0.26',
    data: '2026-11-12',
    itens: [
      { tipo: 'correcao', texto: 'Notas: a cor da nota agora aparece na visão por cards.' },
      { tipo: 'novidade', texto: 'git-calm: novas funções de texto pela ponte — paraMarkdown, verificarOrtografia, corrigirOrtografia, traduzir, limparTexto, extrair, anonimizar, entidades, linhas e substituir.' },
      { tipo: 'novidade', texto: 'Corretor ortográfico (Ferramentas › Texto): marca erros de ortografia, gramática e estilo via LanguageTool e aplica as sugestões uma a uma ou todas.' },
      { tipo: 'novidade', texto: 'Tradutor (Ferramentas › Texto): português, inglês, espanhol, francês, italiano e alemão; usa o tradutor local do Chrome quando disponível, senão a MyMemory.' },
      { tipo: 'novidade', texto: 'Texto → Markdown (Ferramentas › Texto): detecta títulos, listas, citação e código no texto puro; ajuste tipo, negrito, itálico, sublinhado e linha separadora por linha, com prévia.' },
      { tipo: 'novidade', texto: 'Leitor de EXPLAIN: cole o SELECT e ele gera o comando EXPLAIN (ANALYZE, BUFFERS) pronto, com passo a passo; UPDATE/DELETE com ANALYZE vão entre BEGIN e ROLLBACK.' },
      { tipo: 'novidade', texto: 'Cron: modo "Montar intervalo" (a cada N segundos, minutos, horas, dias, toda semana ou a cada N meses, com horário e opção seg a sex) que gera a expressão.' },
      { tipo: 'melhoria', texto: 'Cron: aceita expressão com 6 campos (segundo no início).' },
      { tipo: 'melhoria', texto: 'Cálculo de datas: datas digitáveis com máscara dd/mm/aaaa, botão Hoje e calendário.' },
      { tipo: 'novidade', texto: 'Formato de data (Ferramentas › Datas): converte para americano, ISO, por extenso, inglês e outros, uma ou várias datas; também disponível ao git-calm pela função formatarData.' },
      { tipo: 'novidade', texto: 'Novidades: botão Copiar em cada versão. Clique nas linhas para marcar e copiar só as escolhidas.' },
      { tipo: 'melhoria', texto: 'Imagem para texto: clicar na área não abre mais o seletor de arquivo, só prepara para colar (Ctrl+V); escolher arquivo virou botão.' },
      { tipo: 'melhoria', texto: 'Kanban agora se chama Tarefas (menu, tela e textos); links e preferências antigos continuam valendo.' },
      { tipo: 'novidade', texto: 'Compartilhar (⤴ no topo): gera um link do devTools só com os menus escolhidos; quem abrir fica com os outros escondidos (reativa em Dados).' },
      { tipo: 'novidade', texto: 'Notas: compartilhamento. Selecione notas (☑ Selecionar, com marcar/desmarcar todas) e exporte para JSON; ⇪ Importar cria as notas a partir desse arquivo.' },
      { tipo: 'novidade', texto: 'Notas: excluir várias de uma vez pela seleção (vão para a lixeira).' },
      { tipo: 'novidade', texto: 'Notas: vista em cards (▣) quadrados do mesmo tamanho com prévia do conteúdo; clicar abre a nota em janela.' },
      { tipo: 'melhoria', texto: 'Notas: Copiar tudo, Duplicar e Editar ficam no topo da nota, sem precisar rolar até o fim.' },
      { tipo: 'novidade', texto: 'Início: painel "Fazendo agora" com cronômetro ao vivo e botões para pausar, concluir (card pede o trabalho executado) ou iniciar as próximas.' },
      { tipo: 'novidade', texto: 'Início: prazos da semana em mini-agenda de seg a sex, com atrasadas e próxima semana.' },
      { tipo: 'novidade', texto: 'Início: progresso dos checklists das tarefas abertas.' },
      { tipo: 'novidade', texto: 'Início: sequência de dias úteis com card (e recorde), média por dia útil e projeção do mês.' },
      { tipo: 'novidade', texto: 'Início: top 5 de sistemas e linguagens no mês ou no ano.' },
      { tipo: 'novidade', texto: 'Início: campo "Nova tarefa" direto na tela. Aceita !urgente/!alta/!baixa e prazo dd/mm (também no Adicionar rápido das Tarefas).' },
      { tipo: 'novidade', texto: 'Início: ferramentas usadas recentemente e notas editadas recentemente.' },
      { tipo: 'novidade', texto: 'Início: issues atribuídas a você que saíram das tarefas, com botão para trazer de volta.' },
      { tipo: 'novidade', texto: 'Início: saudação com aviso de daily no dia, atrasadas e atalho para as novidades.' },
      { tipo: 'novidade', texto: 'Início: ⚙ Organizar para ordenar, trocar de coluna e esconder os painéis.' },
    ],
  },
  {
    versao: '1.0.25',
    data: '2026-11-11',
    itens: [
      { tipo: 'novidade', texto: 'Notas, Histórico e Tarefas com troca de visualização: mural/tabela/quadro, lista com prévia embaixo ou lista com prévia ao lado. A escolha fica salva.' },
      { tipo: 'novidade', texto: 'Notas em Markdown formatado (títulos, listas, checklist, código, links) com o botão M↓; Aa volta ao texto normal. Clicar no bloco continua copiando o texto cru.' },
      { tipo: 'novidade', texto: 'Histórico em lista: um mês por vez com ‹ › para trocar (pula meses vazios e vira o ano), cards separados por semana. Teclado: ←/→ troca o mês, ↑/↓ o card.' },
      { tipo: 'melhoria', texto: 'Tarefas em lista: tarefas agrupadas por status com prazo e prioridade; na prévia, troca de status por botões, sem arrastar.' },
      { tipo: 'melhoria', texto: 'As novidades do devTools aparecem também no "O que há de novo" do git-calm.' },
      { tipo: 'novidade', texto: 'Ctrl+K em qualquer tela: busca um bloco de qualquer nota pelo título, rótulo ou conteúdo e copia (Shift+Enter abre a nota).' },
      { tipo: 'novidade', texto: 'Notas com tags: filtro por tag no topo e sugestão das tags já usadas.' },
      { tipo: 'novidade', texto: 'Bloco SQL nas notas: destaque de sintaxe, :parametro e {{variavel}} marcados, e botão para formatar.' },
      { tipo: 'novidade', texto: 'Lixeira de notas: nota excluída fica 7 dias para restaurar.' },
      { tipo: 'novidade', texto: 'Duplicar nota e bloco.' },
      { tipo: 'novidade', texto: 'Tarefas: campos do Tiflux (cliente, técnico, banco, versão, inscrição, link) em destaque na tarefa e link direto para o ticket.' },
      { tipo: 'novidade', texto: 'Tarefas: ao concluir um card, pede o "trabalho executado", que vira o obs ao registrar no Histórico.' },
      { tipo: 'novidade', texto: 'Tarefas: checklist na tarefa, com progresso no quadro e marcação direto na prévia.' },
      { tipo: 'novidade', texto: 'Tarefas: tempo em "Fazendo" contado sozinho ao mover a tarefa.' },
      { tipo: 'novidade', texto: 'Tarefas: tarefa de ajuda com a pessoa ajudada e contagem de ajudas no mês.' },
      { tipo: 'melhoria', texto: 'Notas: título passa a ser obrigatório para salvar.' },
      { tipo: 'melhoria', texto: 'Labels de área (Arrecadação, Finanças, Suprimentos, Administração/RH) já vêm mapeadas para o campo Área.' },
      { tipo: 'novidade', texto: 'Tarefas: tipo Tarefa, para o que não é card, ajuda nem verificação.' },
      { tipo: 'melhoria', texto: 'Novidades: só a versão mais recente vem aberta; as anteriores ficam recolhidas, clique para expandir.' },
      { tipo: 'novidade', texto: 'Novidades abrem sozinhas no primeiro acesso do dia.' },
      { tipo: 'correcao', texto: 'Notificações do navegador: pedido de permissão repete até ser respondido, permissão liberada no cadeado vale sem recarregar e botão Testar em Dados.' },
    ],
  },
  {
    versao: '1.0.24',
    data: '2026-11-10',
    itens: [
      { tipo: 'novidade', texto: 'Notificação do navegador quando uma issue entra nas tarefas ou um card é registrado no histórico; clique abre a tela. Liga/desliga em Dados.' },
      { tipo: 'melhoria', texto: 'Dentro do git-calm as notificações são exibidas por ele.' },
      { tipo: 'correcao', texto: 'Texto de imagem: prévia da foto agora aparece no celular.' },
    ],
  },
  {
    versao: '1.0.23',
    data: '2026-11-10',
    itens: [
      { tipo: 'novidade', texto: 'Limpar texto colado: mostra e tira caracteres invisíveis, aspas curvas e travessões que quebram SQL e PHP.' },
      { tipo: 'novidade', texto: 'Extrair do texto: CPF, CNPJ, e-mail, URL, telefone, CEP, data, IP e números de qualquer texto.' },
      { tipo: 'novidade', texto: 'Anonimizar (LGPD): mascara documentos, e-mails, senhas e nomes antes de colar log ou SQL na issue.' },
      { tipo: 'novidade', texto: 'Leitor de log: filtra log do PHP, Apache e PostgreSQL por nível, texto e período e agrupa erros repetidos.' },
      { tipo: 'novidade', texto: 'Juros, multa e correção: calcula os acréscimos de um débito em atraso com multa fixa ou diária e juros por mês, fração ou dia.' },
      { tipo: 'novidade', texto: 'SELECT → UPDATE/DELETE: gera o comando com o mesmo filtro dentro de BEGIN/ROLLBACK, com contagem e backup.' },
      { tipo: 'novidade', texto: 'Gerador de DDL: cria o CREATE TABLE e o INSERT a partir de planilha ou grid colado, com os tipos inferidos.' },
      { tipo: 'novidade', texto: 'Diagnóstico PG: consultas prontas para sessões, bloqueios, queries lentas, tamanho, vacuum e sequences.' },
    ],
  },
  {
    versao: '1.0.22',
    data: '2026-11-09',
    itens: [
      { tipo: 'novidade', texto: 'Notas com tabela: linhas e colunas como planilha, clique na célula para copiar.' },
      { tipo: 'novidade', texto: 'Colar do Excel na tabela preenche várias células; "⧉ tabela" copia tudo pronto para colar no Excel.' },
      { tipo: 'novidade', texto: 'Ferramenta Entidades HTML: converte acentos e símbolos em entidades (ã → &atilde;) e volta para texto.' },
      { tipo: 'novidade', texto: 'Novidades de cada versão nesta janela. Clique no número da versão no topo para rever.' },
    ],
  },
];

const CHAVE = 'devtools:novidades';
const CHAVE_DIA = 'devtools:novidades-dia';
const cmp = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

const ler = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const hojeLocal = () => new Date().toLocaleDateString('sv');

// versão nova: só as não vistas; senão, no primeiro acesso do dia, todas
export function pendentes(atual: string): Versao[] {
  const visto = ler(CHAVE);
  if (visto !== atual) return NOVIDADES.filter((v) => cmp(v.versao, atual) <= 0 && (visto ? cmp(v.versao, visto) > 0 : v.versao === atual));
  return ler(CHAVE_DIA) === hojeLocal() ? [] : NOVIDADES.filter((v) => cmp(v.versao, atual) <= 0);
}

export function marcarVisto(atual: string) {
  try {
    localStorage.setItem(CHAVE, atual);
    localStorage.setItem(CHAVE_DIA, hojeLocal());
  } catch {}
}
