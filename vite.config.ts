import react from '@vitejs/plugin-react';
import type { IncomingMessage } from 'node:http';
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin, type ViteDevServer } from 'vite';

const read = (req: IncomingMessage) =>
  new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

/** В разработке функции из api/ отвечают на /api/* так же, как на хостинге (Request → Response). */
function localApi(): Plugin {
  return {
    name: 'laborant-local-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? '';
        const m = url.match(/^\/api\/([a-z-]+)(?:\?|$)/);
        if (!m) return next();
        try {
          const mod = (await server.ssrLoadModule(`/api/${m[1]}.ts`)) as Record<string, (r: Request) => Promise<Response>>;
          const fn = mod[req.method ?? 'GET'];
          if (!fn) {
            res.statusCode = 405;
            return res.end();
          }
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
          const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
          const response = await fn(new Request(`http://127.0.0.1${url}`, { method: req.method, headers, body: hasBody ? await read(req) : undefined }));
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (e) {
          server.ssrFixStacktrace(e as Error);
          res.statusCode = 500;
          res.end(JSON.stringify({ error: (e as Error).message }));
        }
      });
    },
  };
}

/** Одностраничник к защите из docs/defence попадает в статическую сборку. */
function defenceOnePager(): Plugin {
  return {
    name: 'laborant-defence-onepager',
    closeBundle() {
      const from = fileURLToPath(new URL('./docs/defence/one-pager.html', import.meta.url));
      const to = fileURLToPath(new URL('./dist/docs/defence/one-pager.html', import.meta.url));
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(from, to);
    },
  };
}

/** Критичные шрифты первого экрана: начинают качаться сразу с HTML, а не после JS и CSS. */
function preloadFirstScreenFonts(): Plugin {
  const fonts = [
    'onest-latin-700-normal',
    'onest-latin-600-normal',
    'onest-latin-400-normal',
    'onest-cyrillic-700-normal',
    'onest-cyrillic-600-normal',
    'jetbrains-mono-latin-700-normal',
    'jetbrains-mono-cyrillic-700-normal',
  ];
  return {
    name: 'laborant-preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const links: string[] = [];
        for (const f of fonts) {
          const asset = Object.values(ctx.bundle ?? {}).find(
            (a) => a.type === 'asset' && a.fileName.includes(f) && a.fileName.endsWith('.woff2'),
          );
          if (asset) links.push(`<link rel="preload" href="/${asset.fileName}" as="font" type="font/woff2" crossorigin />`);
        }
        return html.replace('</head>', `    ${links.join('\n    ')}\n  </head>`);
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), localApi(), defenceOnePager(), preloadFirstScreenFonts()],
  build: { outDir: 'dist' },
  ssr: { external: ['pg', '@electric-sql/pglite'] },
});
