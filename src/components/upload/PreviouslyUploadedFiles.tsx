import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { uploadedFileService, UploadedFileRecord } from '@/services/uploadedFileService';

function getServerBase() {
  // Prefer explicit env var
  const envBase = (import.meta as any).env?.VITE_SERVER_URL as string | undefined;
  if (envBase && /^https?:\/\//.test(envBase)) return envBase.replace(/\/?$/, '');
  // If frontend served by the same origin in production
  if (location.port !== '3000') return '';
  // Dev fallback
  return 'http://localhost:5000';
}

async function fetchServerList(): Promise<{ id: string; name: string }[]> {
  try {
    const base = getServerBase();
    const res = await fetch(`${base}/api/uploads/list`);
    const json = await res.json();
    if (!json.success) return [];
    return json.data as { id: string; name: string }[];
  } catch {
    return [];
  }
}

async function fetchMetadata(name: string): Promise<any | null> {
  try {
    const base = getServerBase();
    const res = await fetch(`${base}/api/uploads/metadata/${encodeURIComponent(name)}`);
    const json = await res.json();
    if (json && json.success) return json.data;
    return null;
  } catch {
    return null;
  }
}

export const PreviouslyUploadedFiles: React.FC = () => {
  const [clientFiles, setClientFiles] = useState<UploadedFileRecord[]>([]);
  const [serverFiles, setServerFiles] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [meta, setMeta] = useState<Record<string, any>>({});

  const refresh = async () => {
    setLoading(true);
    setClientFiles(uploadedFileService.getFiles());
    const list = await fetchServerList();
    setServerFiles(list);
    // fetch metadata for each server file (best-effort)
    const m: Record<string, any> = {};
    for (const f of list) {
      const md = await fetchMetadata(f.id);
      if (md) m[f.id] = md;
    }
    setMeta(m);
    setLoading(false);
  };

  useEffect(() => {
    refresh();
  }, []);

  const total = useMemo(() => clientFiles.length + serverFiles.length, [clientFiles, serverFiles]);

  const clearClient = () => {
    uploadedFileService.clear();
    setClientFiles([]);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Previously Uploaded Files</CardTitle>
          <div className="flex gap-2 items-center">
            <span className="text-sm text-muted-foreground">{total} file{total !== 1 ? 's' : ''}</span>
            <Button size="sm" variant="outline" onClick={refresh} disabled={loading}>Refresh</Button>
            <Button size="sm" variant="destructive" onClick={clearClient} disabled={clientFiles.length === 0}>Clear Local</Button>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">This list shows files stored locally for AI prompts and files persisted on the server. No mock data is shown.</p>
      </CardHeader>
      <CardContent className="space-y-6">
        <div>
          <div className="font-medium mb-2">Local Files (used in AI prompts)</div>
          {clientFiles.length === 0 && <div className="text-sm text-muted-foreground">No local files.</div>}
          <div className="space-y-3">
            {clientFiles.map((f) => (
              <div key={f.id} className="p-3 border rounded">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">{f.name}</div>
                    <div className="text-xs text-muted-foreground">{f.type || 'unknown'} • {(f.size / (1024 * 1024)).toFixed(1)} MB • {new Date(f.uploadedAt).toLocaleString()}</div>
                  </div>
                </div>
                {f.metadata?.fileKind === 'netcdf' && (
                  <div className="mt-2 text-xs">
                    <div className="text-muted-foreground">NetCDF (client metadata only). Use server upload to parse full stats.</div>
                  </div>
                )}
                {f.metadata && Object.keys(f.metadata).length > 0 && (
                  <div className="mt-2 text-xs">
                    <div className="text-muted-foreground">Metadata</div>
                    <pre className="text-xs overflow-auto bg-muted rounded p-2">{JSON.stringify(f.metadata, null, 2)}</pre>
                  </div>
                )}
                {f.tablePreview && (
                  <div className="mt-2 text-xs">
                    <div className="text-muted-foreground">CSV/TSV Preview</div>
                    <div>Headers: {f.tablePreview.headers.join(', ')}</div>
                    <div>Rows: {f.tablePreview.rowCount}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="font-medium mb-2">Server Files (persisted)</div>
          {serverFiles.length === 0 && <div className="text-sm text-muted-foreground">No server files or server unavailable.</div>}
          <div className="space-y-3">
            {serverFiles.map((f) => (
              <div key={f.id} className="p-3 border rounded flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">{f.name}</div>
                    <div className="text-xs text-muted-foreground">Stored name: {f.id}</div>
                  </div>
                  <div className="flex gap-2">
                    <a href={`${getServerBase()}/api/uploads/file/${f.id}`} target="_blank" rel="noreferrer">
                      <Button size="sm" variant="outline">Download</Button>
                    </a>
                  </div>
                </div>
                {meta[f.id] ? (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 border rounded">Profiles<br/><span className="font-medium">{meta[f.id].profiles ?? '—'}</span></div>
                    <div className="p-2 border rounded">Measurements<br/><span className="font-medium">{meta[f.id].measurements ?? '—'}</span></div>
                    <div className="p-2 border rounded">Floats<br/><span className="font-medium">{meta[f.id].floats ?? '—'}</span></div>
                    <div className="p-2 border rounded">Time Range<br/><span className="font-medium">{meta[f.id].timeRange ? `${meta[f.id].timeRange.start} to ${meta[f.id].timeRange.end}` : '—'}</span></div>
                    <div className="p-2 border rounded col-span-2">Parameters<br/><span className="font-medium">{Array.isArray(meta[f.id].parameters) && meta[f.id].parameters.length > 0 ? meta[f.id].parameters.join(', ') : '—'}</span></div>
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground">No metadata parsed yet or parser unavailable.</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default PreviouslyUploadedFiles;
