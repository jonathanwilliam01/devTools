import { Component, computed, DestroyRef, effect, HostListener, inject, signal, untracked, ViewEncapsulation } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Store } from '../store';
import { Ui } from '../ui';
import { Entrada, guardarEntrada, lembrado, lerEntradas, limpar, preencher } from './lib/estado';
import { imagemDe, lerImagem } from './lib/leitor';
import { Gerador } from './tools/gerador';
import { Validador } from './tools/validador';
import { Mascara } from './tools/mascara';
import { Boleto } from './tools/boleto';
import { Datas } from './tools/datas';
import { Tempo } from './tools/tempo';
import { Sql } from './tools/sql';
import { Formatador } from './tools/formatador';
import { Base64 } from './tools/base64';
import { Entidades } from './tools/entidades';
import { JwtTool } from './tools/jwt';
import { Hash } from './tools/hash';
import { Diff } from './tools/diff';
import { Conversor } from './tools/conversor';
import { Regex } from './tools/regex';
import { CronTool } from './tools/cron';
import { Pix } from './tools/pix';
import { Cep } from './tools/cep';
import { Fake } from './tools/fake';
import { SqlFmt } from './tools/sqlfmt';
import { Grade } from './tools/grade';
import { Caixa } from './tools/caixa';
import { Encoding } from './tools/encoding';
import { Contador } from './tools/contador';
import { Senha } from './tools/senha';
import { Lote } from './tools/lote';
import { Ocr } from './tools/ocr';
import { PgBusca } from './tools/pgbusca';
import { ArrayJson } from './tools/arrayjson';
import { Builder } from './tools/builder';
import { SqlStr } from './tools/sqlstr';
import { Explain } from './tools/explain';
import { Extenso } from './tools/extenso';
import { Limpeza } from './tools/limpeza';
import { Extrair } from './tools/extrair';
import { Anonimizar } from './tools/anonimizar';
import { Log } from './tools/log';
import { Acrescimos } from './tools/acrescimos';
import { SelectUpd } from './tools/selectupd';
import { Ddl } from './tools/ddl';
import { PgDiag } from './tools/pgdiag';
import { FormatoData } from './tools/formatodata';
import { ParaMd } from './tools/paramd';
import { Ortografia } from './tools/ortografia';
import { Tradutor } from './tools/tradutor';
import { Listas } from './tools/listas';
import { CnpjTool } from './tools/cnpj';
import { Revisor } from './tools/revisor';
import { Receitas } from './tools/receitas';
import { DdlDiff } from './tools/ddldiff';
import { ParametroTool } from './tools/parametro';
import { QrPix } from './tools/qrpix';
import { Horas } from './tools/horas';
import { Lorem } from './tools/lorem';
import { ehNova, FERRAMENTAS, Ferramenta, prepararColado } from './lista';
import { DIAS_SEM_USO, marcarRecente, registrarUso, semUso } from './catalogo';
import { hoje } from '../models';
import { imagemPendente, lerCompartilhado, textoDoArquivo } from '../compartilhado';

const CHAVE = 'devtools:ferramenta';

// campo de entrada principal de cada ferramenta, para o "Enviar para"
const ENTRADA: Record<string, [string, string?][]> = {
  sqlfmt: [['texto']],
  revisor: [['sql']],
  selectupd: [['sql']],
  sqlstr: [['sql', 'SQL → string'], ['codigo', 'string → SQL']],
  sql: [['texto']],
  conversor: [['texto']],
  ddl: [['texto']],
  ddldiff: [['antes', 'como Antes'], ['depois', 'como Depois']],
  grade: [['texto']],
  explain: [['texto']],
  receitas: [['entrada']],
  diff: [['antes', 'como Antes'], ['depois', 'como Depois']],
  listas: [['a', 'como lista A'], ['b', 'como lista B']],
  formatador: [['texto']],
  lote: [['texto']],
  caixa: [['texto']],
  limpeza: [['texto']],
  extrair: [['texto']],
  anonimizar: [['texto']],
  log: [['texto']],
  paramd: [['texto']],
  ortografia: [['texto']],
  tradutor: [['texto']],
  contador: [['texto']],
  regex: [['texto']],
  arrayjson: [['texto']],
  builder: [['texto']],
  encoding: [['texto']],
  entidades: [['texto']],
  base64: [['texto']],
  hash: [['texto']],
  mascara: [['texto']],
  validador: [['texto']],
  extenso: [['texto']],
  formatodata: [['texto']],
  cnpj: [['texto']],
  jwt: [['token']],
};

// favoritas iam só no localStorage antes de entrar no backup
const CHAVE_FAV_ANTIGA = 'devtools:favoritas';

@Component({
  selector: 'app-ferramentas',
  imports: [FormsModule, RouterLink, Gerador, Validador, Mascara, Boleto, Datas, Tempo, Sql, Formatador, Base64, JwtTool, Hash, Diff, Conversor, Regex, CronTool, Pix, Cep, Fake, SqlFmt, Grade, Caixa, Encoding, Contador, Senha, Lote, Ocr, PgBusca, ArrayJson, Builder, SqlStr, Explain, Extenso, Entidades, Limpeza, Extrair, Anonimizar, Log, Acrescimos, SelectUpd, Ddl, PgDiag, FormatoData, ParaMd, Ortografia, Tradutor, Listas, CnpjTool, Revisor, Receitas, DdlDiff, ParametroTool, QrPix, Horas, Lorem],
  templateUrl: './ferramentas.html',
  styleUrl: './ferramentas.css',
  encapsulation: ViewEncapsulation.None,
})
export class Ferramentas {
  private readonly router = inject(Router);
  protected readonly busca = signal('');
  private readonly store = inject(Store);
  private readonly ui = inject(Ui);
  // muda para recriar a ferramenta (limpar ou receber colagem)
  protected readonly versao = signal(0);
  protected readonly favoritas = computed(() => (this.store.config().favoritas ?? []).filter((id) => FERRAMENTAS.some((f) => f.id === id)));
  private readonly rota = inject(ActivatedRoute);
  private readonly id = toSignal(this.rota.paramMap.pipe(map((p) => p.get('id'))));

  protected readonly atual = computed(() => FERRAMENTAS.find((f) => f.id === this.id()) ?? FERRAMENTAS[0]);
  private readonly vistas = computed(() => this.store.config().vistas ?? []);
  protected readonly fechados = lembrado<string[]>('menu.fechados', []);
  protected readonly ocultas = computed(() => this.store.config().ferramentasOcultas ?? []);
  protected readonly verOcultas = lembrado('menu.verOcultas', false);
  protected readonly semUso = computed(() => semUso(this.store.config()));
  protected readonly nomesSemUso = computed(() => this.semUso().map((f) => f.nome).join(', '));
  protected readonly DIAS_SEM_USO = DIAS_SEM_USO;
  protected readonly menuHist = signal(false);
  protected readonly entradas = signal<Entrada[]>([]);
  protected readonly menuEnviar = signal(false);
  private saida = '';
  protected readonly destinos = computed(() =>
    FERRAMENTAS.filter((f) => ENTRADA[f.id] && f.id !== this.atual().id).flatMap((f) =>
      ENTRADA[f.id].map(([campo, rotulo]) => ({ f, campo, rotulo: rotulo ?? '' })),
    ),
  );

  protected readonly grupos = computed(() => {
    const t = this.busca().toLowerCase().trim();
    const fav = this.favoritas();
    const achou = (f: Ferramenta) => !t || (f.nome + f.grupo + f.desc).toLowerCase().includes(t);
    // ocultas aparecem na busca ou com "mostrar ocultas"; favorita nunca some
    const oc = t || this.verOcultas() ? [] : this.ocultas();
    const grupos = new Map<string, Ferramenta[]>();
    const favs = fav.map((id) => FERRAMENTAS.find((f) => f.id === id)!).filter(achou);
    if (favs.length) grupos.set('Favoritos', favs);
    FERRAMENTAS.filter((f) => achou(f) && !fav.includes(f.id) && !oc.includes(f.id)).forEach((f) =>
      grupos.set(f.grupo, [...(grupos.get(f.grupo) ?? []), f]),
    );
    return [...grupos].map(([nome, itens]) => ({
      nome,
      itens,
      // na busca tudo aparece aberto
      fechado: !t && this.fechados().includes(nome),
      novas: itens.filter((f) => this.nova(f)).length,
    }));
  });

  constructor() {
    // sair da ferramenta, fechar a tela ou recarregar guarda a entrada no histórico dela
    let anterior = '';
    effect(() => {
      const id = this.atual().id;
      if (anterior && anterior !== id) guardarEntrada(anterior);
      anterior = id;
      this.menuHist.set(false);
      this.menuEnviar.set(false);
    });
    const aoSair = () => guardarEntrada(this.atual().id);
    addEventListener('pagehide', aoSair);
    inject(DestroyRef).onDestroy(() => {
      aoSair();
      removeEventListener('pagehide', aoSair);
    });
    // abrir tira o selo "novo"
    effect(() => {
      const f = this.atual();
      if (untracked(() => this.nova(f))) this.store.config.update((c) => ({ ...c, vistas: [...(c.vistas ?? []), f.id] }));
      if (this.id() === f.id) {
        marcarRecente(f.id);
        untracked(() => this.store.config.update((c) => registrarUso(c, f.id)));
      }
    });
    try {
      const antiga = localStorage.getItem(CHAVE_FAV_ANTIGA);
      if (antiga) {
        if (!this.store.config().favoritas) this.store.config.update((c) => ({ ...c, favoritas: JSON.parse(antiga) }));
        localStorage.removeItem(CHAVE_FAV_ANTIGA);
      }
    } catch {}
    // ?t=... (Ctrl+K com receita) recria a ferramenta com os campos preenchidos; ?compartilhado=1 vem do sw.js
    this.rota.queryParamMap.pipe(takeUntilDestroyed()).subscribe((p) => {
      if (p.has('t')) this.versao.update((v) => v + 1);
      if (p.has('compartilhado')) this.receberCompartilhado();
    });
    // PWA aberto por "Abrir com" (file_handlers)
    const lq = (window as any).launchQueue;
    lq?.setConsumer(async (lp: { files?: FileSystemFileHandle[] }) => {
      const h = lp.files?.[0];
      if (h) this.receberArquivo(await h.getFile());
    });
    const id = this.id();
    if (!FERRAMENTAS.some((f) => f.id === id)) {
      let ultima: string | null = null;
      try {
        ultima = localStorage.getItem(CHAVE);
      } catch {}
      this.router.navigate(['/ferramentas', FERRAMENTAS.find((f) => f.id === ultima)?.id ?? 'gerador'], { replaceUrl: true });
    } else {
      try {
        localStorage.setItem(CHAVE, id!);
      } catch {}
    }
  }

  protected nova(f: Ferramenta) {
    return ehNova(f, this.vistas());
  }

  alternarGrupo(nome: string) {
    this.fechados.update((l) => (l.includes(nome) ? l.filter((x) => x !== nome) : [...l, nome]));
  }

  lembrar(id: string) {
    try {
      localStorage.setItem(CHAVE, id);
    } catch {}
  }

  alternarOculta(id: string) {
    const l = this.ocultas();
    const oculta = !l.includes(id);
    this.store.config.update((c) => ({ ...c, ferramentasOcultas: oculta ? [...l, id] : l.filter((x) => x !== id) }));
    this.ui.avisar(oculta ? 'Escondida do menu (continua no Ctrl+K e na busca)' : 'De volta ao menu');
  }

  esconderSemUso() {
    const ids = this.semUso().map((f) => f.id);
    this.store.config.update((c) => ({ ...c, ferramentasOcultas: [...(c.ferramentasOcultas ?? []), ...ids] }));
    this.ui.avisar(`${ids.length} escondidas; "Mostrar ocultas" no fim do menu traz de volta`);
  }

  adiarSugestao() {
    this.store.config.update((c) => ({ ...c, sugestaoOcultar: hoje() }));
  }

  favoritar(id: string) {
    const l = this.favoritas();
    this.store.config.update((c) => ({ ...c, favoritas: l.includes(id) ? l.filter((x) => x !== id) : [...l, id] }));
  }

  resetar() {
    guardarEntrada(this.atual().id);
    limpar(this.atual().id);
    this.versao.update((v) => v + 1);
  }

  private abrir(texto: string) {
    const f = prepararColado(texto);
    if (!f) return this.ui.avisar('Conteúdo não reconhecido');
    this.lembrar(f.id);
    this.versao.update((v) => v + 1);
    if (f.id !== this.atual().id) this.router.navigate(['/ferramentas', f.id]);
    this.ui.avisar(`Aberto em ${f.nome}`);
  }

  private async abrirImagem(img: Blob) {
    this.ui.avisar('Lendo imagem...');
    try {
      const [texto] = await lerImagem(img);
      if (texto) this.abrir(texto);
      else this.ui.avisar('Nenhum código encontrado na imagem');
    } catch {
      this.ui.avisar('Falha ao ler a imagem');
    }
  }

  private emCampo(e: Event) {
    // na ferramenta de OCR a imagem colada/solta é dela
    if (this.atual().id === 'ocr') return true;
    const el = e.target as HTMLElement;
    return el.closest('input, textarea, select, [contenteditable]') || el.closest('[data-imagem]');
  }

  // colar fora dos campos: reconhece o conteúdo (texto ou imagem com QR/código de barras) e abre a ferramenta certa
  @HostListener('document:paste', ['$event'])
  colar(e: ClipboardEvent) {
    if (this.emCampo(e)) return;
    const img = imagemDe(e.clipboardData);
    const texto = e.clipboardData?.getData('text') ?? '';
    if (!img && !texto.trim()) return;
    e.preventDefault();
    if (img) this.abrirImagem(img);
    else this.abrir(texto);
  }

  @HostListener('document:click')
  fecharMenus() {
    this.menuHist.set(false);
    this.menuEnviar.set(false);
  }

  @HostListener('dragover', ['$event'])
  arrastando(e: DragEvent) {
    if (!this.emCampo(e) && e.dataTransfer?.types.includes('Files')) e.preventDefault();
  }

  @HostListener('drop', ['$event'])
  soltar(e: DragEvent) {
    if (this.emCampo(e)) return;
    const img = imagemDe(e.dataTransfer);
    if (!img) return;
    e.preventDefault();
    this.abrirImagem(img);
  }

  private ir(id: string, campos?: Record<string, unknown>) {
    if (campos) {
      limpar(id);
      preencher(id, campos);
    }
    this.lembrar(id);
    this.versao.update((v) => v + 1);
    this.router.navigate(['/ferramentas', id], { replaceUrl: true });
    this.ui.avisar(`Aberto em ${FERRAMENTAS.find((f) => f.id === id)?.nome}`);
  }

  private async receberCompartilhado() {
    const c = await lerCompartilhado();
    if (!c) return;
    if (c.arquivo) return this.receberArquivo(c.arquivo, c.nome);
    if (c.texto.trim()) this.receberTexto(c.texto);
  }

  private async receberArquivo(f: Blob, nome = (f as File).name ?? '') {
    if (f.type.startsWith('image/')) {
      try {
        const [codigo] = await lerImagem(f);
        if (codigo) return this.receberTexto(codigo);
      } catch {}
      imagemPendente.set(f);
      return this.ir('ocr');
    }
    this.receberTexto(await textoDoArquivo(f), nome);
  }

  // arquivo pela extensão; texto solto pelo conteúdo; sem tipo reconhecido vai para as receitas
  private receberTexto(texto: string, nome = '') {
    if (/\.(csv|tsv)$/i.test(nome)) return this.ir('grade', { texto });
    if (/\.log$/i.test(nome)) return this.ir('log', { texto });
    if (/\.sql$/i.test(nome)) return this.ir('revisor', { sql: texto });
    const f = prepararColado(texto);
    if (f) return this.ir(f.id);
    this.ir('receitas', { entrada: texto });
  }

  abrirHistorico() {
    guardarEntrada(this.atual().id);
    this.entradas.set(lerEntradas(this.atual().id));
    this.menuEnviar.set(false);
    this.menuHist.update((v) => !v);
  }

  usarEntrada(e: Entrada) {
    const id = this.atual().id;
    limpar(id);
    preencher(id, e.campos);
    this.menuHist.set(false);
    this.versao.update((v) => v + 1);
  }

  quando(iso: string) {
    return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }

  // texto selecionado na ferramenta; senão o último resultado (campo só leitura, pre ou .ft-saida)
  capturarSaida() {
    const corpo = document.querySelector('.ferr-corpo');
    const sel = getSelection();
    const selecionado = sel && !sel.isCollapsed && corpo?.contains(sel.anchorNode) ? sel.toString() : '';
    const campos = [...(corpo?.querySelectorAll<HTMLTextAreaElement>('textarea[readonly]') ?? [])].filter((t) => t.value.trim());
    const pres = [...(corpo?.querySelectorAll<HTMLElement>('.ft-saida, pre') ?? [])].filter((p) => p.innerText.trim());
    this.saida = selecionado || campos.at(-1)?.value || pres.at(-1)?.innerText || '';
  }

  abrirEnviar() {
    this.menuHist.set(false);
    if (!this.saida.trim()) return this.ui.avisar('Nada para enviar: gere um resultado ou selecione um texto');
    this.menuEnviar.update((v) => !v);
  }

  enviar(id: string, campo: string) {
    this.menuEnviar.set(false);
    guardarEntrada(id);
    preencher(id, { [campo]: this.saida });
    this.ir(id);
  }

  abrirPrimeira() {
    const f = this.grupos()[0]?.itens[0];
    if (!f) return;
    this.busca.set('');
    this.lembrar(f.id);
    this.router.navigate(['/ferramentas', f.id]);
  }
}
