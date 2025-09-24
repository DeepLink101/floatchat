const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const router = express.Router();
const { parseNetCDF, saveSidecar, loadSidecar } = require('../services/netcdfParser');

// Ensure uploads dir
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Storage and limits
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}_${safe}`);
  }
});

// POST /api/uploads/parse/:name -> compute metadata for a stored file
router.post('/parse/:name', async (req, res) => {
  try {
    const p = path.join(UPLOAD_DIR, req.params.name);
    if (!fs.existsSync(p)) return res.status(404).json({ success: false, error: 'File not found' });
    const meta = await parseNetCDF(p);
    saveSidecar(p, meta);
    return res.json({ success: true, data: meta });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/uploads/metadata/:name -> read sidecar JSON if exists, else try to parse
router.get('/metadata/:name', async (req, res) => {
  try {
    const p = path.join(UPLOAD_DIR, req.params.name);
    if (!fs.existsSync(p)) return res.status(404).json({ success: false, error: 'File not found' });
    let meta = loadSidecar(p);
    if (!meta) {
      try {
        const parsed = await parseNetCDF(p);
        saveSidecar(p, parsed);
        meta = { success: true, data: parsed };
      } catch (parseErr) {
        return res.status(200).json({ success: false, error: 'Parser unavailable or failed', detail: String(parseErr) });
      }
    }
    return res.json(meta);
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB
  },
  fileFilter: (req, file, cb) => {
    const allowed = [
      'text/plain', 'text/csv', 'text/tab-separated-values',
      'application/json', 'text/markdown', 'application/xml',
      'application/x-netcdf', 'application/octet-stream'
    ];
    const nameOk = /\.(csv|tsv|txt|json|md|nc|netcdf)$/i.test(file.originalname);
    if (allowed.includes(file.mimetype) || nameOk) return cb(null, true);
    return cb(new Error('Unsupported file type'));
  }
});

function csvPreview(buffer) {
  try {
    const text = buffer.toString('utf8');
    const lines = text.split(/\r?\n/).filter(Boolean);
    const headers = (lines.shift() || '').split(/[\t,]/).map(s => s.trim());
    const rows = [];
    for (let i = 0; i < Math.min(20, lines.length); i++) {
      rows.push(lines[i].split(/[\t,]/).map(s => s.trim()));
    }
    return { headers, rows, rowCount: lines.length };
  } catch {
    return null;
  }
}

// POST /api/uploads
router.post('/', upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ success: false, error: 'No file uploaded' });

    const meta = req.body && typeof req.body.metadata === 'string'
      ? JSON.parse(req.body.metadata)
      : (req.body && req.body) || {};

    const response = {
      id: path.basename(file.filename),
      name: req.body.name || file.originalname,
      storedName: file.filename,
      type: file.mimetype || 'application/octet-stream',
      size: file.size,
      uploadedAt: Date.now(),
      serverPath: `/api/uploads/file/${file.filename}`,
      metadata: meta
    };

    // For small CSV/TSV we can include a header preview
    if (file.size < 5 * 1024 * 1024 && /\.(csv|tsv)$/i.test(file.originalname)) {
      try {
        const buf = fs.readFileSync(path.join(UPLOAD_DIR, file.filename));
        const preview = csvPreview(buf);
        if (preview) response.tablePreview = preview;
      } catch {}
    }

    // For JSON, attempt quick validation (no full content returned)
    if (file.size < 5 * 1024 * 1024 && /\.json$/i.test(file.originalname)) {
      try {
        const text = fs.readFileSync(path.join(UPLOAD_DIR, file.filename), 'utf8');
        JSON.parse(text);
        response.metadata = { ...response.metadata, jsonValid: true };
      } catch {
        response.metadata = { ...response.metadata, jsonValid: false };
      }
    }

    return res.json({ success: true, data: response });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/uploads/list (metadata only)
router.get('/list', async (req, res) => {
  try {
    const files = fs.readdirSync(UPLOAD_DIR)
      .filter(n => !n.startsWith('.'))
      .slice(-100) // last 100 files
      .map(name => ({ id: name, name }));
    return res.json({ success: true, data: files });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/uploads/file/:name (serve file)
router.get('/file/:name', (req, res) => {
  const p = path.join(UPLOAD_DIR, req.params.name);
  if (!fs.existsSync(p)) return res.status(404).end();
  res.sendFile(p);
});

module.exports = router;
