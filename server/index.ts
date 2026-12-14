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
  SocialLinkRepository,
  SettingsRepository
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
for (const sub of ['images', 'videos']) {
  const subDir = path.join(uploadsDir, sub);
  if (!fs.existsSync(subDir)) {
    fs.mkdirSync(subDir, { recursive: true });
  }
}

async function persistProjectUploadToDb(relativeWebPath: string, mimeType: string, buffer: Buffer): Promise<void> {
  if (isUsingMockDb() || !relativeWebPath || !buffer?.length) return;
  // Avoid buffering very large video files (> 50MB) into Neon BYTEA queries
  if (buffer.length > 50 * 1024 * 1024) return;
  const cleanRel = relativeWebPath.replace(/^\/+uploads\//, '').replace(/^\/+/, '');
  try {
    await pool.query(
      `INSERT INTO project_upload_files (relative_path, mime_type, size_bytes, data, updated_at)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
       ON CONFLICT (relative_path) DO UPDATE
       SET mime_type = EXCLUDED.mime_type, size_bytes = EXCLUDED.size_bytes, data = EXCLUDED.data, updated_at = CURRENT_TIMESTAMP`,
      [cleanRel, mimeType || 'application/octet-stream', buffer.length, buffer]
    );
  } catch (err: any) {
    console.warn('Failed persisting upload backup to PostgreSQL:', err?.message);
  }
}

async function removeProjectUploadFromDb(relativeWebPath: string): Promise<void> {
  if (isUsingMockDb() || !relativeWebPath) return;
  const cleanRel = relativeWebPath.replace(/^\/+uploads\//, '').replace(/^\/+/, '');
  try {
    await pool.query('DELETE FROM project_upload_files WHERE relative_path = $1', [cleanRel]);
  } catch (err: any) {
    console.warn('Failed removing upload backup from PostgreSQL:', err?.message);
  }
}

async function restoreSingleProjectUploadFromDb(relativeWebPath: string): Promise<boolean> {
  if (isUsingMockDb() || !relativeWebPath) return false;
  const cleanRel = relativeWebPath.replace(/^\/+uploads\//, '').replace(/^\/+/, '');
  const destPath = path.resolve(uploadsDir, cleanRel);
  if (!destPath.startsWith(uploadsDir + path.sep)) return false;
  if (fs.existsSync(destPath)) return true;
  try {
    const res = await pool.query('SELECT data FROM project_upload_files WHERE relative_path = $1', [cleanRel]);
    if (res.rows.length > 0 && res.rows[0].data) {
      const dir = path.dirname(destPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(destPath, res.rows[0].data);
      return true;
    }
  } catch {
    // Ignore DB restore failure
  }
  return false;
}

async function restoreProjectUploadsFromDb(): Promise<void> {
  if (isUsingMockDb()) return;
  try {
    const res = await pool.query('SELECT relative_path, data FROM project_upload_files');
    let restored = 0;
    for (const row of res.rows) {
      const cleanRel = String(row.relative_path || '').replace(/^\/+/, '');
      if (!cleanRel || !row.data) continue;
      const destPath = path.resolve(uploadsDir, cleanRel);
      if (!destPath.startsWith(uploadsDir + path.sep)) continue;
      if (!fs.existsSync(destPath)) {
        const dir = path.dirname(destPath);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(destPath, row.data);
        restored++;
      }
    }
    if (restored > 0) {
      console.log(`📂 Restored ${restored} uploaded media file(s) to /uploads from PostgreSQL.`);
    }
  } catch (err: any) {
    console.warn('Failed restoring /uploads from PostgreSQL:', err?.message);
  }
}

app.use('/uploads', async (req, _res, next) => {
  try {
    const reqRel = decodeURIComponent(req.path || '').replace(/^\/+/, '');
    if (reqRel) {
      const destPath = path.resolve(uploadsDir, reqRel);
      if (destPath.startsWith(uploadsDir + path.sep) && !fs.existsSync(destPath)) {
        await restoreSingleProjectUploadFromDb(reqRel);
      }
    }
  } catch {
    // Continue to static handler
  }
  next();
});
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

// Helper: Resolve and clean local PC file path (supports E:\..., C:\..., D:\..., file://, /uploads/...)
function resolveLocalPath(inputPath: string): string | null {
  if (!inputPath) return null;
  let cleaned = inputPath.trim().replace(/^["']+|["']+$/g, '').trim();

  // Extract inner path if wrapped in /api/video?path=... or /api/media?path=...
  if (cleaned.startsWith('/api/video') || cleaned.startsWith('/api/media')) {
    try {
      const parsed = new URL(cleaned, 'http://localhost');
      const inner =
        parsed.searchParams.get('path') ||
        parsed.searchParams.get('videoPath') ||
        parsed.searchParams.get('file') ||
        parsed.searchParams.get('url');
      if (inner) cleaned = inner.trim();
    } catch {
      // Keep as is
    }
  }
  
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

  // Check project /uploads/... web paths first (including nested /uploads/models/{name}/videos/...)
  const unixSlashes = cleaned.replace(/\\/g, '/').split('?')[0].split('#')[0];
  if (unixSlashes.startsWith('/uploads/') || unixSlashes.startsWith('uploads/')) {
    const relUpload = unixSlashes.startsWith('/uploads/')
      ? unixSlashes.slice('/uploads/'.length)
      : unixSlashes.slice('uploads/'.length);
    const candidateUpload = path.resolve(uploadsDir, relUpload);
    if (
      candidateUpload.startsWith(uploadsDir + path.sep) &&
      fs.existsSync(candidateUpload)
    ) {
      return candidateUpload;
    }
    const fuzzyUpload = findFuzzyMatch(candidateUpload);
    if (
      fuzzyUpload &&
      fuzzyUpload.startsWith(uploadsDir + path.sep) &&
      fs.existsSync(fuzzyUpload)
    ) {
      return fuzzyUpload;
    }
  }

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

  // 4. Check if it's inside workspace root or uploads directory
  const cwdRelative = cleaned.replace(/^[/\\]+/, '');
  const cwdResolved = path.resolve(process.cwd(), cwdRelative);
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

let cachedWindowsInteractive: boolean | null = null;

function isLoopbackIp(ip?: string | null): boolean {
  if (!ip) return false;
  const normalized = ip.trim().replace(/^::ffff:/, '').toLowerCase();
  return normalized === '127.0.0.1' || normalized === '::1' || normalized === 'localhost';
}

function isLoopbackRequest(req: express.Request): boolean {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    const firstHop = String(Array.isArray(forwarded) ? forwarded[0] : forwarded)
      .split(',')[0]
      .trim();
    if (!isLoopbackIp(firstHop)) {
      return false;
    }
  }
  const remote = req.socket?.remoteAddress || req.ip || '';
  return isLoopbackIp(remote);
}

function checkWindowsUserInteractive(): Promise<boolean> {
  if (process.platform !== 'win32') {
    return Promise.resolve(false);
  }
  if (cachedWindowsInteractive !== null) {
    return Promise.resolve(cachedWindowsInteractive);
  }
  return new Promise((resolve) => {
    exec(
      'powershell.exe -NoProfile -NonInteractive -Command "[Environment]::UserInteractive"',
      { encoding: 'utf8', timeout: 4000 },
      (err, stdout) => {
        if (err) {
          cachedWindowsInteractive = false;
          return resolve(false);
        }
        const isInteractive = stdout.trim().toLowerCase() === 'true';
        cachedWindowsInteractive = isInteractive;
        return resolve(isInteractive);
      }
    );
  });
}

// Helper: Open Native Windows File Picker via PowerShell System.Windows.Forms.OpenFileDialog
function pickFileNativeWindows(options: {
  initialDir?: string;
  title?: string;
  filter?: string;
  type?: 'video' | 'image' | 'all';
}): Promise<{ status: 'ok' | 'cancelled' | 'unsupported' | 'error'; filePath?: string; error?: string }> {
  if (process.platform !== 'win32') {
    return Promise.resolve({ status: 'unsupported' });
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
if (-not [Environment]::UserInteractive) {
    Write-Output "__UNSUPPORTED__"
    exit 0
}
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
    Write-Output ("__OK__:" + $f.FileName)
} elseif ($result -eq [System.Windows.Forms.DialogResult]::Cancel) {
    Write-Output "__CANCELLED__"
} else {
    Write-Output "__UNSUPPORTED__"
}
`;

    const buffer = Buffer.from(psScript, 'utf16le');
    const encoded = buffer.toString('base64');

    exec(
      `powershell.exe -NoProfile -NonInteractive -EncodedCommand ${encoded}`,
      { encoding: 'utf8', timeout: 120000 },
      (err, stdout) => {
        if (err) {
          console.warn('Native file picker error:', err);
          return resolve({ status: 'error', error: err.message });
        }
        const out = stdout.trim();
        if (out.startsWith('__OK__:')) {
          const pickedPath = out.slice('__OK__:'.length).trim();
          return resolve(pickedPath ? { status: 'ok', filePath: pickedPath } : { status: 'cancelled' });
        }
        if (out === '__CANCELLED__') {
          return resolve({ status: 'cancelled' });
        }
        if (out === '__UNSUPPORTED__' || !out) {
          return resolve({ status: 'unsupported' });
        }
        return resolve({ status: 'ok', filePath: out });
      }
    );
  });
}

app.get(['/api/video/pick-file/status', '/api/media/pick-file/status'], async (req, res) => {
  try {
    const isWin = process.platform === 'win32';
    const isLocal = isLoopbackRequest(req);
    const isInteractive = isWin && isLocal ? await checkWindowsUserInteractive() : false;
    return res.json({
      nativeSupported: Boolean(isWin && isLocal && isInteractive),
      platform: process.platform,
    });
  } catch {
    return res.json({ nativeSupported: false, platform: process.platform });
  }
});

// Native Windows File Picker Endpoint (Opens Windows OpenFileDialog to get 100% accurate full path)
app.all(['/api/video/pick-file', '/api/media/pick-file'], async (req, res) => {
  try {
    const initialDir = (req.body?.initialDir || req.query.initialDir || '') as string;
    const title = (req.body?.title || req.query.title || 'Select Video File from Local PC') as string;
    const type = (req.body?.type || req.query.type || 'video') as 'video' | 'image' | 'all';

    if (process.platform !== 'win32' || !isLoopbackRequest(req) || !(await checkWindowsUserInteractive())) {
      return res.json({ success: false, unsupported: true, cancelled: false });
    }

    const picked = await pickFileNativeWindows({ initialDir, title, type });
    if (picked.status === 'cancelled') {
      return res.json({ success: false, cancelled: true });
    }
    if (picked.status !== 'ok' || !picked.filePath) {
      return res.json({
        success: false,
        unsupported: true,
        cancelled: false,
        error: picked.error || 'Native file picker is unavailable in this environment',
      });
    }

    const resolved = resolveLocalPath(picked.filePath) || picked.filePath;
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
    return res.json({ success: false, unsupported: true, cancelled: false, error: err?.message });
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

// File Upload API for local video/image storage (Base64 JSON)
app.post('/api/upload', async (req, res) => {
  try {
    const { fileName, dataUrl, base64, modelName } = req.body;
    if (!fileName || (!dataUrl && !base64)) {
      return res.status(400).json({ success: false, error: 'fileName and file data are required' });
    }

    const rawData = (dataUrl || base64).replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(rawData, 'base64');
    const cleanBase = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const safeName = `${Date.now()}-${cleanBase}`;
    const isVideo = getMimeType(safeName).startsWith('video/');
    const subFolder = isVideo ? 'videos' : 'images';

    let targetDir = path.resolve(uploadsDir, subFolder);
    if (modelName && typeof modelName === 'string' && modelName.trim()) {
      const cleanModel = modelName.trim().replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase();
      targetDir = path.resolve(uploadsDir, 'models', cleanModel, subFolder);
    }

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const filePath = path.join(targetDir, safeName);
    fs.writeFileSync(filePath, buffer);

    const relativeWebPath = path.relative(uploadsDir, filePath).replace(/\\/g, '/');
    const mimeType = getMimeType(safeName);
    await persistProjectUploadToDb(relativeWebPath, mimeType, buffer);

    return res.json({
      success: true,
      url: `/uploads/${relativeWebPath}`,
      streamUrl: isVideo ? `/api/video?path=${encodeURIComponent(filePath)}` : `/uploads/${relativeWebPath}`,
      relativePath: `/uploads/${relativeWebPath}`,
      filePath: filePath,
      fileName: safeName,
      sizeBytes: buffer.length,
      mimeType,
    });
  } catch (err: any) {
    console.error('File upload error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to upload file' });
  }
});

// Raw binary upload API for large images/videos (up to 500MB) saved directly to project /uploads
app.post(
  '/api/upload/raw',
  express.raw({ type: '*/*', limit: '500mb' }),
  async (req, res) => {
    try {
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buffer.length) {
        return res.status(400).json({ success: false, error: 'Empty file payload' });
      }

      const rawName = String(req.query.fileName || 'upload.bin').trim();
      const modelName = req.query.modelName ? String(req.query.modelName) : '';
      const cleanBase = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, '_') || 'upload.bin';
      const safeName = `${Date.now()}-${cleanBase}`;
      const isVideo = getMimeType(safeName).startsWith('video/');
      const subFolder = isVideo ? 'videos' : 'images';

      let targetDir = path.resolve(uploadsDir, subFolder);
      if (modelName && modelName.trim()) {
        const cleanModel = modelName.trim().replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase();
        targetDir = path.resolve(uploadsDir, 'models', cleanModel, subFolder);
      }

      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const filePath = path.join(targetDir, safeName);
      fs.writeFileSync(filePath, buffer);

      const relativeWebPath = path.relative(uploadsDir, filePath).replace(/\\/g, '/');
      const mimeType = getMimeType(safeName);
      await persistProjectUploadToDb(relativeWebPath, mimeType, buffer);

      return res.json({
        success: true,
        url: `/uploads/${relativeWebPath}`,
        streamUrl: isVideo ? `/api/video?path=${encodeURIComponent(filePath)}` : `/uploads/${relativeWebPath}`,
        relativePath: `/uploads/${relativeWebPath}`,
        filePath,
        fileName: safeName,
        sizeBytes: buffer.length,
        mimeType,
      });
    } catch (err: any) {
      console.error('Raw file upload error:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Failed to upload file' });
    }
  }
);

// Chunked binary upload API for large videos behind Nginx / Cloud Run request size limits
app.post(
  '/api/upload/chunk',
  express.raw({ type: '*/*', limit: '20mb' }),
  async (req, res) => {
    try {
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buffer.length) {
        return res.status(400).json({ success: false, error: 'Empty chunk payload' });
      }

      const uploadId = String(req.query.uploadId || '').replace(/[^a-zA-Z0-9_-]/g, '');
      const chunkIndex = Number(req.query.chunkIndex);
      const totalChunks = Number(req.query.totalChunks);
      if (!uploadId || !Number.isInteger(chunkIndex) || !Number.isInteger(totalChunks) || totalChunks < 1 || chunkIndex < 0 || chunkIndex >= totalChunks) {
        return res.status(400).json({ success: false, error: 'Invalid chunk metadata' });
      }

      const tmpRoot = path.resolve(uploadsDir, '.tmp');
      const chunkDir = path.resolve(tmpRoot, uploadId);
      if (!chunkDir.startsWith(tmpRoot + path.sep)) {
        return res.status(400).json({ success: false, error: 'Invalid uploadId' });
      }
      if (!fs.existsSync(chunkDir)) {
        fs.mkdirSync(chunkDir, { recursive: true });
      }

      const chunkPath = path.join(chunkDir, `chunk-${String(chunkIndex).padStart(6, '0')}`);
      fs.writeFileSync(chunkPath, buffer);

      if (chunkIndex < totalChunks - 1) {
        return res.json({ success: true, completed: false, chunkIndex, totalChunks });
      }

      const rawName = String(req.query.fileName || 'upload.bin').trim();
      const modelName = req.query.modelName ? String(req.query.modelName) : '';
      const cleanBase = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, '_') || 'upload.bin';
      const safeName = `${Date.now()}-${cleanBase}`;
      const isVideo = getMimeType(safeName).startsWith('video/');
      const subFolder = isVideo ? 'videos' : 'images';

      let targetDir = path.resolve(uploadsDir, subFolder);
      if (modelName && modelName.trim()) {
        const cleanModel = modelName.trim().replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase();
        targetDir = path.resolve(uploadsDir, 'models', cleanModel, subFolder);
      }
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      const filePath = path.join(targetDir, safeName);
      const fd = fs.openSync(filePath, 'w');
      let totalSize = 0;
      try {
        for (let i = 0; i < totalChunks; i++) {
          const partPath = path.join(chunkDir, `chunk-${String(i).padStart(6, '0')}`);
          if (!fs.existsSync(partPath)) {
            throw new Error(`Missing upload chunk ${i + 1}/${totalChunks}`);
          }
          const partBuf = fs.readFileSync(partPath);
          fs.writeSync(fd, partBuf);
          totalSize += partBuf.length;
        }
      } finally {
        fs.closeSync(fd);
        try {
          fs.rmSync(chunkDir, { recursive: true, force: true });
        } catch {}
      }

      const relativeWebPath = path.relative(uploadsDir, filePath).replace(/\\/g, '/');
      const mimeType = getMimeType(safeName);
      if (totalSize <= 50 * 1024 * 1024) {
        await persistProjectUploadToDb(relativeWebPath, mimeType, fs.readFileSync(filePath));
      }

      return res.json({
        success: true,
        completed: true,
        url: `/uploads/${relativeWebPath}`,
        streamUrl: isVideo ? `/api/video?path=${encodeURIComponent(filePath)}` : `/uploads/${relativeWebPath}`,
        relativePath: `/uploads/${relativeWebPath}`,
        filePath,
        fileName: safeName,
        sizeBytes: totalSize,
        mimeType,
      });
    } catch (err: any) {
      console.error('Chunked file upload error:', err);
      return res.status(500).json({ success: false, error: err?.message || 'Failed to upload video chunks' });
    }
  }
);

// Copy an existing local disk file into the project /uploads folder (used for Local PC videos & local images)
// For Local PC video files, verifies the destination copy and removes the original source file.
app.post('/api/uploads/copy-local', async (req, res) => {
  try {
    const rawSource = String(req.body?.sourcePath || '').trim();
    const modelName = typeof req.body?.modelName === 'string' ? req.body.modelName.trim() : '';
    const mediaKind = req.body?.mediaKind === 'video' ? 'video' : 'image';
    const shouldRemoveOrigin = mediaKind === 'video' && req.body?.removeOrigin !== false;

    if (!rawSource) {
      return res.status(400).json({ success: false, error: 'sourcePath is required' });
    }

    const unix = rawSource.replace(/\\/g, '/').split('?')[0].split('#')[0];
    if (unix.startsWith('/uploads/') || unix.startsWith('uploads/')) {
      return res.json({
        success: true,
        copied: false,
        originRemoved: false,
        url: unix.startsWith('/') ? unix : `/${unix}`,
      });
    }

    const resolvedSource = resolveLocalPath(rawSource);
    if (!resolvedSource || !fs.existsSync(resolvedSource)) {
      return res.json({
        success: true,
        copied: false,
        originRemoved: false,
        url: rawSource,
      });
    }

    const stat = fs.statSync(resolvedSource);
    if (!stat.isFile()) {
      return res.json({
        success: true,
        copied: false,
        originRemoved: false,
        url: rawSource,
      });
    }

    // If already inside uploadsDir, return its /uploads/... URL directly without deleting it
    if (resolvedSource.startsWith(uploadsDir + path.sep)) {
      const rel = path.relative(uploadsDir, resolvedSource).replace(/\\/g, '/');
      return res.json({
        success: true,
        copied: false,
        originRemoved: false,
        url: `/uploads/${rel}`,
      });
    }

    const baseName = path.basename(resolvedSource).replace(/[^a-zA-Z0-9._-]/g, '_') || `${mediaKind}.bin`;
    const safeName = `${Date.now()}-${baseName}`;
    const detectedMime = getMimeType(safeName);
    const subFolder = mediaKind === 'video' || detectedMime.startsWith('video/') ? 'videos' : 'images';

    let targetDir = path.resolve(uploadsDir, subFolder);
    if (modelName) {
      const cleanModel = modelName.replace(/[^a-zA-Z0-9._-]/g, '_').toLowerCase();
      targetDir = path.resolve(uploadsDir, 'models', cleanModel, subFolder);
    }

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const destPath = path.join(targetDir, safeName);
    fs.copyFileSync(resolvedSource, destPath);
    const relativeWebPath = path.relative(uploadsDir, destPath).replace(/\\/g, '/');

    try {
      await persistProjectUploadToDb(relativeWebPath, detectedMime, fs.readFileSync(destPath));
    } catch {
      // Non-fatal if DB backup write fails
    }

    let originRemoved = false;
    let originRemoveError: string | undefined;
    if (shouldRemoveOrigin && path.resolve(resolvedSource) !== path.resolve(destPath)) {
      try {
        const destStat = fs.statSync(destPath);
        if (destStat.isFile() && destStat.size === stat.size) {
          fs.unlinkSync(resolvedSource);
          originRemoved = true;
        } else {
          originRemoveError = 'Destination verification mismatch; origin file preserved';
        }
      } catch (unlinkErr: any) {
        originRemoveError = unlinkErr?.message || 'Failed removing original local video file';
        console.warn('Could not remove original local video file after copy:', unlinkErr);
      }
    }

    return res.json({
      success: true,
      copied: true,
      originRemoved,
      ...(originRemoved ? { removedOriginPath: resolvedSource } : {}),
      ...(originRemoveError ? { originRemoveError } : {}),
      url: `/uploads/${relativeWebPath}`,
      relativePath: `/uploads/${relativeWebPath}`,
      fileName: safeName,
      sizeBytes: stat.size,
    });
  } catch (err: any) {
    console.error('Copy local file error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed copying local file' });
  }
});

// List all files & folders in the project /uploads directory + project root overview
app.get('/api/uploads', (req, res) => {
  try {
    const folders: string[] = [];
    const files: Array<{
      name: string;
      relativePath: string;
      url: string;
      folder: string;
      modelFolder: string;
      mediaType: 'image' | 'video' | 'other';
      sizeBytes: number;
      sizeFormatted: string;
      mimeType: string;
      modifiedAt: string;
    }> = [];

    const ignoredNames = new Set(['readme.md', '.gitkeep', '.ds_store', 'thumbs.db']);
    const isMediaExt = (name: string) => {
      const ext = path.extname(name).toLowerCase();
      return [
        '.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.bmp', '.avif',
        '.mp4', '.m4v', '.webm', '.ogg', '.ogv', '.mov', '.mkv', '.avi', '.ts', '.m2ts', '.flv', '.wmv', '.3gp', '.m3u8'
      ].includes(ext);
    };

    const walkMediaDir = (baseDir: string, webPrefix: string, folderPrefix: string) => {
      const walk = (dir: string) => {
        if (!fs.existsSync(dir)) return;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (ignoredNames.has(entry.name.toLowerCase())) continue;
          const fullPath = path.join(dir, entry.name);
          const rel = path.relative(baseDir, fullPath).replace(/\\/g, '/');
          if (entry.isDirectory()) {
            folders.push(`${folderPrefix}/${rel}`);
            walk(fullPath);
          } else if (entry.isFile() && isMediaExt(entry.name)) {
            const stat = fs.statSync(fullPath);
            const mimeType = getMimeType(entry.name);
            const mediaType: 'image' | 'video' | 'other' = mimeType.startsWith('image/')
              ? 'image'
              : mimeType.startsWith('video/') || mimeType.includes('mpegurl')
              ? 'video'
              : 'other';
            const parts = rel.split('/');
            const modelFolder = folderPrefix === '/uploads' && parts[0] === 'models' && parts[1] ? parts[1] : '';
            const folderRel = path.dirname(rel).replace(/\\/g, '/');
            const sizeInMB = stat.size / (1024 * 1024);
            const sizeFormatted =
              sizeInMB >= 1 ? `${sizeInMB.toFixed(2)} MB` : `${Math.max(1, Math.round(stat.size / 1024))} KB`;

            files.push({
              name: entry.name,
              relativePath: `${folderPrefix}/${rel}`,
              url: webPrefix ? `${webPrefix}/${rel}` : `/${rel}`,
              folder: folderRel === '.' ? folderPrefix : `${folderPrefix}/${folderRel}`,
              modelFolder,
              mediaType,
              sizeBytes: stat.size,
              sizeFormatted,
              mimeType,
              modifiedAt: stat.mtime.toISOString(),
            });
          }
        }
      };
      walk(baseDir);
    };

    walkMediaDir(uploadsDir, '/uploads', '/uploads');
    const publicDir = path.resolve(process.cwd(), 'public');
    if (fs.existsSync(publicDir)) {
      walkMediaDir(publicDir, '', '/public');
    }

    files.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));

    let rootEntries: Array<{ name: string; type: 'dir' | 'file' }> = [];
    try {
      rootEntries = fs
        .readdirSync(process.cwd(), { withFileTypes: true })
        .filter((e) => !['node_modules', '.git', 'dist', '.next'].includes(e.name) && !e.name.startsWith('.'))
        .map((e) => ({
          name: e.name,
          type: e.isDirectory() ? ('dir' as const) : ('file' as const),
        }))
        .sort((a, b) => {
          if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
    } catch {
      rootEntries = [];
    }

    const folderList = ['/uploads', ...folders.filter((f) => f !== '/uploads')];
    if (fs.existsSync(publicDir) && !folderList.includes('/public')) {
      folderList.push('/public');
    }

    return res.json({
      success: true,
      root: '/uploads',
      projectRoot: process.cwd(),
      uploadsRoot: uploadsDir,
      rootEntries,
      folders: Array.from(new Set(folderList)).sort(),
      files,
    });
  } catch (err: any) {
    console.error('List uploads error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to list project uploads' });
  }
});

// Resolve an upload URL/path safely inside the project /uploads directory
function resolveSafeProjectUploadFile(rawTarget: string): { resolved: string | null; isWithinUploads: boolean } {
  if (!rawTarget || typeof rawTarget !== 'string') {
    return { resolved: null, isWithinUploads: false };
  }

  let candidate = rawTarget.trim().replace(/^["']+|["']+$/g, '').trim();
  if (!candidate) return { resolved: null, isWithinUploads: false };

  // Extract inner path if wrapped in /api/video?path=... or full http(s) URL
  if (candidate.startsWith('http://') || candidate.startsWith('https://') || candidate.startsWith('/api/')) {
    try {
      const parsed = new URL(candidate, 'http://localhost');
      if (parsed.pathname === '/api/video' || parsed.pathname === '/api/media') {
        const inner =
          parsed.searchParams.get('path') ||
          parsed.searchParams.get('videoPath') ||
          parsed.searchParams.get('file') ||
          parsed.searchParams.get('url') ||
          '';
        candidate = inner.trim();
      } else if (parsed.pathname.startsWith('/uploads/')) {
        candidate = parsed.pathname;
      } else {
        return { resolved: null, isWithinUploads: false };
      }
    } catch {
      return { resolved: null, isWithinUploads: false };
    }
  }

  try {
    candidate = decodeURIComponent(candidate);
  } catch {
    // Keep as-is
  }
  candidate = candidate.trim().replace(/^["']+|["']+$/g, '').trim();

  // Strip query/hash suffix on /uploads/... URLs
  if (candidate.startsWith('/uploads/') || candidate.startsWith('uploads/')) {
    candidate = candidate.split('?')[0].split('#')[0];
  }

  let resolved: string;
  if (candidate.startsWith('/uploads/')) {
    resolved = path.resolve(uploadsDir, candidate.slice('/uploads/'.length));
  } else if (candidate.startsWith('uploads/')) {
    resolved = path.resolve(uploadsDir, candidate.slice('uploads/'.length));
  } else {
    resolved = path.resolve(candidate);
  }

  const isWithinUploads =
    resolved !== uploadsDir && resolved.startsWith(uploadsDir + path.sep);

  return { resolved: isWithinUploads ? resolved : null, isWithinUploads };
}

const handleDeleteProjectUpload = async (req: express.Request, res: express.Response) => {
  try {
    const rawTarget = String(
      req.body?.url ||
        req.body?.relativePath ||
        req.body?.filePath ||
        req.query?.url ||
        req.query?.relativePath ||
        req.query?.path ||
        ''
    ).trim();

    if (!rawTarget) {
      return res.status(400).json({ success: false, error: 'Upload path or URL is required' });
    }

    const { resolved, isWithinUploads } = resolveSafeProjectUploadFile(rawTarget);
    if (!isWithinUploads || !resolved) {
      return res.status(400).json({
        success: false,
        error: 'Target file must be inside the project /uploads directory',
      });
    }

    const rel = path.relative(uploadsDir, resolved).replace(/\\/g, '/');
    await removeProjectUploadFromDb(rel);

    if (!fs.existsSync(resolved)) {
      return res.json({
        success: true,
        deleted: false,
        reason: 'File already removed or not found on disk',
      });
    }

    const stat = fs.statSync(resolved);
    if (!stat.isFile()) {
      return res.status(400).json({ success: false, error: 'Target path is not a file' });
    }

    fs.unlinkSync(resolved);

    // Clean up empty subdirectories inside /uploads/models/... without touching root uploadsDir
    let dir = path.dirname(resolved);
    while (dir !== uploadsDir && dir.startsWith(uploadsDir + path.sep)) {
      try {
        if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) {
          fs.rmdirSync(dir);
          dir = path.dirname(dir);
        } else {
          break;
        }
      } catch {
        break;
      }
    }

    return res.json({
      success: true,
      deleted: true,
      relativePath: `/uploads/${rel}`,
    });
  } catch (err: any) {
    console.error('Delete upload error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to delete project file' });
  }
};

app.delete('/api/uploads', handleDeleteProjectUpload);
app.post('/api/uploads/delete', handleDeleteProjectUpload);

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

// In-memory fallback store for DB photos when PostgreSQL is offline
const mockPhotoBlobs = new Map<
  string,
  {
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    data: Buffer;
  }
>();

// Upload image binary directly into PostgreSQL `photo_blobs` table
app.post(
  '/api/db-photos/upload',
  express.raw({ type: ['image/*', 'application/octet-stream'], limit: '50mb' }),
  async (req, res) => {
    try {
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      if (!buffer.length) {
        return res.status(400).json({ success: false, error: 'Empty image file payload' });
      }

      const rawName = String(req.query.fileName || 'photo.jpg').trim();
      const fileName = path.basename(rawName) || 'photo.jpg';
      const rawMime = String(req.query.mimeType || req.headers['content-type'] || '').trim();
      const mimeType =
        rawMime && rawMime !== 'application/octet-stream' && rawMime.startsWith('image/')
          ? rawMime.split(';')[0]
          : getMimeType(fileName) || 'image/jpeg';
      const id = `dbphoto-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      if (isUsingMockDb()) {
        mockPhotoBlobs.set(id, {
          id,
          fileName,
          mimeType,
          sizeBytes: buffer.length,
          data: buffer,
        });
      } else {
        await pool.query(
          `INSERT INTO photo_blobs (id, file_name, mime_type, size_bytes, data)
           VALUES ($1, $2, $3, $4, $5)`,
          [id, fileName, mimeType, buffer.length, buffer]
        );
      }

      return res.status(201).json({
        success: true,
        id,
        url: `/api/db-photos/${id}`,
        fileName,
        mimeType,
        sizeBytes: buffer.length,
      });
    } catch (err: any) {
      console.error('[DB Photo Upload Error]', err);
      return res.status(500).json({ success: false, error: err?.message || 'Failed to store image in PostgreSQL' });
    }
  }
);

// Serve image stored in PostgreSQL `photo_blobs`
app.get('/api/db-photos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    let entry: { fileName: string; mimeType: string; data: Buffer } | null = null;

    if (isUsingMockDb()) {
      const found = mockPhotoBlobs.get(id);
      if (found) entry = found;
    } else {
      const result = await pool.query('SELECT file_name, mime_type, data FROM photo_blobs WHERE id = $1', [id]);
      if (result.rows.length > 0) {
        entry = {
          fileName: result.rows[0].file_name,
          mimeType: result.rows[0].mime_type,
          data: result.rows[0].data,
        };
      }
    }

    if (!entry) {
      return res.status(404).json({ error: 'Database photo not found' });
    }

    res.writeHead(200, {
      'Content-Type': entry.mimeType || 'image/jpeg',
      'Content-Length': entry.data.length,
      'Cache-Control': 'public, max-age=86400',
      'Access-Control-Allow-Origin': '*',
    });
    return res.end(entry.data);
  } catch (err: any) {
    console.error('[DB Photo Serve Error]', err);
    return res.status(500).json({ error: err?.message || 'Failed to load database photo' });
  }
});

// Delete database photo blob
app.delete('/api/db-photos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ success: false, error: 'Photo ID is required' });
    }

    if (isUsingMockDb()) {
      const deleted = mockPhotoBlobs.delete(id);
      return res.json({ success: true, deleted, id });
    }

    const result = await pool.query('DELETE FROM photo_blobs WHERE id = $1', [id]);
    return res.json({ success: true, deleted: (result.rowCount || 0) > 0, id });
  } catch (err: any) {
    console.error('[DB Photo Delete Error]', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to delete database photo' });
  }
});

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

app.delete('/api/db-videos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ success: false, error: 'Video ID is required' });
    }

    if (isUsingMockDb()) {
      const deleted = mockVideoBlobs.delete(id);
      return res.json({ success: true, deleted, id });
    }

    const result = await pool.query('DELETE FROM video_blobs WHERE id = $1', [id]);
    return res.json({ success: true, deleted: (result.rowCount || 0) > 0, id });
  } catch (err: any) {
    console.error('[DB Video Delete Error]', err);
    return res.status(500).json({ success: false, error: err?.message || 'Failed to delete database video' });
  }
});

// Helper to seed initial data if database is empty
async function seedIfEmpty() {
  try {
    await SettingsRepository.ensureDefaults();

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

// 6b. Settings Table API (app_pin, vault_pin, lock_timeout_minutes)
app.get('/api/settings', async (req, res) => {
  try {
    const result = await SettingsRepository.findAll();
    res.json({
      success: true,
      settings: {
        lockTimeoutMinutes: result.settings.lockTimeoutMinutes,
      },
      persistent: result.persistent,
    });
  } catch (err: any) {
    console.error('Failed to fetch settings:', err);
    res.status(500).json({ success: false, error: err?.message || 'Failed to load settings' });
  }
});

app.post('/api/settings/verify', async (req, res) => {
  try {
    const type = req.body?.type === 'vault' ? 'vault' : 'app';
    const pin = String(req.body?.pin || '').trim();
    const valid = await SettingsRepository.verifyPin(type, pin);
    res.json({ success: true, valid });
  } catch (err: any) {
    console.error('Failed to verify PIN from settings table:', err);
    res.status(500).json({ success: false, valid: false, error: err?.message || 'Failed to verify PIN' });
  }
});

const handleUpdateSettings = async (req: express.Request, res: express.Response) => {
  try {
    const { appPin, vaultPin, lockTimeoutMinutes } = req.body || {};
    const updates: { appPin?: string; vaultPin?: string; lockTimeoutMinutes?: number } = {};

    if (appPin !== undefined) {
      const cleanAppPin = String(appPin).trim();
      if (cleanAppPin.length < 4 || cleanAppPin.length > 8 || /\s/.test(cleanAppPin)) {
        return res.status(400).json({
          success: false,
          error: 'App PIN must be 4 to 8 characters with no spaces.',
        });
      }
      updates.appPin = cleanAppPin;
    }

    if (vaultPin !== undefined) {
      const cleanVaultPin = String(vaultPin).trim();
      if (cleanVaultPin.length < 4 || cleanVaultPin.length > 8 || /\s/.test(cleanVaultPin)) {
        return res.status(400).json({
          success: false,
          error: 'Vault PIN must be 4 to 8 characters with no spaces.',
        });
      }
      updates.vaultPin = cleanVaultPin;
    }

    if (lockTimeoutMinutes !== undefined) {
      const parsedTimeout = Number(lockTimeoutMinutes);
      if (!Number.isFinite(parsedTimeout) || parsedTimeout < 1 || parsedTimeout > 1440) {
        return res.status(400).json({
          success: false,
          error: 'Auto-lock timeout must be between 1 and 1440 minutes.',
        });
      }
      updates.lockTimeoutMinutes = parsedTimeout;
    }

    const result = await SettingsRepository.updateSettings(updates);
    res.json({
      success: true,
      settings: {
        lockTimeoutMinutes: result.settings.lockTimeoutMinutes,
      },
      persistent: result.persistent,
    });
  } catch (err: any) {
    console.error('Failed to update settings:', err);
    res.status(500).json({ success: false, error: err?.message || 'Failed to update settings' });
  }
};

app.put('/api/settings', handleUpdateSettings);
app.post('/api/settings', handleUpdateSettings);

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

function validatePublicHttpUrl(rawInput: string): URL | null {
  let candidate = (rawInput || '').trim();
  const iframeMatch = candidate.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  if (iframeMatch?.[1]) {
    candidate = iframeMatch[1].trim();
  }
  if (!candidate) return null;
  const normalized = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;

  const hostname = parsed.hostname.toLowerCase();
  const isPrivateHost =
    hostname === 'localhost' ||
    hostname === '0.0.0.0' ||
    hostname === '::1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.local') ||
    /^127\./.test(hostname) ||
    /^10\./.test(hostname) ||
    /^192\.168\./.test(hostname) ||
    /^169\.254\./.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(hostname);

  if (isPrivateHost || !hostname.includes('.')) return null;
  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return (input || '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&#x27;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) ? String.fromCharCode(code) : _;
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : _;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function formatSecondsDuration(val: unknown): string {
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
    const total = Math.round(val);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0
      ? `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
      : `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    const iso = trimmed.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
    if (iso) {
      const secs = (Number(iso[1] || 0) * 3600) + (Number(iso[2] || 0) * 60) + Number(iso[3] || 0);
      return formatSecondsDuration(secs);
    }
    const num = Number(trimmed);
    if (Number.isFinite(num) && num > 0) {
      return formatSecondsDuration(num);
    }
  }
  return '';
}

// Extract cover thumbnail (og:image / oEmbed / poster), title, duration, or embedded video URL from IF / webpage URLs
app.get('/api/video/extract-cover', async (req, res) => {
  try {
    const rawUrl = String(req.query.url || '').trim();
    const parsed = validatePublicHttpUrl(rawUrl);
    if (!parsed) {
      return res.status(400).json({ success: false, error: 'Valid public HTTP(S) URL is required' });
    }

    const targetUrl = parsed.toString();

    // 1. YouTube oEmbed + direct thumbnail fallback
    const ytMatch = targetUrl.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/i);
    if (ytMatch?.[1]) {
      const watchUrl = `https://www.youtube.com/watch?v=${ytMatch[1]}`;
      let ytTitle = '';
      let ytThumb = `https://img.youtube.com/vi/${ytMatch[1]}/hqdefault.jpg`;
      try {
        const ytOembed = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`, {
          signal: AbortSignal.timeout(3500),
        });
        if (ytOembed.ok) {
          const data: any = await ytOembed.json();
          if (data?.title) ytTitle = String(data.title).trim();
          if (data?.thumbnail_url) ytThumb = String(data.thumbnail_url).trim();
        }
      } catch {}
      return res.json({
        success: true,
        coverUrl: ytThumb,
        title: ytTitle || undefined,
        provider: 'youtube',
      });
    }

    // 2. Vimeo oEmbed / vumbnail
    const vimeoMatch = targetUrl.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
    if (vimeoMatch?.[1]) {
      try {
        const oembedRes = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(targetUrl)}`, {
          signal: AbortSignal.timeout(3000),
        });
        if (oembedRes.ok) {
          const data: any = await oembedRes.json();
          const dur = formatSecondsDuration(data?.duration);
          if (data?.thumbnail_url || data?.title) {
            return res.json({
              success: true,
              coverUrl: data.thumbnail_url || `https://vumbnail.com/${vimeoMatch[1]}.jpg`,
              title: data?.title ? String(data.title).trim() : undefined,
              duration: dur || undefined,
              provider: 'vimeo',
            });
          }
        }
      } catch {}
      return res.json({
        success: true,
        coverUrl: `https://vumbnail.com/${vimeoMatch[1]}.jpg`,
        provider: 'vimeo',
      });
    }

    // 3. Dailymotion oEmbed
    if (/dailymotion\.com|dai\.ly/i.test(parsed.hostname)) {
      try {
        const dmRes = await fetch(`https://www.dailymotion.com/services/oembed?url=${encodeURIComponent(targetUrl)}`, {
          signal: AbortSignal.timeout(3500),
        });
        if (dmRes.ok) {
          const data: any = await dmRes.json();
          if (data?.thumbnail_url || data?.title) {
            return res.json({
              success: true,
              coverUrl: data?.thumbnail_url || undefined,
              title: data?.title ? String(data.title).trim() : undefined,
              duration: formatSecondsDuration(data?.duration) || undefined,
              provider: 'dailymotion',
            });
          }
        }
      } catch {}
    }

    // 4. Streamable oEmbed
    if (/streamable\.com/i.test(parsed.hostname)) {
      try {
        const stRes = await fetch(`https://api.streamable.com/oembed.json?url=${encodeURIComponent(targetUrl)}`, {
          signal: AbortSignal.timeout(3500),
        });
        if (stRes.ok) {
          const data: any = await stRes.json();
          if (data?.thumbnail_url || data?.title) {
            return res.json({
              success: true,
              coverUrl: data?.thumbnail_url || undefined,
              title: data?.title ? String(data.title).trim() : undefined,
              provider: 'streamable',
            });
          }
        }
      } catch {}
    }

    // 5. Generic HTML page / Iframe embed scraping for og:image, og:title, twitter:image/title, poster, JSON-LD, or direct video
    let coverUrl = '';
    let title = '';
    let duration = '';
    let directVideoUrl = '';

    const pageRes = await fetch(targetUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(5000),
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });

    const finalUrl = pageRes.url || targetUrl;
    const contentType = (pageRes.headers.get('content-type') || '').toLowerCase();

    if (pageRes.ok && (contentType.includes('text/html') || contentType.includes('application/xhtml'))) {
      const html = (await pageRes.text()).slice(0, 240000);

      const metaPatterns = [
        /<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image(?::secure_url)?["']/i,
        /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:image(?::src)?["']/i,
        /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i,
        /<video[^>]+poster=["']([^"']+)["']/i,
        /"thumbnailUrl"\s*:\s*"([^"]+)"/i,
      ];

      for (const regex of metaPatterns) {
        const match = html.match(regex);
        if (match?.[1]) {
          try {
            const resolved = new URL(match[1].replace(/\\u002F/g, '/').trim(), finalUrl).toString();
            if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
              coverUrl = resolved;
              break;
            }
          } catch {}
        }
      }

      const titlePatterns = [
        /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i,
        /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']twitter:title["']/i,
        /<meta[^>]+name=["']title["'][^>]+content=["']([^"']+)["']/i,
        /"(?:headline|name)"\s*:\s*"([^"]{2,180})"/i,
        /<title[^>]*>([\s\S]*?)<\/title>/i,
      ];

      for (const regex of titlePatterns) {
        const match = html.match(regex);
        if (match?.[1]) {
          const cleaned = decodeHtmlEntities(match[1]);
          if (cleaned && !/^(just a moment|attention required|access denied|404|error)/i.test(cleaned)) {
            title = cleaned;
            break;
          }
        }
      }

      const durPatterns = [
        /<meta[^>]+property=["']video:duration["'][^>]+content=["']([^"']+)["']/i,
        /"duration"\s*:\s*"([^"]+)"/i,
      ];
      for (const regex of durPatterns) {
        const match = html.match(regex);
        if (match?.[1]) {
          const parsedDur = formatSecondsDuration(match[1]);
          if (parsedDur) {
            duration = parsedDur;
            break;
          }
        }
      }

      const videoPatterns = [
        /<meta[^>]+property=["']og:video(?::secure_url|:url)?["'][^>]+content=["']([^"']+)["']/i,
        /<video[^>]+src=["']([^"']+)["']/i,
        /<source[^>]+src=["']([^"']+)["']/i,
        /(https?:\/\/[^\s"'<>]+\.(?:mp4|m3u8|webm)(?:\?[^\s"'<>]*)?)/i,
      ];

      for (const regex of videoPatterns) {
        const match = html.match(regex);
        if (match?.[1]) {
          try {
            const resolved = new URL(match[1].trim(), finalUrl).toString();
            if (resolved.startsWith('http://') || resolved.startsWith('https://')) {
              directVideoUrl = resolved;
              break;
            }
          } catch {}
        }
      }
    } else if (pageRes.ok && (contentType.startsWith('video/') || contentType.includes('mpegurl'))) {
      directVideoUrl = finalUrl;
    }

    return res.json({
      success: Boolean(coverUrl || directVideoUrl || title),
      coverUrl: coverUrl || undefined,
      title: title || undefined,
      duration: duration || undefined,
      directVideoUrl: directVideoUrl || undefined,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed extracting cover from URL' });
  }
});

// CORS-enabled stream proxy for extracting frames from external MP4 / TS segments
app.get('/api/video/proxy-stream', async (req, res) => {
  try {
    const rawUrl = String(req.query.url || '').trim();
    const parsed = validatePublicHttpUrl(rawUrl);
    if (!parsed) {
      return res.status(400).send('Invalid public HTTP(S) stream URL');
    }

    const headers: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    };
    if (req.headers.range) {
      headers['Range'] = String(req.headers.range);
    }

    const upstream = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers,
      signal: AbortSignal.timeout(12000),
    });

    if (!upstream.ok && upstream.status !== 206) {
      return res.status(upstream.status).send(`Upstream error (${upstream.status})`);
    }

    const contentType = upstream.headers.get('content-type') || 'video/mp4';
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', contentType);
    const acceptRanges = upstream.headers.get('accept-ranges');
    if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);

    res.status(upstream.status);
    if (!upstream.body) {
      return res.end();
    }

    const reader = upstream.body.getReader();
    req.on('close', () => {
      try { reader.cancel(); } catch {}
    });

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) res.write(Buffer.from(value));
    }
    return res.end();
  } catch (err: any) {
    if (!res.headersSent) {
      return res.status(502).send(err?.message || 'Proxy stream failed');
    }
    return res.end();
  }
});

// CORS-enabled HLS (.m3u8) playlist proxy for extracting frames from external HLS streams
app.get('/api/video/hls-proxy', async (req, res) => {
  try {
    const rawUrl = String(req.query.url || '').trim();
    const parsed = validatePublicHttpUrl(rawUrl);
    if (!parsed) {
      return res.status(400).send('#EXTM3U\n#EXT-X-ERROR: Invalid URL');
    }

    const upstream = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!upstream.ok) {
      return res.status(upstream.status).send(`#EXTM3U\n#EXT-X-ERROR: Upstream ${upstream.status}`);
    }

    const baseUrl = upstream.url || parsed.toString();
    const text = await upstream.text();

    const rewriteUri = (rawUri: string) => {
      try {
        const abs = new URL(rawUri, baseUrl).toString();
        if (abs.includes('.m3u8')) {
          return `/api/video/hls-proxy?url=${encodeURIComponent(abs)}`;
        }
        return `/api/video/proxy-stream?url=${encodeURIComponent(abs)}`;
      } catch {
        return rawUri;
      }
    };

    const rewritten = text
      .split(/\r?\n/)
      .map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return line;
        if (trimmed.startsWith('#')) {
          return line.replace(/URI="([^"]+)"/gi, (_, uri) => `URI="${rewriteUri(uri)}"`);
        }
        return rewriteUri(trimmed);
      })
      .join('\n');

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    res.setHeader('Cache-Control', 'no-cache');
    return res.send(rewritten);
  } catch (err: any) {
    return res.status(502).send(`#EXTM3U\n#EXT-X-ERROR: ${err?.message || 'HLS proxy failed'}`);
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

// Ensure unmatched /api/* routes ALWAYS return JSON (never fall through to Vite/SPA index.html)
app.use('/api', (req, res) => {
  return res.status(404).json({
    success: false,
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Ensure Express errors on /api/* serialize as JSON instead of HTML error pages
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.path.startsWith('/api')) {
    return res.status(err?.status || 500).json({
      success: false,
      error: err?.message || 'Internal server error',
    });
  }
  return next(err);
});

// Start Server
async function start() {
  try {
    await initDatabase();
    await seedIfEmpty();
    void restoreProjectUploadsFromDb().catch((err) => {
      console.warn('Background upload restore warning:', err?.message || err);
    });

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
