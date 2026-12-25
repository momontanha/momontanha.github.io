# Momontanha — contexto para o Claude

Site do Leandro Cechinel: **relatos** de trilhas, travessias e escaladas, a **croquiteca** do Paraná
e **croquis próprios** (web + PDF versionado). Substitui o antigo `momontanha.wordpress.com`.
Idioma: **português**. Na escalada o Leandro é chamado de **Cechinel**: nos textos de croqui e créditos
de conquista use "Cechinel" (o nome completo, Leandro Cechinel, só em créditos formais como autoria e fotos). O Leandro não mexe em código: ele manda texto, áudio, fotos e linhas
riscadas, e o Claude transforma em arquivos aqui.

## Stack
- **Astro 7** (site estático) · conteúdo em Markdown em `src/content/` · esquemas em `src/content.config.ts`.
- **GitHub Pages** via `.github/workflows/publicar.yml`: todo push na `main` monta o site, gera os PDFs
  (Chromium/Playwright) e publica. PDFs de versões novas (não rascunho) viram **Release** com o nome do arquivo.
- Endereço: `SITE_URL` + `BASE_PATH` (padrão `https://momontanha.github.io` + `/`; repositório `momontanha/momontanha.github.io`, na organização gratuita `momontanha`).
  Com domínio próprio: variáveis do repositório `SITE_URL=https://dominio` e `BASE_PATH=/`, mais o arquivo `public/CNAME`.
- Links internos nas páginas `.astro` sempre com `url('/caminho/')` de `src/lib/util.ts` (respeita o base).
- **Cores e modo escuro:** variáveis em `src/styles/global.css` com `light-dark(claro, escuro)` (`--fundo`, `--superficie`,
  `--tinta`, `--titulo`, `--link`, `--marca`…). O tema segue o sistema; o botão do topo grava `data-tema` (claro/escuro)
  no `localStorage`. Não usar cor fixa (`#fff`) em fundo/texto: usar as variáveis. Impressão/PDF é sempre claro.

## App instalável e offline (PWA)
- `public/manifest.webmanifest` + ícones em `public/icones/` (gerados com PIL a partir do desenho do favicon): o site
  instala como app (Android: "Instalar app"; iPhone: "Adicionar à Tela de Início"); abre em `/offline/`.
- `public/sw.js` (service worker, registrado no `Base.astro`): páginas com rede primeiro e cópia salva como
  reserva (sem cópia → `/offline/`); arquivos com cópia primeiro. Ao mudar o `sw.js`, subir `VERSAO`.
- **Salvar no celular**: botão `[data-offline]` na página do croqui e em `/offline/`; `src/lib/offline.ts` baixa a
  página, fotos, CSS, JS, fontes (latin) e o PDF para o cache `momontanha-croqui-<slug>` e guarda a lista no
  `localStorage`. Quando a `versao` do croqui muda, o botão vira "Atualizar offline".
- `src/pages/offline.astro`: instalar o app + lista dos croquis próprios (salvar, abrir, PDF, remover).
  Croquis da croquiteca que estão no Drive ou em sites de guias não funcionam offline.
- **PDFs de terceiros na croquiteca** (ex.: Piraí do Sul): campo `pdf` do verbete (`arquivo`, `rotulo`, `nome` ao baixar,
  `edicao`, `bytes`, `credito`). O PDF fica no Drive do Leandro (link público, grande demais para o git) e é baixado para
  `public/croquis/` no build por `scripts/baixar-pdfs.mjs`, a partir de `scripts/pdfs-do-drive.json` (id do Drive e tamanho
  exato; o build falha se o Drive devolver outra coisa). O mesmo script vira cada página do PDF em JPEG (`pdftoppm`, pacote
  poppler-utils) em `public/croquis/<nome>/`, e o verbete mostra as páginas na seção "Croquis" (salvas offline junto). O texto de cada página (`pdftotext`, `texto.json`) vai embutido
  na página e alimenta a caixa "Buscar nos croquis" (via, setor, grau; funciona offline; resultado leva a `#p-<n>`). O verbete ganha "Baixar PDF" (`data-baixar-pdf`: com o PDF salvo,
  entrega a cópia do celular) e "Salvar no celular" (cache `momontanha-croqui-croquiteca-<slug>`), e entra em `/offline/`.
  PDF novo: subir no Drive, trocar id/`bytes`/`arquivo` no JSON e `edicao` no verbete (vira "Atualizar offline"). Sempre com crédito.
- Testar: build, servir `dist/` em `localhost`, salvar um croqui, derrubar o servidor e reabrir a página.
  `node scripts/testar-offline.mjs` faz isso com Piraí do Sul (roda em todo PR, workflow `conferir.yml`).

## Comandos
- `npm run build` — site + PDFs em `dist/` (PDFs em `dist/pdf/`).
- `npm run build:site` / `npm run pdfs` — cada etapa separada.
- `npm run dev` — servidor local.

## Coleções
| Pasta | O que é |
|---|---|
| `src/content/relatos/` | Posts do blog. Frontmatter: `titulo`, `data`, `resumo`, `capa`, `tags`, `rascunho`. |
| `src/content/croquiteca/` | Um verbete por setor/montanha: `nome`, `regiao`, `tipo`, `capa`, `links` (`rotulo`, `url`, `tipo`: drive, pdf, guia, wikiloc, mapa, fotos, instagram, formulario, externo), `coordenadas`, `croqui` (slug de um croqui próprio). |
| `src/content/croquis/` | Croquis próprios, dados estruturados (subsetores → blocos → linhas). Viram `/croquis/<slug>/` e `/pdf/<slug>-v<versao>.pdf`. |
| `src/content/paginas/` | Páginas soltas (Sobre). |

Imagens ficam em `src/assets/` (as migradas em `src/assets/wp/`); o Astro converte para WebP no build.
Antes de adicionar foto nova, reduzir para no máximo 1600 px e JPEG qualidade ~80.

## Fluxos

### Relato novo
1. Criar `src/content/relatos/<slug>.md` com o frontmatter acima; fotos em `src/assets/relatos/<slug>/`.
2. Texto do Leandro com revisão leve (manter a voz dele, primeira pessoa). Vídeo do YouTube:
   `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/ID" title="Vídeo" loading="lazy" allowfullscreen></iframe></div>`.
3. Várias imagens seguidas no mesmo parágrafo viram galeria automaticamente.

### Croqui próprio: linha nova ou correção
1. Editar `src/content/croquis/<slug>.md` (adicionar a linha no bloco certo; criar o bloco se precisar).
2. **Sempre** subir a `versao` e adicionar uma entrada em `historico` dizendo o que mudou. O histórico fica só
   no arquivo (controle interno): desde 18/11/2026 ele não aparece na página nem no PDF, a pedido do Leandro.
   - Correção pequena ou linha nova: `0.1 → 0.2`. A série 0.x é o croqui em construção (o Castelinhos foi publicado
     na v0.2, em 18/11/2026). `1.0` só quando o setor estiver completo, com fotos próprias de todos os blocos.
3. Fotos do bloco: `src/assets/croquis/<slug>/<bloco>.jpg` na lista `fotos` do bloco (`imagem`, `credito`).
   Cada linha diz em qual foto está o traço (`foto: 2`; padrão 1). As linhas são numeradas dentro de cada bloco
   (1, 2, 3… na ordem do arquivo; `n` fixa outro número) e o número aparece no início e no topo do traço. Mapas do subsetor vão em `mapas`
   (`desenho` ou `imagem`, `legenda`, `credito`). **Mapas desenhados** (`desenho: <id>`): especificação em
   `src/mapas/<id>.json`, num plano de 960×720 — `blocos` (contorno em pontos, suavizado; `ancora` = id do bloco no
   croqui, ex. `setor-de-cima-caverna`, deixa o bloco escuro e clicável; sem `ancora` = bloco fora do croqui, claro),
   `rotulo` (`x`,`y`,`a` ou `dentro`, `rot`, `tam`, `ancora` = ponto da guia), `trilhas` (`tipo: interditada`),
   `areas` (`clareira`/`pedreira`), `textos` (`estilo`: setor, nota, outro, bloco) e `saidas` (seta `de`→`para`
   + rótulo). Desenhado por `src/components/MapaDesenhado.astro` (vetor, acompanha o modo escuro). Para um setor
   novo: pôr o mapa de referência numa grade de 960×720 e ler as coordenadas. Vídeos/posts do bloco: `links` (`rotulo`, `url`), só na versão web. Nos croquis as imagens saem em JPEG (`format="jpg"`): o Chromium põe
   WebP sem compressão no PDF (68 MB em vez de 9 MB).
4. Linha na foto (`traco`): pontos `x,y` em % da foto, do pé ao topo. Se o Leandro mandar a foto
   riscada (cor forte) + a original: `python3 scripts/extrair_linha.py riscada.jpg --original original.jpg`.
   Conferir o resultado olhando a página gerada.
   **Topo antigo** (página de PDF com foto + linhas coloridas desenhadas por cima, como os croquis de 2013/2015):
   `python3 scripts/importar_topo_antigo.py pagina.png --cores vermelho,amarelo,verde --saida src/assets/croquis/<slug>/<bloco>.jpg`
   recorta a foto, tira o traço de cada cor (início = ponta mais baixa) e apaga as linhas antigas. Precisa de
   `pip install opencv-python-headless`. Conferir lado a lado com o original; em travessia o início pode sair invertido.
5. Créditos: quem conquistou (`conquista`, `ano`) e de onde veio a informação. **Fotos do próprio Leandro vão sem
   crédito** (sem `credito` / sem "Foto: …"); só fotos de terceiros levam crédito. Nunca copiar texto
   ou fotos de croqui de outra pessoa sem crédito e autorização; guias vendidos só entram como link (`tipo: guia`).
   **Fotos de terceiros** (croquis de 2013/2015, posts de outros escaladores): o Leandro decidiu (18/11/2026)
   mantê-las, com crédito em cada foto, até tirar fotos novas no setor. Ao receber foto nova de um bloco,
   trocar a foto antiga e redesenhar as linhas (pedir o risco quando o ângulo mudar muito).
6. **8a.nu:** `oitoa` (URL) na linha vira uma etiqueta "8a.nu" clicável na tabela; `oitoa` no croqui vira o botão
   do topo. O 8a.nu bloqueia acesso automatizado (Cloudflare, 403): não tentar contornar. A lista entra por export
   manual do Leandro (texto copiado da página ou planilha) e passa por
   `python3 scripts/comparar_8a.py lista.tsv [--aplicar]`, que casa com o croqui (nomes normalizados, variantes
   SDS/em pé/extension), aponta duplicatas do 8a.nu e graus divergentes (Font≈V) e, com `--aplicar`, grava os
   links só nas linhas casadas com segurança. O backlog fica no cofre (nota "Castelinhos — backlog de linhas do 8a.nu").
7. **Visual do croqui** (`src/pages/croquis/[slug].astro`): capa com foto cheia (`capa`, `capa_credito`, `capa_posicao`
   para o enquadramento, `subtitulo`), página de abertura com o texto, a ficha e a legenda, foto de ambiente
   (`abertura`: `imagem`, `legenda`, `credito`), índice dos subsetores e, em cada subsetor, `galeria` (fotos de
   escalada: `imagem`, `legenda`, `credito`) antes dos mapas; com 2 fotos, elas ficam lado a lado na mesma altura, cada uma
   com largura proporcional ao formato (retrato e paisagem convivem sem corte). Blocos são cartões; a lista de linhas é
   `src/components/ListaLinhas.astro` (em bloco curto, até 6 linhas e 1 foto, ela fica junto da foto no PDF).
   Títulos em Barlow Condensed, texto em Inter (pacotes @fontsource, embutidos no PDF). **PDF em formato celular**: `scripts/gerar-pdfs.mjs` abre a página a 390 px,
   liga `html.modo-pdf` (tema claro) e imprime em páginas de 390×844 px (`@page movel`; a capa usa `@page capa`, sem
   margem). O PDF fica igual ao site no celular, legível sem zoom. As regras `html.modo-pdf …` no fim do CSS da página
   repetem o layout de celular (as media queries de largura não valem na impressão) e controlam as quebras. O rodapé
   (setor, versão, página) vem das margin boxes do `@page`, com fundo pintado nelas. A impressão pelo navegador
   continua em A4 (`@media print`). Foto boa de escalada ou de paisagem vale ouro: pedir ao Leandro.
8. `rascunho: true` mantém a página fora do sitemap, com `noindex`, e sem botão na croquiteca.
   Tirar o rascunho só quando o Leandro aprovar.

### Croquiteca
- Verbete novo: arquivo em `src/content/croquiteca/` com `regiao` de uma das regiões existentes
  (Anhangava, Serra do Ibitiraquire, Serra do Marumbi, São Luiz do Purunã, Campos Gerais, Lapa, Serra do Quiriri, Litoral).
- Escrever um parágrafo com acesso e o que tem no setor: é esse texto que faz a página aparecer no Google.
- Croquis livres podem ir como PDF servido pelo site (campo `pdf`, ver PWA acima); pagos, só link de compra.

## Git
Trabalhar em branch, abrir PR para `main` e fazer squash merge. O merge na `main` publica o site.

## Origem
`scripts/migrar_wordpress.py` fez a migração única do WordPress (API pública) em 17/11/2026.
Não roda de novo sem necessidade: ele não sobrescreve arquivos que já existem.
