import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { extname, resolve, sep } from 'node:path';

export interface StaticRoutePayload {
  status?: number;
  contentType?: string;
  body: string | Buffer | Uint8Array;
  headers?: Record<string, string>;
}

export type DynamicRouteHandler = (
  req: IncomingMessage,
  res: ServerResponse,
) => void | Promise<void>;

export interface StaticTestServer {
  readonly port: number;
  readonly baseUrl: string;
  readonly origin: string;
  url(pathname: string): string;
  registerRoute(pathname: string, route: StaticRoutePayload | DynamicRouteHandler): void;
  unregisterRoute(pathname: string): void;
  clearRoutes(): void;
  close(): Promise<void>;
}

const MIME_BY_EXT: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

export async function startStaticServer(options?: {
  rootDir?: string;
  port?: number;
}): Promise<StaticTestServer> {
  const rootDir = resolve(options?.rootDir ?? process.cwd());
  const requestedPort = options?.port ?? 0;
  const routes = new Map<string, StaticRoutePayload | DynamicRouteHandler>();

  const server: Server = createServer((req, res) => {
    void (async () => {
      try {
        const parsedUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
        const rawPathname = parsedUrl.pathname;
        let decodedPathname: string;
        try {
          decodedPathname = decodeURIComponent(rawPathname);
        } catch {
          res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Bad Request');
          return;
        }

        const delayMsRaw = parsedUrl.searchParams.get('delayMs');
        const delayMs = delayMsRaw ? Math.min(5_000, Math.max(0, Number(delayMsRaw) || 0)) : 0;
        if (delayMs > 0) {
          await new Promise<void>((r) => setTimeout(r, delayMs));
        }

        const customRoute = routes.get(rawPathname) ?? routes.get(decodedPathname);
        if (customRoute !== undefined) {
          if (typeof customRoute === 'function') {
            await customRoute(req, res);
            return;
          }
          const bodyBuf =
            typeof customRoute.body === 'string'
              ? Buffer.from(customRoute.body, 'utf8')
              : Buffer.from(customRoute.body);
          res.writeHead(customRoute.status ?? 200, {
            'Content-Type': customRoute.contentType ?? 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
            ...customRoute.headers,
          });
          res.end(bodyBuf);
          return;
        }

        const relPath =
          decodedPathname === '/' ? 'site/index.html' : decodedPathname.replace(/^\/+/, '');
        const resolvedPath = resolve(rootDir, relPath);
        if (resolvedPath !== rootDir && !resolvedPath.startsWith(rootDir + sep)) {
          res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Forbidden');
          return;
        }

        let filePath = resolvedPath;
        if (existsSync(filePath) && statSync(filePath).isDirectory()) {
          filePath = resolve(filePath, 'index.html');
        }
        if (!existsSync(filePath) || !statSync(filePath).isFile()) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end(`Not Found: ${decodedPathname}`);
          return;
        }

        const ext = extname(filePath).toLowerCase();
        const contentType = MIME_BY_EXT[ext] ?? 'application/octet-stream';
        const data = readFileSync(filePath);
        res.writeHead(200, {
          'Content-Type': contentType,
          'Cache-Control': 'no-store',
        });
        res.end(data);
      } catch (err) {
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        }
        res.end(err instanceof Error ? err.message : 'Internal Server Error');
      }
    })();
  });

  await new Promise<void>((resolveListen, rejectListen) => {
    server.once('error', rejectListen);
    server.listen(requestedPort, '127.0.0.1', () => {
      server.off('error', rejectListen);
      resolveListen();
    });
  });

  const addr = server.address();
  if (!addr || typeof addr === 'string') {
    throw new Error('Failed to bind static test server on 127.0.0.1');
  }
  const boundPort = addr.port;
  const baseUrl = `http://127.0.0.1:${boundPort}`;

  return {
    port: boundPort,
    baseUrl,
    origin: baseUrl,
    url(pathname: string): string {
      const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
      return `${baseUrl}${normalized}`;
    },
    registerRoute(pathname: string, route: StaticRoutePayload | DynamicRouteHandler): void {
      const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
      routes.set(normalized, route);
    },
    unregisterRoute(pathname: string): void {
      const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
      routes.delete(normalized);
    },
    clearRoutes(): void {
      routes.clear();
    },
    async close(): Promise<void> {
      await new Promise<void>((resolveClose) => {
        server.close(() => resolveClose());
      });
    },
  };
}
