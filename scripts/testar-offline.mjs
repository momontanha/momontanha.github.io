// Teste do app offline: serve dist/, salva o verbete de Piraí do Sul no celular (página + PDF),
// derruba o servidor e confere que a página abre e que o PDF baixa sem internet.
// Uso: npm run build (ou pdfs:drive + build:site) e depois `node scripts/testar-offline.mjs`.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(raiz, 'dist');
const [{ arquivo, bytes }] = JSON.parse(await readFile(join(raiz, 'scripts/pdfs-do-drive.json'), 'utf8'));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.xml': 'application/xml' };

const servidor = createServer(async (req, res) => {
  let caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (caminho.endsWith('/')) caminho += 'index.html';
  try {
    const f = join(dist, caminho);
    if ((await stat(f)).isDirectory()) throw new Error();
    res.writeHead(200, { 'content-type': TIPOS[extname(f)] || 'application/octet-stream' });
    res.end(await readFile(f));
  } catch { res.writeHead(404); res.end('404'); }
});
await new Promise((ok) => servidor.listen(4399, ok));
const site = 'http://localhost:4399';
const falhar = (msg) => { console.error(`FALHOU: ${msg}`); process.exit(1); };

const navegador = await chromium.launch();
const contexto = await navegador.newContext({ acceptDownloads: true, viewport: { width: 390, height: 844 } });
const pagina = await contexto.newPage();
let errosOffline = 0, offline = false;
pagina.on('console', (m) => { if (m.type() === 'error') { console.log(`console ${m.type()}: ${m.text()}`); if (offline) errosOffline++; } });
await pagina.goto(`${site}/croquiteca/pirai-do-sul/`);
await pagina.evaluate(() => navigator.serviceWorker.ready);
await pagina.reload();
await pagina.evaluate(() => navigator.serviceWorker.ready);

const [online] = await Promise.all([pagina.waitForEvent('download'), pagina.locator('a[data-baixar-pdf]').click()]);
const tamanhoOnline = (await readFile(await online.path())).length;
if (tamanhoOnline !== bytes) falhar(`download com internet veio com ${tamanhoOnline} bytes`);
console.log(`online: PDF baixado do site (${online.suggestedFilename()})`);
if (await pagina.locator('a[href*="drive.google.com"]').count()) falhar('a página ainda tem link para o Drive');
const nPaginas = await pagina.locator('.paginas-pdf img').count();
if (!nPaginas) falhar('a página não mostra as páginas do PDF');
console.log(`online: ${nPaginas} páginas do PDF na página`);

const botao = pagina.locator('button[data-offline]');
await botao.click();
await pagina.waitForFunction(() => document.querySelector('button[data-offline]')?.dataset.estado === 'salvo', null, { timeout: 180_000 })
  .catch(async () => falhar(`não salvou: ${await botao.innerText()}`));
console.log(`salvo: ${(await botao.innerText()).replace(/\s+/g, ' ')}`);
const noCache = await pagina.evaluate(async (a) => (await (await caches.match(`/croquis/${a}`))?.blob())?.size, arquivo);
if (noCache !== bytes) falhar(`PDF no cache com ${noCache} bytes (esperava ${bytes})`);

// sem internet
await new Promise((ok) => servidor.close(ok));
offline = true;
servidor.closeAllConnections?.();
await pagina.goto(`${site}/croquiteca/pirai-do-sul/`);
if (!(await pagina.locator('h1').innerText()).includes('Piraí')) falhar('página de Piraí não abriu offline');
console.log('offline: página de Piraí abriu');
const imgs = pagina.locator('.paginas-pdf img');
for (let i = 0; i < await imgs.count(); i++) await imgs.nth(i).scrollIntoViewIfNeeded();
const quebradas = await pagina.evaluate(() => [...document.querySelectorAll('.paginas-pdf img')].filter((im) => !im.complete || !im.naturalWidth).length);
if (quebradas) falhar(`${quebradas} páginas do PDF não abriram offline`);
console.log(`offline: as ${await imgs.count()} páginas do PDF aparecem`);

// busca por nome de via, sem internet
await pagina.goto(`${site}/croquiteca/pirai-do-sul/#busca`);
await pagina.locator('#campo-busca').fill('equilibrista');
const resultado = pagina.locator('[data-busca-resultados] a').first();
await resultado.waitFor({ timeout: 5000 }).catch(() => falhar('a busca por "equilibrista" não achou nada'));
const textoResultado = (await resultado.innerText()).replace(/\s+/g, ' ');
if (!/equilibrista/i.test(textoResultado)) falhar(`resultado da busca estranho: ${textoResultado}`);
await resultado.click();
const alvo = new URL(pagina.url()).hash;
if (!/^#p-\d+$/.test(alvo) || !(await pagina.locator(alvo).isVisible())) falhar(`o resultado não levou à página do croqui (${alvo})`);
console.log(`offline: busca "equilibrista" → ${textoResultado} (${alvo})`);

const [download] = await Promise.all([pagina.waitForEvent('download'), pagina.locator('a[data-baixar-pdf]').click()]);
const caminho = await download.path().catch(async (e) => falhar(`download offline: ${e.message} (${await download.failure()}) url=${download.url().slice(0, 40)}`));
const pdf = await readFile(caminho);
if (pdf.length !== bytes || pdf.subarray(0, 5).toString() !== '%PDF-') falhar(`download offline veio com ${pdf.length} bytes`);
console.log(`offline: PDF baixado (${download.suggestedFilename()}, ${(pdf.length / 1e6).toFixed(1)} MB)`);

await pagina.goto(`${site}/offline/`);
const estado = await pagina.locator('button[data-slug="croquiteca-pirai-do-sul"]').innerText();
if (!estado.includes('Salvo')) falhar(`lista offline mostra "${estado}"`);
console.log(`offline: lista mostra Piraí como "${estado.replace(/\s+/g, ' ')}"`);

if (errosOffline) falhar(`${errosOffline} erros no console sem internet (arquivo que não foi salvo?)`);
await navegador.close();
console.log('tudo certo');
