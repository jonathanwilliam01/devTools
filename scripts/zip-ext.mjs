import { crc32, deflateRawSync } from 'node:zlib';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const origem = 'dist/extensao';
const destino = 'dist/devtools/browser';
if (!existsSync(origem)) throw new Error('Rode npm run build:ext antes');

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const manifesto = join(origem, 'manifest.json');
const m = JSON.parse(readFileSync(manifesto, 'utf8'));
m.version = version;
writeFileSync(manifesto, JSON.stringify(m, null, 2));

const arquivos = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? arquivos(p) : [p];
  });

const d = new Date();
const hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
const data = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
const locais = [];
const centrais = [];
let pos = 0;

for (const p of arquivos(origem)) {
  const nome = Buffer.from(relative(origem, p).split(sep).join('/'));
  const bruto = readFileSync(p);
  const comp = deflateRawSync(bruto, { level: 9 });
  const crc = crc32(bruto);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6);
  local.writeUInt16LE(8, 8);
  local.writeUInt16LE(hora, 10);
  local.writeUInt16LE(data, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(comp.length, 18);
  local.writeUInt32LE(bruto.length, 22);
  local.writeUInt16LE(nome.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  local.copy(central, 6, 4, 30);
  central.writeUInt32LE(pos, 42);
  locais.push(local, nome, comp);
  centrais.push(central, nome);
  pos += local.length + nome.length + comp.length;
}

const fim = Buffer.alloc(22);
const tamCentral = centrais.reduce((s, b) => s + b.length, 0);
fim.writeUInt32LE(0x06054b50, 0);
fim.writeUInt16LE(centrais.length / 2, 8);
fim.writeUInt16LE(centrais.length / 2, 10);
fim.writeUInt32LE(tamCentral, 12);
fim.writeUInt32LE(pos, 16);

mkdirSync(destino, { recursive: true });
const saida = join(destino, 'devtools-extensao.zip');
writeFileSync(saida, Buffer.concat([...locais, ...centrais, fim]));
console.log(`${saida} (v${version})`);
