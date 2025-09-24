const express = require('express');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const router = express.Router();
const logger = require('../utils/logger');

// Ensure reports directory exists
const REPORTS_DIR = path.join(__dirname, '..', 'reports');
try {
  if (!fs.existsSync(REPORTS_DIR)) {
    fs.mkdirSync(REPORTS_DIR, { recursive: true });
  }
} catch (e) {
  logger.error('Failed to ensure reports directory:', e.message);
}

// Database pool (best-effort)
let pool = null;
try {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/floatchat',
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
  });
} catch (e) {
  logger.warn('Reports DB pool creation failed:', e.message);
}

async function ensureReportsTable() {
  if (!pool) return;
  const q = `
    CREATE TABLE IF NOT EXISTS reports (
      id UUID PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT,
      region TEXT,
      parameters JSONB,
      formats JSONB,
      metadata JSONB,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      pdf_path TEXT,
      excel_path TEXT,
      csv_path TEXT,
      md_path TEXT
    );
  `;
  try {
    await pool.query(q);
  } catch (e) {
    logger.warn('Failed to ensure reports table:', e.message);
  }
}

// Helper: write base64/file text to disk
function writeReportFile(dir, filename, content, isBase64, mimeExpected) {
  const filePath = path.join(dir, filename);
  try {
    if (isBase64) {
      // content may be data URL or pure base64
      const base64 = (content || '').toString().includes('base64,')
        ? content.toString().split('base64,')[1]
        : content;
      const buffer = Buffer.from(base64, 'base64');
      fs.writeFileSync(filePath, buffer);
    } else {
      fs.writeFileSync(filePath, content);
    }
    return filePath;
  } catch (e) {
    logger.warn(`Failed to write ${filename}:`, e.message);
    return null;
  }
}

// POST /api/reports
// Body (JSON): { id, name, type, region, parameters, formats, metadata,
//   pdfBase64?, excelBase64?, csvText?, markdownText? }
router.post('/', async (req, res) => {
  try {
    await ensureReportsTable();

    const {
      id,
      name,
      type,
      region,
      parameters,
      formats,
      metadata,
      pdfBase64,
      excelBase64,
      csvText,
      markdownText
    } = req.body || {};

    if (!id || !name || !formats) {
      return res.status(400).json({ success: false, error: 'Missing required fields (id, name, formats)' });
    }

    // Create directory
    const dir = path.join(REPORTS_DIR, id);
    fs.mkdirSync(dir, { recursive: true });

    // Write files
    const saved = {
      pdf_path: null,
      excel_path: null,
      csv_path: null,
      md_path: null,
    };

    if (formats.includes('pdf') && pdfBase64) {
      saved.pdf_path = writeReportFile(dir, `${name.replace(/\s+/g, '_')}.pdf`, pdfBase64, true, 'application/pdf');
    }
    if (formats.includes('excel') && excelBase64) {
      saved.excel_path = writeReportFile(dir, `${name.replace(/\s+/g, '_')}.xlsx`, excelBase64, true, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }
    if (formats.includes('csv') && typeof csvText === 'string') {
      saved.csv_path = writeReportFile(dir, `${name.replace(/\s+/g, '_')}.csv`, csvText, false);
    }
    if (formats.includes('markdown') && typeof markdownText === 'string') {
      saved.md_path = writeReportFile(dir, `${name.replace(/\s+/g, '_')}.md`, markdownText, false);
    }

    // Insert DB row
    if (pool) {
      const q = `
        INSERT INTO reports (id, name, type, region, parameters, formats, metadata, pdf_path, excel_path, csv_path, md_path)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          type = EXCLUDED.type,
          region = EXCLUDED.region,
          parameters = EXCLUDED.parameters,
          formats = EXCLUDED.formats,
          metadata = EXCLUDED.metadata,
          pdf_path = EXCLUDED.pdf_path,
          excel_path = EXCLUDED.excel_path,
          csv_path = EXCLUDED.csv_path,
          md_path = EXCLUDED.md_path
      `;
      await pool.query(q, [
        id,
        name,
        type || null,
        region || null,
        parameters ? JSON.stringify(parameters) : null,
        formats ? JSON.stringify(formats) : null,
        metadata ? JSON.stringify(metadata) : null,
        saved.pdf_path,
        saved.excel_path,
        saved.csv_path,
        saved.md_path,
      ]);
    }

    res.json({ success: true, data: { id, ...saved } });
  } catch (e) {
    logger.error('Error saving report:', e.message);
    res.status(500).json({ success: false, error: e.message });
  }
});

// GET /api/reports
router.get('/', async (req, res) => {
  try {
    await ensureReportsTable();
    if (!pool) {
      return res.json({ success: true, data: [] });
    }
    const rows = await pool.query('SELECT * FROM reports ORDER BY created_at DESC LIMIT 200');
    const items = rows.rows.map(r => ({
      id: r.id,
      name: r.name,
      type: r.type,
      region: r.region,
      parameters: r.parameters || [],
      formats: r.formats || [],
      createdAt: r.created_at,
      links: {
        pdf: r.pdf_path ? `/reports/${path.basename(path.dirname(r.pdf_path))}/${path.basename(r.pdf_path)}` : null,
        excel: r.excel_path ? `/reports/${path.basename(path.dirname(r.excel_path))}/${path.basename(r.excel_path)}` : null,
        csv: r.csv_path ? `/reports/${path.basename(path.dirname(r.csv_path))}/${path.basename(r.csv_path)}` : null,
        markdown: r.md_path ? `/reports/${path.basename(path.dirname(r.md_path))}/${path.basename(r.md_path)}` : null,
      }
    }));
    res.json({ success: true, data: items });
  } catch (e) {
    logger.error('Error listing reports:', e.message);
    res.status(500).json({ success: false, error: e.message });
  }
});

// GET /api/reports/:id
router.get('/:id', async (req, res) => {
  try {
    await ensureReportsTable();
    if (!pool) {
      return res.status(404).json({ success: false, error: 'Not found' });
    }
    const { id } = req.params;
    const rows = await pool.query('SELECT * FROM reports WHERE id = $1', [id]);
    if (!rows.rows.length) return res.status(404).json({ success: false, error: 'Not found' });
    const r = rows.rows[0];
    const item = {
      id: r.id,
      name: r.name,
      type: r.type,
      region: r.region,
      parameters: r.parameters || [],
      formats: r.formats || [],
      createdAt: r.created_at,
      links: {
        pdf: r.pdf_path ? `/reports/${path.basename(path.dirname(r.pdf_path))}/${path.basename(r.pdf_path)}` : null,
        excel: r.excel_path ? `/reports/${path.basename(path.dirname(r.excel_path))}/${path.basename(r.excel_path)}` : null,
        csv: r.csv_path ? `/reports/${path.basename(path.dirname(r.csv_path))}/${path.basename(r.csv_path)}` : null,
        markdown: r.md_path ? `/reports/${path.basename(path.dirname(r.md_path))}/${path.basename(r.md_path)}` : null,
      }
    };
    res.json({ success: true, data: item });
  } catch (e) {
    logger.error('Error fetching report:', e.message);
    res.status(500).json({ success: false, error: e.message });
  }
});

module.exports = router;
