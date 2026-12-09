import { extname } from 'node:path';
import type { APIRoute, GetStaticPaths } from 'astro';
import { getArtFiles, serveZineAsset } from '../lib/zine-art';
import { getZines } from '../lib/zines';

export const getStaticPaths: GetStaticPaths = async ({ routePattern }) => {
  const extension = extname(routePattern);
  return (await getZines()).filter(zine => zine.data.artPages.length).flatMap(zine =>
    getArtFiles(zine).filter(file => extname(file) === extension).map(file => ({
      params: { slug: zine.id, file: file.slice(0, -extension.length) },
      props: { file },
    })));
};

export const GET: APIRoute = ({ params, props }) => serveZineAsset(params.slug!, props.file);
