import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { exec } from 'child_process';
import { initDatabase, pool, isUsingMockDb } from './db.js';
import { 
  ModelRepository, 
  StudioRepository, 
  PhotoRepository, 
  VideoRepository, 
  SocialLinkRepository 
} from './orm.js';
import { INITIAL_MODELS, INITIAL_STUDIOS } from '../src/data/mockData.js';

dotenv.config({ override: true });

const getPort = () => {
  const portArg = process.argv.find(arg => arg.startsWith('--port='));
  if (portArg) return Number(portArg.split('=')[1]);
  const portIndex = process.argv.indexOf('--port');
  if (portIndex !== -1 && process.argv[portIndex + 1]) return Number(process.argv[portIndex + 1]);
  return Number(process.env.PORT) || 3000;
};
const PORT = getPort();

const app = express();

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve uploads directory statically for uploaded videos and images
const uploadsDir = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

// Helper: Determine MIME type based on file extension
function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.m3u8':
      return 'application/vnd.apple.mpegurl';
    case '.m3u':
      return 'application/x-mpegURL';
    case '.mp4':
    case '.m4v':
      return 'video/mp4';
    case '.webm':
      return 'video/webm';
    case '.ogg':
    case '.ogv':
      return 'video/ogg';
    case '.mov':
      return 'video/quicktime';
    case '.mkv':
      return 'video/x-matroska';
    case '.avi':
      return 'video/x-msvideo';
    case '.ts':
      return 'video/mp2t';
    case '.flv':
      return 'video/x-flv';
    case '.wmv':
      return 'video/x-ms-wmv';
    case '.3gp':
      return 'video/3gpp';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.svg':
      return 'image/svg+xml';
    default:
      return 'video/mp4';
  }
}

// Helper: Normalize file names to handle unicode dashes, en-dashes, em-dashes, and quotation variants
function normalizeFileName(s: string): string {
  return s
    .normalize('NFC')
    .replace(/[\u2010-\u2015\u2212\uFE58\uFE63\uFF0D-]/g, '-')
    .replace(/["'“”‘’]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function findFuzzyMatch(filePath: string): string | null {
  try {
    const dir = path.dirname(filePath);
    const base = path.basename(filePath);
    if (!fs.existsSync(dir)) return null;
    const targetNorm = normalizeFileName(base);
    const files = fs.readdirSync(dir);
    for (const f of files) {
      if (normalizeFileName(f) === targetNorm) {
        return path.join(dir, f);
      }
    }
  } catch {
    // Ignore read errors
  }
  return null;
}

// Helper: Resolve and clean local PC file path (supports E:\..., C:\..., D:\..., file://, uploads/...)
function resolveLocalPath(inputPath: string): string | null {
  if (!inputPath) return null;
  let cleaned = inputPath.trim().replace(/^["']+|["']+$/g, '').trim();
  
  if (cleaned.startsWith('file:///')) {
    cleaned = cleaned.slice(8);
  } else if (cleaned.startsWith('file://')) {
    cleaned = cleaned.slice(7);
  }

  try {
    cleaned = decodeURIComponent(cleaned);
  } catch {
    // Keep as is if decode fails
  }

  // Strip quotes again in case they were URL-encoded
  cleaned = cleaned.replace(/^["']+|["']+$/g, '').trim();

  // Fix missing colon for Windows drive letters like "C\something" or "E\something"
  if (/^[a-zA-Z][\\/][^:]/.test(cleaned)) {
    cleaned = cleaned[0] + ':\\' + cleaned.slice(2);
  }

  // Fix Windows drive letter if leading slash exists (e.g. /C:/Users -> C:/Users or /E:/Videos -> E:/Videos)
  if (/^\/[a-zA-Z]:/.test(cleaned)) {
    cleaned = cleaned.slice(1);
  }

  // Normalize path separators
  cleaned = path.normalize(cleaned);

  // 1. Attempt direct check if file exists on disk
  if (fs.existsSync(cleaned)) {
    return cleaned;
  }

  // 2. Attempt fuzzy match in directory (handles en-dash, em-dash, quotes, unicode differences)
  const fuzzy = findFuzzyMatch(cleaned);
  if (fuzzy && fs.existsSync(fuzzy)) {
    return fuzzy;
  }

  // 3. Attempt path.resolve(cleaned)
  const resolved = path.resolve(cleaned);
  if (fs.existsSync(resolved)) {
    return resolved;
  }
  const fuzzyResolved = findFuzzyMatch(resolved);
  if (fuzzyResolved && fs.existsSync(fuzzyResolved)) {
    return fuzzyResolved;
  }

  // 4. Check if it's inside uploads directory or workspace root
  const cwdResolved = path.resolve(process.cwd(), cleaned);
  if (fs.existsSync(cwdResolved)) {
    return cwdResolved;
  }

  const uploadResolved = path.resolve(uploadsDir, path.basename(cleaned));
  if (fs.existsSync(uploadResolved)) {
    return uploadResolved;
  }

  return cleaned;
}

// Local File Media Streaming API (serves local PC files with HTTP 206 Range seeking support)
const handleVideoStreaming = (req: express.Request, res: express.Response) => {
  try {
    const rawPath = (req.query.path || req.query.videoPath || req.query.file || req.query.url) as string;
    if (!rawPath) {
      return res.status(400).json({ error: 'Path parameter is required' });
    }

    const resolvedPath = resolveLocalPath(rawPath);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      console.warn(`[Local Video] File not found at path: ${resolvedPath || rawPath}`);
      return res.status(404).json({
        error: 'Video not found',
        path: resolvedPath || rawPath,
        message: 'The video file was not found on the local PC disk.',
      });
    }

    const stat = fs.statSync(resolvedPath);
    if (stat.isDirectory()) {
      return res.status(400).json({ error: 'Specified path is a directory, not a file' });
    }

    // Handle local .m3u8 / .m3u playlists: rewrite relative segment URLs so Hls.js requests them via /api/video?path=...
    if (resolvedPath.endsWith('.m3u8') || resolvedPath.endsWith('.m3u')) {
      const playlistDir = path.dirname(resolvedPath);
      const playlistText = fs.readFileSync(resolvedPath, 'utf8');
      const lines = playlistText.split(/\r?\n/);
      const rewrittenLines = lines.map((line) => {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/')) {
          return line;
        }
        const targetPath = path.join(playlistDir, trimmed);
        return `/api/video?path=${encodeURIComponent(targetPath)}`;
      });
      const body = Buffer.from(rewrittenLines.join('\n'), 'utf8');

      res.writeHead(200, {
        'Content-Length': body.length,
        'Content-Type': 'application/vnd.apple.mpegurl',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Origin, X-Requested-With, Content-Type, Accept, Range',
        'Cache-Control': 'no-cache',
      });
      return res.end(body);
    }

    const fileSize = stat.size;
    const mimeType = getMimeType(resolvedPath);
    const range = req.headers.range;

    // Handle HTML5 video seeking with HTTP Range headers (206 Partial Content)
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

      if (start >= fileSize || end >= fileSize || start > end) {
        res.writeHead(416, {
          'Content-Range': `bytes */${fileSize}`,
          'Access-Control-Allow-Origin': '*',
        });
        return res.end();
      }

      const chunkSize = end - start + 1;
      const fileStream = fs.createReadStream(resolvedPath, { start, end });

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': mimeType,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Origin, X-Requested-With, Content-Type, Accept, Range',
        'Cache-Control': 'no-cache',
      });

      fileStream.pipe(res);
    } else {
      // Standard full file streaming (200 OK)
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': mimeType,
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Origin, X-Requested-With, Content-Type, Accept, Range',
        'Cache-Control': 'no-cache',
      });

      fs.createReadStream(resolvedPath).pipe(res);
    }
  } catch (err: any) {
    console.error('[Local Video Streaming Error]', err);
    if (!res.headersSent) {
      return res.status(500).json({ error: err?.message || 'Error streaming local file' });
    }
  }
};

// Route handlers for local video & media streaming
app.get('/api/video', handleVideoStreaming);
app.get('/api/media', handleVideoStreaming);

// Dynamic HLS Playlist Generator (allows playing standalone .ts, .m2ts files seamlessly via Hls.js transmuxer)
const handleHlsPlaylist = (req: express.Request, res: express.Response) => {
  try {
    const rawPath = (req.query.path || req.query.videoPath || req.query.file || req.query.url) as string;
    if (!rawPath) {
      return res.status(400).send('#EXTM3U\n#EXT-X-ERROR: Path parameter required');
    }
    const resolvedPath = resolveLocalPath(rawPath);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      return res.status(404).send('#EXTM3U\n#EXT-X-ERROR: File not found');
    }

    const stat = fs.statSync(resolvedPath);
    const targetDuration = 10800; // 3 hours default target duration
    const streamUrl = `/api/video?path=${encodeURIComponent(resolvedPath)}`;

    const playlist = [
      '#EXTM3U',
      '#EXT-X-VERSION:3',
      `#EXT-X-TARGETDURATION:${targetDuration}`,
      '#EXT-X-MEDIA-SEQUENCE:0',
      '#EXT-X-PLAYLIST-TYPE:VOD',
      `#EXTINF:${targetDuration}.0,`,
      streamUrl,
      '#EXT-X-ENDLIST',
      '',
    ].join('\n');

    res.writeHead(200, {
      'Content-Type': 'application/vnd.apple.mpegurl',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache',
    });
    return res.end(playlist);
  } catch (err: any) {
    return res.status(500).send('#EXTM3U\n#EXT-X-ERROR: ' + (err?.message || 'Internal error'));
  }
};

app.get('/api/video/hls.m3u8', handleHlsPlaylist);
app.get('/api/video/playlist.m3u8', handleHlsPlaylist);

// Local Video File Existence & Metadata Check API
app.get('/api/video/check', (req, res) => {
  try {
    const rawPath = (req.query.path || req.query.videoPath) as string;
    if (!rawPath) {
      return res.status(400).json({ exists: false, error: 'Path parameter is required' });
    }

    const resolved = resolveLocalPath(rawPath);
    if (!resolved || !fs.existsSync(resolved)) {
      return res.json({ exists: false, path: resolved || rawPath });
    }

    const stat = fs.statSync(resolved);
    const mimeType = getMimeType(resolved);
    const sizeInMB = (stat.size / (1024 * 1024)).toFixed(2);

    return res.json({
      exists: true,
      path: resolved,
      fileName: path.basename(resolved),
      sizeBytes: stat.size,
      sizeFormatted: `${sizeInMB} MB`,
      mimeType,
      isFile: stat.isFile(),
    });
  } catch (err: any) {
    return res.status(500).json({ exists: false, error: err?.message });
  }
});

// Helper: Open Native Windows File Picker via PowerShell System.Windows.Forms.OpenFileDialog
function pickFileNativeWindows(options: {
  initialDir?: string;
  title?: string;
  filter?: string;
  type?: 'video' | 'image' | 'all';
}): Promise<string | null> {
  if (process.platform !== 'win32') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let filterStr = 'Video Files (*.mp4;*.mkv;*.webm;*.mov;*.avi;*.ts;*.m4v;*.flv;*.wmv)|*.mp4;*.mkv;*.webm;*.mov;*.avi;*.ts;*.m4v;*.flv;*.wmv|All Files (*.*)|*.*';
    if (options.type === 'image') {
      filterStr = 'Image Files (*.jpg;*.jpeg;*.png;*.webp;*.gif;*.bmp)|*.jpg;*.jpeg;*.png;*.webp;*.gif;*.bmp|All Files (*.*)|*.*';
    } else if (options.filter) {
      filterStr = options.filter;
    }

    const title = (options.title || 'Select Video File from Local PC').replace(/"/g, '`"');
    let initDir = (options.initialDir || '').trim().replace(/^["']+|["']+$/g, '');
    if (initDir && fs.existsSync(initDir)) {
      try {
        const stat = fs.statSync(initDir);
        if (stat.isFile()) {
          initDir = path.dirname(initDir);
        }
      } catch {}
    } else {
      initDir = '';
    }

    const psScript = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
$f = New-Object System.Windows.Forms.OpenFileDialog
$f.Filter = "${filterStr.replace(/"/g, '`"')}"
$f.Title = "${title}"
$init = "${initDir.replace(/\\/g, '\\\\')}"
if ($init -ne "" -and (Test-Path $init)) {
    $f.InitialDirectory = $init
}
$f.ShowHelp = $false
$f.Multiselect = $false
$f.RestoreDirectory = $true
$result = $f.ShowDialog()
if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
    Write-Output $f.FileName
}
`;

    const buffer = Buffer.from(psScript, 'utf16le');
    const encoded = buffer.toString('base64');

    exec(`powershell.exe -NoProfile -NonInteractive -EncodedCommand ${encoded}`, { encoding: 'utf8' }, (err, stdout) => {
      if (err) {
        console.warn('Native file picker error:', err);
        return resolve(null);
      }
      const filePath = stdout.trim();
      resolve(filePath || null);
    });
  });
}

// Native Windows File Picker Endpoint (Opens Windows OpenFileDialog to get 100% accurate full path)
app.all(['/api/video/pick-file', '/api/media/pick-file'], async (req, res) => {
  try {
    const initialDir = (req.body?.initialDir || req.query.initialDir || '') as string;
    const title = (req.body?.title || req.query.title || 'Select Video File from Local PC') as string;
    const type = (req.body?.type || req.query.type || 'video') as 'video' | 'image' | 'all';

    const selectedPath = await pickFileNativeWindows({ initialDir, title, type });
    if (!selectedPath) {
      return res.json({ success: false, cancelled: true });
    }

    const resolved = resolveLocalPath(selectedPath) || selectedPath;
    let sizeFormatted = '0 MB';
    let sizeBytes = 0;
    let mimeType = getMimeType(resolved);

    if (fs.existsSync(resolved)) {
      const stat = fs.statSync(resolved);
      sizeBytes = stat.size;
      sizeFormatted = `${(stat.size / (1024 * 1024)).toFixed(2)} MB`;
    }

    return res.json({
      success: true,
      filePath: resolved,
      fileName: path.basename(resolved),
      directory: path.dirname(resolved),
      sizeBytes,
      sizeFormatted,
      mimeType,
    });
  } catch (err: any) {
    console.error('Error opening native file picker:', err);
    return res.status(500).json({ success: false, error: err?.message });
  }
});

// Locate full path from file name and context hint
app.get('/api/video/locate', (req, res) => {
  try {
    const fileName = (req.query.name || req.query.fileName) as string;
    const hintDir = (req.query.dir || req.query.hintDir || req.query.path) as string;
    if (!fileName) {
      return res.status(400).json({ exists: false, error: 'fileName is required' });
    }

    // 1. Check direct hint dir
    if (hintDir) {
      const cleanDir = hintDir.trim().replace(/^["']+|["']+$/g, '');
      const testPath = path.join(cleanDir, fileName);
      if (fs.existsSync(testPath)) {
        const stat = fs.statSync(testPath);
        return res.json({
          exists: true,
          fullPath: testPath,
          sizeBytes: stat.size,
          sizeFormatted: `${(stat.size / (1024 * 1024)).toFixed(2)} MB`,
        });
      }
    }

    // 2. Check in uploads dir
    const uploadPath = path.join(uploadsDir, fileName);
    if (fs.existsSync(uploadPath)) {
      const stat = fs.statSync(uploadPath);
      return res.json({
        exists: true,
        fullPath: uploadPath,
        sizeBytes: stat.size,
        sizeFormatted: `${(stat.size / (1024 * 1024)).toFixed(2)} MB`,
      });
    }

    return res.json({ exists: false });
  } catch (err: any) {
    return res.status(500).json({ exists: false, error: err?.message });
  }
});

// File Upload API for local video/image storage
app.post('/api/upload', (req, res) => {
  try {
    const { fileName, dataUrl, base64 } = req.body;
    if (!fileName || (!dataUrl && !base64)) {
      return res.status(400).json({ success: false, error: 'fileName and file data are required' });
    }

    const rawData = (dataUrl || base64).replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(rawData, 'base64');
    const cleanBase = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const safeName = `${Date.now()}-${cleanBase}`;
    const filePath = path.join(uploadsDir, safeName);
    
    fs.writeFileSync(filePath, buffer);

    const isVideo = getMimeType(safeName).startsWith('video/');

    return res.json({
      success: true,
      url: isVideo ? `/api/video?path=${encodeURIComponent(filePath)}` : `/uploads/${safeName}`,
      filePath: filePath,
      fileName: safeName,
      sizeBytes: buffer.length,
      mimeType: getMimeType(safeName),
    });
  } catch (err: any) {
    console.error('File upload error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to upload file' });
  }
});

// In-memory fallback store for DB videos when PostgreSQL is offline
const mockVideoBlobs = new Map<
  string,
  {
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    data: Buffer;
    coverData?: string;
    duration?: string;
  }
>();

// Upload video binary directly into PostgreSQL `video_blobs` table
app.post(
  '/api/db-videos/upload',
  express.raw({ type: ['video/*', 'application/octet-stream'], limit: '150mb' }),
  async (req, res) => {
    try {
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buffer.length) {
        return res.status(400).json({ success: false, error: 'Empty video file payload' });
      }

      const rawName = String(req.query.fileName || 'video.mp4').trim();
      const fileName = path.basename(rawName) || 'video.mp4';
      const rawMime = String(req.query.mimeType || req.headers['content-type'] || '').trim();
      const mimeType =
        rawMime && rawMime !== 'application/octet-stream' && rawMime.startsWith('video/')
          ? rawMime.split(';')[0]
          : getMimeType(fileName);
      const duration = req.query.duration ? String(req.query.duration).trim() : '';
      const id = `dbvid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      if (isUsingMockDb()) {
        mockVideoBlobs.set(id, {
          id,
          fileName,
          mimeType,
          sizeBytes: buffer.length,
          data: buffer,
          duration: duration || undefined,
        });
      } else {
        await pool.query(
          `INSERT INTO video_blobs (id, file_name, mime_type, size_bytes, data, duration)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [id, fileName, mimeType, buffer.length, buffer, duration || null]
        );
      }

      return res.status(201).json({
        success: true,
        id,
        url: `/api/db-videos/${id}`,
        coverUrl: `/api/db-videos/${id}/cover`,
        fileName,
        mimeType,
        sizeBytes: buffer.length,
        duration: duration || undefined,
      });
    } catch (err: any) {
      console.error('[DB Video Upload Error]', err);
      return res.status(500).json({ success: false, error: err?.message || 'Failed to store video in PostgreSQL' });
    }
  }
);

// Save extracted cover frame (data URL) for a PostgreSQL video blob
app.post('/api/db-videos/:id/cover', async (req, res) => {
  try {
    const { id } = req.params;
    const coverDataUrl = String(req.body?.coverDataUrl || '').trim();
    const duration = req.body?.duration ? String(req.body.duration).trim() : null;

    if (!coverDataUrl || !coverDataUrl.startsWith('data:image/')) {
      return res.status(400).json({ success: false, error: 'Valid image data URL is required' });
    }

    if (isUsingMockDb()) {
      const entry = mockVideoBlobs.get(id);
      if (!entry) {
        return res.status(404).json({ success: false, error: 'Database video not found' });
      }
      entry.coverData = coverDataUrl;
      if (duration) entry.duration = duration;
    } else {
      const result = await pool.query(
        `UPDATE video_blobs
         SET cover_data = $2,
             duration = COALESCE($3, duration)
         WHERE id = $1
         RETURNING id`,
        [id, coverDataUrl, duration]
      );
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, error: 'Database video not found' });
      }
    }

    return res.json({
      success: true,
      coverUrl: `/api/db-videos/${id}/cover`,
    });
  } catch (err: any) {
    console.error('[DB Video Cover Save Error]', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to save video cover' });
  }
});

// Serve video cover image stored in PostgreSQL `video_blobs`
app.get('/api/db-videos/:id/cover', async (req, res) => {
  try {
    const { id } = req.params;
    let coverData: string | null = null;

    if (isUsingMockDb()) {
      coverData = mockVideoBlobs.get(id)?.coverData || null;
    } else {
      const result = await pool.query('SELECT cover_data FROM video_blobs WHERE id = $1', [id]);
      coverData = result.rows[0]?.cover_data || null;
    }

    if (!coverData) {
      return res.status(404).json({ error: 'Video cover not found' });
    }

    const match = coverData.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      return res.status(400).json({ error: 'Invalid stored cover format' });
    }

    const mimeType = match[1];
    const imageBuffer = Buffer.from(match[2], 'base64');

    res.writeHead(200, {
      'Content-Type': mimeType,
      'Content-Length': imageBuffer.length,
      'Cache-Control': 'public, max-age=86400',
      'Access-Control-Allow-Origin': '*',
    });
    return res.end(imageBuffer);
  } catch (err: any) {
    console.error('[DB Video Cover Serve Error]', err);
    return res.status(500).json({ error: err?.message || 'Failed to load video cover' });
  }
});

// Check metadata of a stored PostgreSQL video
app.get('/api/db-videos/:id/meta', async (req, res) => {
  try {
    const { id } = req.params;
    if (isUsingMockDb()) {
      const entry = mockVideoBlobs.get(id);
      if (!entry) return res.json({ exists: false });
      return res.json({
        exists: true,
        id: entry.id,
        fileName: entry.fileName,
        mimeType: entry.mimeType,
        sizeBytes: entry.sizeBytes,
        sizeFormatted: `${(entry.sizeBytes / (1024 * 1024)).toFixed(2)} MB`,
        hasCover: Boolean(entry.coverData),
        duration: entry.duration,
      });
    }

    const result = await pool.query(
      'SELECT id, file_name, mime_type, size_bytes, (cover_data IS NOT NULL) as has_cover, duration FROM video_blobs WHERE id = $1',
      [id]
    );
    if (result.rows.length === 0) {
      return res.json({ exists: false });
    }
    const row = result.rows[0];
    return res.json({
      exists: true,
      id: row.id,
      fileName: row.file_name,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes,
      sizeFormatted: `${(row.size_bytes / (1024 * 1024)).toFixed(2)} MB`,
      hasCover: row.has_cover,
      duration: row.duration,
    });
  } catch (err: any) {
    return res.status(500).json({ exists: false, error: err?.message });
  }
});

// Stream video directly from PostgreSQL `video_blobs` with HTTP 206 Range seeking support
const handleDbVideoStream = async (req: express.Request, res: express.Response) => {
  try {
    const { id } = req.params;
    let fileSize = 0;
    let mimeType = 'video/mp4';

    if (isUsingMockDb()) {
      const entry = mockVideoBlobs.get(id);
      if (!entry) {
        return res.status(404).json({ error: 'Database video not found' });
      }
      fileSize = entry.sizeBytes;
      mimeType = entry.mimeType || 'video/mp4';

      if (req.method === 'HEAD') {
        res.writeHead(200, {
          'Content-Length': fileSize,
          'Content-Type': mimeType,
          'Accept-Ranges': 'bytes',
          'Access-Control-Allow-Origin': '*',
        });
        return res.end();
      }

      const range = req.headers.range;
      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const maxChunk = 4 * 1024 * 1024;
        const end = parts[1]
          ? Math.min(parseInt(parts[1], 10), fileSize - 1)
          : Math.min(start + maxChunk - 1, fileSize - 1);

        if (isNaN(start) || start >= fileSize || end >= fileSize || start > end) {
          res.writeHead(416, {
            'Content-Range': `bytes */${fileSize}`,
            'Access-Control-Allow-Origin': '*',
          });
          return res.end();
        }

        const chunk = entry.data.subarray(start, end + 1);
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunk.length,
          'Content-Type': mimeType,
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Origin, X-Requested-With, Content-Type, Accept, Range',
          'Cache-Control': 'no-cache',
        });
        return res.end(chunk);
      }

      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': mimeType,
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'no-cache',
      });
      return res.end(entry.data);
    }

    const metaRes = await pool.query(
      'SELECT mime_type, size_bytes FROM video_blobs WHERE id = $1',
      [id]
    );
    if (metaRes.rows.length === 0) {
      return res.status(404).json({ error: 'Database video not found' });
    }

    mimeType = metaRes.rows[0].mime_type || 'video/mp4';
    fileSize = Number(metaRes.rows[0].size_bytes);

    if (req.method === 'HEAD') {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': mimeType,
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*',
      });
      return res.end();
    }

    const range = req.headers.range;
    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const maxChunk = 4 * 1024 * 1024;
      const requestedEnd = parts[1] ? parseInt(parts[1], 10) : Math.min(start + maxChunk - 1, fileSize - 1);
      const end = Math.min(requestedEnd, fileSize - 1);

      if (isNaN(start) || isNaN(end) || start < 0 || start >= fileSize || end >= fileSize || start > end) {
        res.writeHead(416, {
          'Content-Range': `bytes */${fileSize}`,
          'Access-Control-Allow-Origin': '*',
        });
        return res.end();
      }

      const chunkSize = end - start + 1;
      // PostgreSQL SUBSTRING(bytea FROM start FOR len) is 1-indexed
      const chunkRes = await pool.query(
        'SELECT SUBSTRING(data FROM $2::int FOR $3::int) AS chunk FROM video_blobs WHERE id = $1',
        [id, start + 1, chunkSize]
      );
      const chunkBuffer: Buffer = chunkRes.rows[0]?.chunk || Buffer.alloc(0);

      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${start + chunkBuffer.length - 1}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkBuffer.length,
        'Content-Type': mimeType,
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Origin, X-Requested-With, Content-Type, Accept, Range',
        'Cache-Control': 'no-cache',
      });
      return res.end(chunkBuffer);
    }

    const fullRes = await pool.query('SELECT data FROM video_blobs WHERE id = $1', [id]);
    const dataBuffer: Buffer = fullRes.rows[0]?.data || Buffer.alloc(0);

    res.writeHead(200, {
      'Content-Length': dataBuffer.length,
      'Content-Type': mimeType,
      'Accept-Ranges': 'bytes',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Origin, X-Requested-With, Content-Type, Accept, Range',
      'Cache-Control': 'no-cache',
    });
    return res.end(dataBuffer);
  } catch (err: any) {
    console.error('[DB Video Stream Error]', err);
    if (!res.headersSent) {
      return res.status(500).json({ error: err?.message || 'Error streaming database video' });
    }
  }
};

app.get('/api/db-videos/:id', handleDbVideoStream);
app.head('/api/db-videos/:id', handleDbVideoStream);

// Helper to seed initial data if database is empty
async function seedIfEmpty() {
  try {
    if (isUsingMockDb()) {
      const existingModels = await ModelRepository.findAll();
      if (existingModels.length === 0) {
        for (const studio of INITIAL_STUDIOS) {
          await StudioRepository.upsert(studio);
        }
        for (const model of INITIAL_MODELS) {
          await ModelRepository.saveOrUpdate(model);
        }
        console.log(`✅ In-memory catalog seeded with ${INITIAL_MODELS.length} models and ${INITIAL_STUDIOS.length} studios.`);
      }
      return;
    }

    const modelsCountRes = await pool.query('SELECT COUNT(*)::int as count FROM models');
    if (modelsCountRes.rows[0].count === 0) {
      console.log('🌱 Database is empty. Seeding initial catalog from sample data to PostgreSQL...');
      for (const studio of INITIAL_STUDIOS) {
        await StudioRepository.upsert(studio);
      }
      for (const model of INITIAL_MODELS) {
        await ModelRepository.saveOrUpdate(model);
      }
      console.log(`✅ Database auto-seeded with ${INITIAL_MODELS.length} models and ${INITIAL_STUDIOS.length} studios.`);
    }
  } catch (err) {
    console.error('Error during initial seed check:', err);
  }
}

// 1. Health check & database stats
app.get('/api/health', async (req, res) => {
  try {
    if (isUsingMockDb()) {
      const [models, studios] = await Promise.all([
        ModelRepository.findAll(),
        StudioRepository.findAll(),
      ]);
      const photosCount = models.reduce((acc, m) => acc + (m.photos?.length || 0), 0);
      const videosCount = models.reduce((acc, m) => acc + (m.videos?.length || 0), 0);
      const socialsCount = models.reduce((acc, m) => acc + (m.socialLinks?.length || 0), 0);
      return res.json({
        status: 'ok',
        engine: 'In-Memory Mock (PostgreSQL fallback)',
        database: 'in-memory',
        host: 'localhost',
        stats: {
          models: models.length,
          photos: photosCount,
          videos: videosCount,
          studios: studios.length,
          socialLinks: socialsCount,
        },
      });
    }

    const [modelsCnt, photosCnt, videosCnt, studiosCnt, socialsCnt] = await Promise.all([
      pool.query('SELECT COUNT(*)::int as count FROM models'),
      pool.query('SELECT COUNT(*)::int as count FROM photos'),
      pool.query('SELECT COUNT(*)::int as count FROM videos'),
      pool.query('SELECT COUNT(*)::int as count FROM studios'),
      pool.query('SELECT COUNT(*)::int as count FROM social_links'),
    ]);

    let dbName = process.env.PG_DATABASE || 'nexusmedia';
    let dbHost = `${process.env.PG_HOST || 'localhost'}:${process.env.PG_PORT || 5432}`;
    if (process.env.DATABASE_URL) {
      try {
        const parsed = new URL(process.env.DATABASE_URL);
        dbName = parsed.pathname.replace(/^\//, '') || dbName;
        dbHost = parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname;
      } catch {
        // Keep defaults if URL parsing fails
      }
    }

    res.json({
      status: 'ok',
      engine: 'PostgreSQL',
      database: dbName,
      host: dbHost,
      stats: {
        models: modelsCnt.rows[0].count,
        photos: photosCnt.rows[0].count,
        videos: videosCnt.rows[0].count,
        studios: studiosCnt.rows[0].count,
        socialLinks: socialsCnt.rows[0].count,
      },
    });
  } catch (err: any) {
    res.status(500).json({ status: 'error', message: err?.message || 'Database connection error' });
  }
});

// 2. Models API
app.get('/api/models', async (req, res) => {
  try {
    const models = await ModelRepository.findAll();
    res.json(models);
  } catch (err: any) {
    console.error('Failed to fetch models:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/models/:id', async (req, res) => {
  try {
    const model = await ModelRepository.findById(req.params.id);
    if (!model) {
      return res.status(404).json({ error: 'Model not found' });
    }
    res.json(model);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/models', async (req, res) => {
  try {
    const saved = await ModelRepository.saveOrUpdate(req.body);
    res.status(201).json({ success: true, model: saved });
  } catch (err: any) {
    console.error('Failed to create/update model:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/models/:id', async (req, res) => {
  try {
    const saved = await ModelRepository.saveOrUpdate({ ...req.body, id: req.params.id });
    res.json({ success: true, model: saved });
  } catch (err: any) {
    console.error('Failed to update model:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/models/:id', async (req, res) => {
  try {
    const success = await ModelRepository.delete(req.params.id);
    res.json({ success });
  } catch (err: any) {
    console.error('Failed to delete model:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// 3. Videos API (direct collection)
app.get('/api/videos', async (req, res) => {
  try {
    const videos = await VideoRepository.findAll();
    res.json(videos);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Photos API (direct collection)
app.get('/api/photos', async (req, res) => {
  try {
    const photos = await PhotoRepository.findAll();
    res.json(photos);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Studios API
app.get('/api/studios', async (req, res) => {
  try {
    const studios = await StudioRepository.findAll();
    res.json(studios);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/studios', async (req, res) => {
  try {
    const saved = await StudioRepository.upsert(req.body);
    res.json({ success: true, studio: saved });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/studios/:id', async (req, res) => {
  try {
    const success = await StudioRepository.delete(req.params.id);
    res.json({ success });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 6. Social Links API
app.post('/api/social-links', async (req, res) => {
  try {
    const { modelId, links } = req.body;
    if (!modelId) {
      return res.status(400).json({ error: 'modelId is required' });
    }
    await SocialLinkRepository.replaceForModel(modelId, links || []);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Auto-fetch website icon & site metadata for social links
app.get('/api/site-icon', async (req, res) => {
  try {
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) {
      return res.status(400).json({ success: false, error: 'URL is required' });
    }

    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    let parsed: URL;
    try {
      parsed = new URL(normalized);
    } catch {
      return res.status(400).json({ success: false, error: 'Invalid URL' });
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return res.status(400).json({ success: false, error: 'Unsupported protocol' });
    }

    const hostname = parsed.hostname.toLowerCase();
    const isPrivateHost =
      hostname === 'localhost' ||
      hostname === '0.0.0.0' ||
      hostname === '::1' ||
      hostname.endsWith('.local') ||
      /^127\./.test(hostname) ||
      /^10\./.test(hostname) ||
      /^192\.168\./.test(hostname) ||
      /^169\.254\./.test(hostname) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);

    if (isPrivateHost || !hostname.includes('.')) {
      return res.status(400).json({ success: false, error: 'Public website domain required' });
    }

    const googleFavicon = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=128`;
    let bestIconUrl = googleFavicon;
    let siteName = '';

    try {
      const response = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(3500),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      });

      const finalUrl = response.url || parsed.toString();
      const contentType = response.headers.get('content-type') || '';

      if (response.ok && contentType.includes('text/html')) {
        const html = (await response.text()).slice(0, 120000);

        const siteNameMatch =
          html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i) ||
          html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name["']/i);
        if (siteNameMatch?.[1]) {
          siteName = siteNameMatch[1].trim();
        }

        const linkMatches = [...html.matchAll(/<link\b[^>]*>/gi)];
        const candidates: { href: string; score: number }[] = [];

        for (const match of linkMatches) {
          const tag = match[0];
          const relMatch = tag.match(/\brel\s*=\s*["']([^"']+)["']/i);
          const hrefMatch = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i);
          if (!relMatch || !hrefMatch) continue;

          const rel = relMatch[1].toLowerCase();
          const href = hrefMatch[1].trim();
          if (!href) continue;

          const tokens = rel.split(/\s+/);
          const isIcon = tokens.includes('icon') || tokens.includes('apple-touch-icon') || tokens.includes('apple-touch-icon-precomposed');
          if (!isIcon) continue;

          let score = 10;
          if (tokens.includes('apple-touch-icon') || tokens.includes('apple-touch-icon-precomposed')) score += 40;
          if (/\.svg(\?|$)/i.test(href)) score += 30;
          if (/\.png(\?|$)/i.test(href)) score += 20;
          const sizesMatch = tag.match(/\bsizes\s*=\s*["'](\d+)x\d+["']/i);
          if (sizesMatch) {
            score += Math.min(Number(sizesMatch[1]) || 0, 256) / 4;
          }

          try {
            const resolvedHref = new URL(href, finalUrl).toString();
            if (resolvedHref.startsWith('http://') || resolvedHref.startsWith('https://')) {
              candidates.push({ href: resolvedHref, score });
            }
          } catch {
            // Skip malformed icon href
          }
        }

        if (candidates.length > 0) {
          candidates.sort((a, b) => b.score - a.score);
          bestIconUrl = candidates[0].href;
        } else {
          // Verify /favicon.ico if HTML didn't declare link rel=icon
          const rootFavicon = `${new URL(finalUrl).origin}/favicon.ico`;
          try {
            const favRes = await fetch(rootFavicon, { method: 'HEAD', signal: AbortSignal.timeout(1800) });
            const favType = favRes.headers.get('content-type') || '';
            if (favRes.ok && (favType.includes('image') || favType.includes('icon') || favType === '')) {
              bestIconUrl = rootFavicon;
            }
          } catch {
            // Keep Google high-res favicon fallback
          }
        }
      }
    } catch {
      // Remote site blocked scraping or timed out — Google high-res favicon fallback remains active
    }

    return res.json({
      success: true,
      iconUrl: bestIconUrl,
      fallbackIconUrl: googleFavicon,
      domain: hostname,
      siteName,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to resolve website icon' });
  }
});

// 7. Seed / Re-sync API
app.post('/api/seed', async (req, res) => {
  try {
    const modelsToSeed = req.body?.models || INITIAL_MODELS;
    const studiosToSeed = req.body?.studios || INITIAL_STUDIOS;

    for (const studio of studiosToSeed) {
      await StudioRepository.upsert(studio);
    }
    for (const model of modelsToSeed) {
      await ModelRepository.saveOrUpdate(model);
    }

    res.json({
      success: true,
      message: `Database synchronized with ${modelsToSeed.length} models and ${studiosToSeed.length} studios.`,
      count: modelsToSeed.length,
    });
  } catch (err: any) {
    console.error('Error during manual seed:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Start Server
async function start() {
  try {
    await initDatabase();
    await seedIfEmpty();

    if (process.env.NODE_ENV === 'production') {
      const distDir = path.resolve(process.cwd(), 'dist');
      if (fs.existsSync(distDir)) {
        app.use(express.static(distDir));
        app.get('*', (req, res, next) => {
          if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
            return next();
          }
          res.sendFile(path.join(distDir, 'index.html'));
        });
      }
    } else {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: process.env.DISABLE_HMR !== 'true',
        },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    }

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 NexusMedia Unified Server listening on http://0.0.0.0:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();
