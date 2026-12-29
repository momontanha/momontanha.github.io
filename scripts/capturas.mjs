// Fotos das telas principais no tamanho de celular (390×844), modo claro e escuro, para conferir o visual
// sem abrir o site. Roda no PR (workflow conferir.yml), que guarda as imagens como artefato "capturas".
// Uso: npm run build:site e depois `node scripts/capturas.mjs` (imagens em capturas/).
import { createServer } from 'node:http';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(raiz, 'dist');
const saida = join(raiz, 'capturas');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.pdf': 'application/pdf' };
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
await new Promise((ok) => servidor.listen(4398, ok));
await mkdir(saida, { recursive: true });

const telas = [
  ['inicio', '/'],
  ['croquiteca', '/croquiteca/'],
  ['pirai', '/croquiteca/pirai-do-sul/'],
  ['relatos', '/relatos/'],
  ['salvos', '/offline/'],
  ['croqui-castelinhos', '/croquis/castelinhos-anhangava/'],
];
const navegador = await chromium.launch();
for (const esquema of ['light', 'dark']) {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: esquema, serviceWorkers: 'block' });
  const pagina = await contexto.newPage();
  for (const [nome, caminho] of telas) {
    await pagina.goto(`http://localhost:4398${caminho}`, { waitUntil: 'networkidle' });
    await pagina.screenshot({ path: join(saida, `${nome}-${esquema === 'light' ? 'claro' : 'escuro'}.png`) });
  }
  // início rolado até os temas, e o aviso de sem internet
  await pagina.goto('http://localhost:4398/', { waitUntil: 'networkidle' });
  await pagina.evaluate(() => scrollTo(0, 420));
  await pagina.screenshot({ path: join(saida, `inicio-temas-${esquema === 'light' ? 'claro' : 'escuro'}.png`) });
  // sem internet: aviso no topo e croquis não salvos apagados
  await pagina.goto('http://localhost:4398/croquiteca/', { waitUntil: 'networkidle' });
  await contexto.setOffline(true);
  await pagina.evaluate(() => dispatchEvent(new Event('offline')));
  await pagina.screenshot({ path: join(saida, `croquiteca-sem-internet-${esquema === 'light' ? 'claro' : 'escuro'}.png`) });
  await contexto.close();
}
// computador: o menu volta para o topo e as abas somem
const largo = await navegador.newContext({ viewport: { width: 1280, height: 800 } });
const p = await largo.newPage();
await p.goto('http://localhost:4398/', { waitUntil: 'networkidle' });
await p.screenshot({ path: join(saida, 'inicio-computador.png') });
await navegador.close();
servidor.close();
console.log('capturas prontas em capturas/');
