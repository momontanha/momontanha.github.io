// Baixa para public/croquis/ os PDFs de croquis de terceiros que o site serve (e que dá para salvar offline).
// Esses PDFs são grandes demais para o repositório e ficam no Google Drive do Leandro (link público);
// a lista está em scripts/pdfs-do-drive.json: { arquivo, drive (id do arquivo), bytes }.
// Roda antes do build (npm run build). Se o arquivo já está lá com o tamanho certo, não baixa de novo.
// Falha (e o site não publica) se o Drive devolver outra coisa que não o PDF esperado.
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const lista = JSON.parse(await readFile(join(raiz, 'scripts/pdfs-do-drive.json'), 'utf8'));
const pasta = join(raiz, 'public/croquis');
await mkdir(pasta, { recursive: true });

async function baixarDoDrive(id) {
  let resposta = await fetch(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`);
  // arquivos grandes às vezes vêm com a página de aviso "não foi possível verificar vírus": segue o formulário dela
  if ((resposta.headers.get('content-type') || '').includes('text/html')) {
    const html = await resposta.text();
    const acao = html.match(/<form[^>]+action="([^"]+)"/)?.[1];
    if (!acao) throw new Error(`o Drive devolveu uma página em vez do arquivo ${id}`);
    const destino = new URL(acao.replace(/&amp;/g, '&'));
    for (const m of html.matchAll(/<input[^>]+name="([^"]+)"[^>]+value="([^"]*)"/g)) destino.searchParams.set(m[1], m[2]);
    resposta = await fetch(destino);
  }
  if (!resposta.ok) throw new Error(`o Drive respondeu ${resposta.status} para ${id}`);
  return Buffer.from(await resposta.arrayBuffer());
}

for (const { arquivo, drive, bytes } of lista) {
  const destino = join(pasta, arquivo);
  const atual = await stat(destino).catch(() => null);
  if (atual?.size === bytes) { console.log(`ok   ${arquivo} (já baixado)`); continue; }
  const dados = await baixarDoDrive(drive);
  if (dados.subarray(0, 5).toString() !== '%PDF-') throw new Error(`${arquivo}: o Drive não devolveu um PDF`);
  if (dados.length !== bytes) throw new Error(`${arquivo}: esperava ${bytes} bytes e veio ${dados.length} (o arquivo no Drive mudou?)`);
  await writeFile(destino, dados);
  console.log(`novo ${arquivo} (${(bytes / 1e6).toFixed(1)} MB)`);
}
