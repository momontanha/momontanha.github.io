// Baixa para public/croquis/ os PDFs de croquis de terceiros que o site serve (e que dá para salvar offline).
// Esses PDFs são grandes demais para o repositório e ficam no Google Drive do Leandro (link público);
// a lista está em scripts/pdfs-do-drive.json: { arquivo, drive (id do arquivo), bytes }.
// Também transforma cada página do PDF em JPEG (public/croquis/<nome>/p-NN.jpg + paginas.json), para o croqui
// aparecer dentro da página do site e ficar salvo offline junto, e tira o texto de cada página (texto.json) para a
// busca por via/setor. Precisa do pdftoppm e do pdftotext (pacote poppler-utils).
// Roda antes do build (npm run build). Se o arquivo já está lá com o tamanho certo, não baixa de novo.
// Falha (e o site não publica) se o Drive devolver outra coisa que não o PDF esperado.
import { readFile, writeFile, mkdir, stat, readdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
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

/** Largura e altura de um JPEG (lê o marcador SOF). */
function medidasJpeg(buf) {
  let i = 2;
  while (i < buf.length) {
    const marcador = buf[i + 1];
    const tamanho = buf.readUInt16BE(i + 2);
    if (marcador >= 0xc0 && marcador <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marcador)) {
      return { altura: buf.readUInt16BE(i + 5), largura: buf.readUInt16BE(i + 7) };
    }
    i += 2 + tamanho;
  }
  throw new Error('JPEG sem medidas');
}

async function gerarPaginas(pdf, bytes) {
  const pastaPaginas = pdf.replace(/\.pdf$/, '');
  const indice = join(pastaPaginas, 'paginas.json');
  const feito = JSON.parse(await readFile(indice, 'utf8').catch(() => 'null'));
  if (feito?.bytes === bytes && feito.versao === 2) return feito.paginas.length;
  await rm(pastaPaginas, { recursive: true, force: true });
  await mkdir(pastaPaginas, { recursive: true });
  execFileSync('pdftoppm', ['-jpeg', '-jpegopt', 'quality=78', '-scale-to-x', '1300', '-scale-to-y', '-1', pdf, join(pastaPaginas, 'p')]);
  const arquivos = (await readdir(pastaPaginas)).filter((f) => f.endsWith('.jpg')).sort();
  const paginas = [];
  for (const f of arquivos) paginas.push({ arquivo: f, ...medidasJpeg(await readFile(join(pastaPaginas, f))) });
  // texto de cada página para a busca: linhas limpas, sem o rodapé repetido do guia
  const texto = execFileSync('pdftotext', ['-enc', 'UTF-8', pdf, '-'], { maxBuffer: 64 * 1024 * 1024 }).toString('utf8');
  const porPagina = texto.split('\f').slice(0, paginas.length).map((t, i) => {
    const linhas = t.split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
    const sem = linhas.filter((l, j) => !(j >= linhas.length - 3 && (/guia de escalada$/i.test(l) || /·\s*\d+$/.test(l))));
    return [i + 1, sem];
  }).filter(([, l]) => l.length);
  await writeFile(join(pastaPaginas, 'texto.json'), JSON.stringify(porPagina));
  await writeFile(indice, JSON.stringify({ bytes, versao: 2, paginas }));
  return paginas.length;
}

for (const { arquivo, drive, bytes } of lista) {
  const destino = join(pasta, arquivo);
  const atual = await stat(destino).catch(() => null);
  if (atual?.size === bytes) console.log(`ok   ${arquivo} (já baixado)`);
  else {
    const dados = await baixarDoDrive(drive);
    if (dados.subarray(0, 5).toString() !== '%PDF-') throw new Error(`${arquivo}: o Drive não devolveu um PDF`);
    if (dados.length !== bytes) throw new Error(`${arquivo}: esperava ${bytes} bytes e veio ${dados.length} (o arquivo no Drive mudou?)`);
    await writeFile(destino, dados);
    console.log(`novo ${arquivo} (${(bytes / 1e6).toFixed(1)} MB)`);
  }
  console.log(`     ${await gerarPaginas(destino, bytes)} páginas em imagem`);
}
