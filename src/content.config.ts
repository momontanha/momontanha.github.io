import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Relatos do blog: trilhas, travessias e escaladas. */
const relatos = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/relatos' }),
  schema: ({ image }) =>
    z.object({
      titulo: z.string(),
      data: z.coerce.date(),
      resumo: z.string().optional(),
      capa: image().optional(),
      tags: z.array(z.string()).default([]),
      wp_url: z.string().url().optional(),
      rascunho: z.boolean().default(false),
    }),
});

const tipoLink = z.enum(['drive', 'pdf', 'guia', 'wikiloc', 'mapa', 'fotos', 'instagram', 'formulario', '8a', 'externo']);

/** Croquiteca: um verbete por setor/montanha, com links para croquis, guias e acesso. */
const croquiteca = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/croquiteca' }),
  schema: ({ image }) =>
    z.object({
      nome: z.string(),
      regiao: z.string(),
      tipo: z.string(),
      capa: image().optional(),
      coordenadas: z.tuple([z.number(), z.number()]).optional(),
      /** slug de um croqui próprio em src/content/croquis/ */
      croqui: z.string().optional(),
      links: z
        .array(z.object({ rotulo: z.string(), url: z.string().url(), tipo: tipoLink }))
        .default([]),
      /** PDF de croqui de terceiros servido pelo site (baixar e salvar offline). O arquivo vem do Drive no build:
       *  listar em scripts/pdfs-do-drive.json. `edicao` muda quando sai PDF novo (vira "Atualizar offline"). */
      pdf: z
        .object({
          arquivo: z.string(),
          rotulo: z.string(),
          /** nome do arquivo ao baixar no celular */
          nome: z.string(),
          edicao: z.string(),
          bytes: z.number().int(),
          credito: z.string(),
        })
        .optional(),
      tags: z.array(z.string()).default([]),
      atualizado: z.coerce.date().optional(),
      wp_url: z.string().url().optional(),
    }),
});

const linha = z.object({
  /** número da linha no croqui (aparece na foto e na tabela) */
  n: z.number().int().optional(),
  nome: z.string(),
  /** grau como escrito no croqui: "V4", "V6/7", "projeto", "7a" */
  grau: z.string(),
  saida: z.enum(['em pé', 'sentado']).optional(),
  conquista: z.string().optional(),
  ano: z.union([z.number(), z.string()]).optional(),
  descricao: z.string().optional(),
  /** pontos da linha sobre a foto, em % da largura e da altura: "12,95 18,70 25,40" */
  traco: z.string().optional(),
  /** em qual foto do bloco o traço está (1 = primeira) */
  foto: z.number().int().min(1).default(1),
  /** de onde veio a informação, quando não é do autor */
  fonte: z.string().optional(),
  /** página da linha no 8a.nu (cadenas, graus sugeridos, comentários) */
  oitoa: z.string().url().optional(),
});

/** Croquis próprios: dados estruturados que viram página web e PDF versionado. */
const croquis = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/croquis' }),
  schema: ({ image }) =>
    z.object({
      titulo: z.string(),
      setor: z.string(),
      regiao: z.string(),
      municipio: z.string(),
      tipo: z.string(),
      versao: z.string(),
      atualizado: z.coerce.date(),
      rascunho: z.boolean().default(false),
      /** linha curta abaixo do nome do setor na capa */
      subtitulo: z.string().optional(),
      capa: image().optional(),
      capa_credito: z.string().optional(),
      /** enquadramento da foto da capa (object-position), ex.: "60% 40%" */
      capa_posicao: z.string().default('center'),
      /** foto de paisagem/ambiente da página de abertura */
      abertura: z.object({ imagem: image(), legenda: z.string().optional(), credito: z.string().optional() }).optional(),
      coordenadas: z.tuple([z.number(), z.number()]).optional(),
      escala: z.string().default('V (Hueco)'),
      /** página do setor/crag no 8a.nu */
      oitoa: z.string().url().optional(),
      creditos: z.array(z.string()).default([]),
      subsetores: z.array(
        z.object({
          nome: z.string(),
          descricao: z.string().optional(),
          /** mapas do subsetor: imagem pronta (`imagem`) ou desenho vetorial de src/mapas/<desenho>.json */
          mapas: z.array(z.object({ imagem: image().optional(), desenho: z.string().optional(), legenda: z.string().optional(), credito: z.string().optional() })).default([]),
          /** fotos de escalada/ambiente que abrem o subsetor */
          galeria: z.array(z.object({ imagem: image(), legenda: z.string().optional(), credito: z.string().optional() })).default([]),
          blocos: z.array(
            z.object({
              nome: z.string(),
              descricao: z.string().optional(),
              /** fotos do bloco; cada linha diz em qual foto está o seu traço (campo `foto`) */
              fotos: z.array(z.object({ imagem: image(), credito: z.string().optional() })).default([]),
              /** vídeos, posts e outras referências do bloco */
              links: z.array(z.object({ rotulo: z.string(), url: z.string().url() })).default([]),
              linhas: z.array(linha).default([]),
            }),
          ),
        }),
      ),
      historico: z.array(z.object({ versao: z.string(), data: z.coerce.date(), mudancas: z.string() })),
    }),
});

const paginas = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/paginas' }),
  schema: ({ image }) =>
    z.object({
      titulo: z.string(),
      foto: image().optional(),
      foto_legenda: z.string().optional(),
      wp_url: z.string().url().optional(),
    }),
});

export const collections = { relatos, croquiteca, croquis, paginas };
