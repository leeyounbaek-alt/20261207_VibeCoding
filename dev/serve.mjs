// 프로젝트 루트를 http://localhost 로 서빙하는 무의존 정적 서버 (로컬 미리보기·스모크 테스트용)

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize, extname } from 'node:path';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url))); // dev/ 의 부모 = 프로젝트 루트
const PORT = Number(process.env.PORT) || 8123;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const server = createServer(async (req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p === '/') p = '/index.html';
  // 경로 탈출 방지: 정규화 후 루트 밖이면 거부
  const abs = normalize(join(ROOT, p));
  if (!abs.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
  try {
    const body = await readFile(abs);
    res.writeHead(200, { 'content-type': MIME[extname(abs)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404); res.end('not found');
  }
});

server.listen(PORT, () => {
  console.log(`serving ${ROOT}`);
  console.log(`  app     : http://localhost:${PORT}/index.html`);
  console.log(`  preview : http://localhost:${PORT}/dev/preview.html  (목 주입본)`);
});
