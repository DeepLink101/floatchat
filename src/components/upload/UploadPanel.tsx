import React, { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { uploadedFileService } from '@/services/uploadedFileService';

function getServerBase() {
  const envBase = (import.meta as any).env?.VITE_SERVER_URL as string | undefined;
  if (envBase && /^https?:\/\//.test(envBase)) return envBase.replace(/\/?$/, '');
  if (location.port !== '3000') return '';
  return 'http://localhost:5000';
}

const MAX_TEXT_SIZE_BYTES = 2_000_000; // 2MB inline text limit

function isTextLike(name: string, type: string) {
  return /^(text\/|application\/(json|csv|xml))/.test(type) || /\.(csv|tsv|txt|json|md)$/i.test(name);
}

function parseCsvHeaders(text: string): { headers: string[]; rows: string[][]; rowCount: number } {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const headers = (lines.shift() || '').split(/[\t,]/).map(s => s.trim());
  const rows: string[][] = [];
  for (let i = 0; i < Math.min(20, lines.length); i++) {
    rows.push(lines[i].split(/[\t,]/).map(s => s.trim()));
  }
  return { headers, rows, rowCount: lines.length };
}

export const UploadPanel: React.FC = () => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<string>('');
  const [region, setRegion] = useState<string>('');

  const onPick = () => inputRef.current?.click();

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    let processed = 0;
    for (const file of Array.from(files)) {
      try {
        const metadata: Record<string, any> = {};
        if (region) metadata.region = region;

        if (isTextLike(file.name, file.type) && file.size <= MAX_TEXT_SIZE_BYTES) {
          const text = await file.text();
          const detail: any = {
            name: file.name,
            type: file.type || 'application/octet-stream',
            size: file.size,
            content: text,
            metadata,
          };
          if (/json$/i.test(file.type) || /\.json$/i.test(file.name)) {
            try { detail.json = JSON.parse(text); } catch {}
          }
          if (/csv|tsv/i.test(file.type) || /\.(csv|tsv)$/i.test(file.name)) {
            detail.preview = parseCsvHeaders(text);
          }
          window.dispatchEvent(new CustomEvent('fc-file-uploaded', { detail }));

          // Also send to server so it appears in server list and metadata parsing can run
          try {
            const form = new FormData();
            form.append('file', new File([text], file.name, { type: file.type || 'application/octet-stream' }));
            form.append('metadata', JSON.stringify(metadata));
            const base = getServerBase();
            const res = await fetch(`${base}/api/uploads`, { method: 'POST', body: form });
            const json = await res.json();
            // Auto-trigger parse for NetCDF (rare for text-like), skip otherwise
            if (json?.success && /\.(nc|netcdf)$/i.test(file.name)) {
              await fetch(`${base}/api/uploads/parse/${encodeURIComponent(json.data.storedName)}`, { method: 'POST' });
            }
          } catch (e) {
            // Non-fatal if server is unavailable
            console.warn('Server upload failed (continuing with local):', e);
          }
          processed++;
        } else {
          // Large or binary (e.g., NetCDF). Store metadata only.
          await uploadedFileService.addBrowserFile(file, {
            ...metadata,
            fileKind: /\.(nc|netcdf)$/i.test(file.name) ? 'netcdf' : 'binary'
          });

          // Upload to server for persistent storage and parsing
          try {
            const form = new FormData();
            form.append('file', file);
            form.append('metadata', JSON.stringify(metadata));
            const base = getServerBase();
            const res = await fetch(`${base}/api/uploads`, { method: 'POST', body: form });
            const json = await res.json();
            if (json?.success && /\.(nc|netcdf)$/i.test(file.name)) {
              await fetch(`${base}/api/uploads/parse/${encodeURIComponent(json.data.storedName)}`, { method: 'POST' });
            }
          } catch (e) {
            console.warn('Server upload failed:', e);
          }
          processed++;
        }
      } catch (err) {
        console.error('Upload processing failed:', err);
      }
    }

    setStatus(`Added ${processed} file${processed !== 1 ? 's' : ''} to analysis context.`);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload Files for Analysis</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Region (optional)</Label>
            <Input placeholder="e.g., Indian Ocean" value={region} onChange={(e) => setRegion(e.target.value)} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Input ref={inputRef} type="file" multiple className="hidden" onChange={(e) => handleFiles(e.target.files)} />
          <Button variant="outline" onClick={onPick}>Choose Files</Button>
          <span className="text-sm text-muted-foreground">CSV, TSV, TXT, JSON, MD, NC supported</span>
        </div>
        {status && <div className="text-sm text-green-700">{status}</div>}
      </CardContent>
    </Card>
  );
};

export default UploadPanel;
