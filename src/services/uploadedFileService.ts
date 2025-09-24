export type UploadedFileRecord = {
  id: string;
  name: string;
  type: string; // mime or extension
  size: number;
  uploadedAt: number;
  // Optional lightweight content for small text-like files
  textContent?: string;
  // Optional parsed JSON if applicable
  jsonContent?: any;
  // Optional preview rows for CSV/TSV
  tablePreview?: {
    headers: string[];
    rows: string[][];
    rowCount: number;
  };
  // General metadata (e.g., region, profileDate, parameters for NetCDF summaries)
  metadata?: Record<string, any>;
};

class UploadedFileService {
  private files: UploadedFileRecord[] = [];

  constructor() {
    // Load from localStorage if available
    try {
      const saved = localStorage.getItem('fc_uploaded_files');
      if (saved) this.files = JSON.parse(saved);
    } catch {}

    // Listen for global upload events from UI
    try {
      window.addEventListener('fc-file-uploaded', (e: Event) => {
        const ce = e as CustomEvent;
        const payload = ce.detail;
        // Expected payload: { name, type, size, content?, json?, preview?, metadata? }
        if (!payload || !payload.name) return;
        this.addRecord({
          id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
          name: payload.name,
          type: payload.type || 'application/octet-stream',
          size: payload.size || 0,
          uploadedAt: Date.now(),
          textContent: payload.content,
          jsonContent: payload.json,
          tablePreview: payload.preview,
          metadata: payload.metadata || {}
        });
      });
    } catch {}
  }

  private persist() {
    try {
      localStorage.setItem('fc_uploaded_files', JSON.stringify(this.files));
    } catch {}
  }

  getFiles(): UploadedFileRecord[] {
    return [...this.files].sort((a, b) => b.uploadedAt - a.uploadedAt);
  }

  clear(): void {
    this.files = [];
    this.persist();
  }

  addRecord(rec: UploadedFileRecord) {
    // De-dup by name+size if uploaded recently (last 5 min)
    const duplicate = this.files.find(f => f.name === rec.name && f.size === rec.size && Math.abs(f.uploadedAt - rec.uploadedAt) < 5 * 60 * 1000);
    if (!duplicate) {
      this.files.push(rec);
      this.persist();
    }
  }

  // Helper to accept a browser File directly (text and small files only)
  async addBrowserFile(file: File, metadata?: Record<string, any>) {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const base: UploadedFileRecord = {
      id,
      name: file.name,
      type: file.type || this.getExtensionMime(file.name),
      size: file.size,
      uploadedAt: Date.now(),
      metadata: metadata || {}
    };

    // Handle small text-like files inline
    if (file.size <= 2_000_000 && /^(text\/|application\/(json|csv|xml))/.test(base.type) || /\.(csv|tsv|txt|json|md)$/i.test(file.name)) {
      const text = await file.text();
      base.textContent = text;
      if (/json$/i.test(base.type) || /\.json$/i.test(file.name)) {
        try { base.jsonContent = JSON.parse(text); } catch {}
      }
      if (/csv|tsv/i.test(base.type) || /\.(csv|tsv)$/i.test(file.name)) {
        base.tablePreview = this.buildCsvPreview(text);
      }
    }

    // For NetCDF or large binaries, just store metadata. Parsing happens server-side or later.
    if (/\.(nc|netcdf)$/i.test(file.name) || /netcdf/i.test(base.type)) {
      base.metadata = {
        ...(base.metadata || {}),
        fileKind: 'netcdf',
      };
    }

    this.addRecord(base);
    return base;
  }

  private buildCsvPreview(text: string): UploadedFileRecord['tablePreview'] {
    const lines = text.split(/\r?\n/).filter(Boolean);
    const headers = (lines.shift() || '').split(/[\t,]/).map(s => s.trim());
    const rows: string[][] = [];
    for (let i = 0; i < Math.min(20, lines.length); i++) {
      rows.push(lines[i].split(/[\t,]/).map(s => s.trim()));
    }
    return { headers, rows, rowCount: lines.length };
  }

  private getExtensionMime(name: string): string {
    if (/\.csv$/i.test(name)) return 'text/csv';
    if (/\.tsv$/i.test(name)) return 'text/tab-separated-values';
    if (/\.json$/i.test(name)) return 'application/json';
    if (/\.txt$/i.test(name)) return 'text/plain';
    if (/\.(md|markdown)$/i.test(name)) return 'text/markdown';
    if (/\.(nc|netcdf)$/i.test(name)) return 'application/x-netcdf';
    return 'application/octet-stream';
  }
}

export const uploadedFileService = new UploadedFileService();
