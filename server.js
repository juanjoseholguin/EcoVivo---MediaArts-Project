import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const PORT_B = process.env.PORT_B ? Number(process.env.PORT_B) : 3001;

const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function contentTypeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.html') return 'text/html; charset=utf-8';
  if (ext === '.js') return 'application/javascript; charset=utf-8';
  if (ext === '.css') return 'text/css; charset=utf-8';
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.svg') return 'image/svg+xml; charset=utf-8';
  return 'application/octet-stream';
}

function readFileSafe(filePath) {
  try {
    return fs.readFileSync(filePath);
  } catch {
    return null;
  }
}

function listImagesPublic() {
  // Devuelve {id,url,name,createdAt}
  const files = fs.readdirSync(UPLOADS_DIR);
  const result = [];
  for (const f of files) {
    if (!f.endsWith('.json')) continue;
    const jsonPath = path.join(UPLOADS_DIR, f);
    const raw = fs.readFileSync(jsonPath, 'utf8');
    const meta = JSON.parse(raw);
    // meta: {id,name,file}
    const publicUrl = `/uploads/${encodeURIComponent(meta.file)}`;
    // Meta puede no traer order; evitamos NaN y también evitamos que el nombre sea undefined
    const order = Number(meta.order) || 0;
    result.push({
      id: meta.id,
      name: meta.name || null,
      url: publicUrl,
      createdAt: meta.createdAt || null,
      order,
      startX: Number.isFinite(meta.startX) ? meta.startX : null,
      startY: Number.isFinite(meta.startY) ? meta.startY : null,
      size: Number.isFinite(meta.size) ? meta.size : null,
    });
  }
  // ordenar por order o fecha
  result.sort((a,b)=> (a.order - b.order) || ((a.createdAt||0) - (b.createdAt||0)));
  return result;
}

function handleRequest(req, res) {
  // CORS simple
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;

  // --- API ---
  if (req.method === 'GET' && pathname === '/api/images') {
    const images = listImagesPublic();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ images }));
    return;
  }

  if (req.method === 'POST' && pathname === '/api/upload') {
    // parsea multipart/form-data MUY simple (boundary) para imágenes pequeñas/medias
    // Si tu imagen es muy grande, esto podría fallar. Para tareas sencillas funciona.
    const contentType = req.headers['content-type'] || '';
    const boundaryMatch = contentType.match(/boundary=(.+)$/i);
    if (!boundaryMatch) {
      res.writeHead(400);
      res.end('Missing boundary');
      return;
    }
    const boundary = '--' + boundaryMatch[1];

    let body = Buffer.alloc(0);
    req.on('data', chunk => {
      body = Buffer.concat([body, chunk]);
    });

    req.on('end', () => {
      try {
        const parts = body.toString('binary').split(boundary).slice(1, -1);
        let fileBuf = null;
        let fileName = null;
        let mimeType = null;
        let criaturaName = null;
        let order = 0;
        let startX = null;
        let startY = null;
        let size = null;

        for (const p of parts) {
          const part = p.trim();
          if (!part) continue;
          const headerEnd = part.indexOf('\r\n\r\n');
          if (headerEnd === -1) continue;
          const headerStr = part.slice(0, headerEnd);
          const contentStr = part.slice(headerEnd + 4);

          const headers = headerStr.split('\r\n').map(s => s.trim());
          const disp = headers.find(h => h.toLowerCase().startsWith('content-disposition'));
          if (!disp) continue;

          const nameMatch = disp.match(/name="([^"]+)"/i);
          const fieldName = nameMatch ? nameMatch[1] : null;

          const fileNameMatch = disp.match(/filename="([^"]*)"/i);
          const candidateFileName = fileNameMatch ? fileNameMatch[1] : null;

          if (fieldName === 'name') {
            criaturaName = Buffer.from(contentStr, 'binary').toString('utf8').trim();
          } else if (candidateFileName) {
            fileName = candidateFileName;

            const ctHeader = headers.find(h => h.toLowerCase().startsWith('content-type'));
            mimeType = ctHeader ? ctHeader.split(':').slice(1).join(':').trim() : null;

            // contentStr está en binary, convertimos a Buffer
            // removemos posible sufijo '\r\n' final
            let clean = contentStr;
            if (clean.endsWith('\r\n')) clean = clean.slice(0, -2);
            fileBuf = Buffer.from(clean, 'binary');
          } else if (fieldName === 'order') {
            const t = Buffer.from(contentStr, 'binary').toString('utf8').trim();
            order = Number(t) || 0;
          } else if (fieldName === 'startX') {
            const t = Buffer.from(contentStr, 'binary').toString('utf8').trim();
            startX = Number(t);
          } else if (fieldName === 'startY') {
            const t = Buffer.from(contentStr, 'binary').toString('utf8').trim();
            startY = Number(t);
          } else if (fieldName === 'size') {
            const t = Buffer.from(contentStr, 'binary').toString('utf8').trim();
            size = Number(t);
          }
        }


        if (!fileBuf || !fileName) {
          res.writeHead(400);
          res.end('No file uploaded');
          return;
        }

        const id = randomUUID();
        const ext = path.extname(fileName).toLowerCase() || '.png';
        const safeExts = ['.png','.jpg','.jpeg','.webp','.gif','.svg'];
        const finalExt = safeExts.includes(ext) ? ext : '.png';

        const storedFile = `${id}${finalExt}`;
        const imgPath = path.join(UPLOADS_DIR, storedFile);

        fs.writeFileSync(imgPath, fileBuf);

        const meta = {
          id,
          name: criaturaName && criaturaName.trim() ? criaturaName.trim() : null,
          file: storedFile,
          createdAt: Date.now(),
          order,
          startX: Number.isFinite(startX) ? startX : null,
          startY: Number.isFinite(startY) ? startY : null,
          size: Number.isFinite(size) ? size : null,
        };

        const metaPath = path.join(UPLOADS_DIR, `${id}.json`);
        fs.writeFileSync(metaPath, JSON.stringify(meta), 'utf8');

        res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: true, id, url: `/uploads/${storedFile}` }));
      } catch (e) {
        res.writeHead(500);
        res.end('Upload parse error');
      }
    });
    return;
  }

  // --- Static files ---
  if (pathname === '/' || pathname === '/index.html' || pathname === '/ecosistema_dibujos_vivos.html') {
    const target = path.join(__dirname, 'ecosistema_dibujos_vivos.html');
    const data = readFileSafe(target);
    if (!data) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(data);
    return;
  }

  if (pathname.startsWith('/uploads/')) {
    const rel = pathname.replace('/uploads/', '');
    const filePath = path.join(UPLOADS_DIR, decodeURIComponent(rel));
    if (!fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const data = readFileSafe(filePath);
    if (!data) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentTypeFor(filePath) });
    res.end(data);
    return;
  }

  // fallback: sirve archivos del root
  const filePath = path.join(__dirname, pathname);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const data = readFileSafe(filePath);
    if (!data) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentTypeFor(filePath) });
    res.end(data);
    return;
  }

  res.writeHead(404);
  res.end('Not found');
}

function startServer(port) {
  const server = http.createServer(handleRequest);
  server.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

startServer(PORT);
startServer(PORT_B);

console.log('Uploads stored in:', UPLOADS_DIR);

