const fs = require('fs');
const path = require('path');

// Try to require netcdfjs lazily so server doesn't crash if not installed
let NetCDFReader = null;
try {
  NetCDFReader = require('netcdfjs');
} catch (e) {
  // optional dependency; we'll guard usage below
}

// Convert ARGO JULD (days since 1950-01-01 00:00:00) to JS Date
function juldToDate(days) {
  if (days === null || days === undefined || isNaN(days)) return null;
  const base = new Date('1950-01-01T00:00:00Z').getTime();
  const ms = base + days * 86400000;
  return new Date(ms);
}

function uniqueCount(arr) {
  const s = new Set();
  for (const v of arr) if (v !== null && v !== undefined && String(v).trim() !== '') s.add(String(v));
  return s.size;
}

function getFirstVar(reader, names) {
  for (const n of names) {
    const v = reader.variables.find(v => v.name.toLowerCase() === n.toLowerCase());
    if (v) return v;
  }
  return null;
}

function readVar(reader, nameCandidates) {
  const v = getFirstVar(reader, nameCandidates);
  if (!v) return null;
  const data = reader.getDataVariable(v);
  return { var: v, data };
}

function tryLength(value) {
  if (!value) return 0;
  if (Array.isArray(value)) return value.length;
  if (value.data && Array.isArray(value.data)) return value.data.length;
  if (value.data && value.data.length !== undefined) return value.data.length;
  return 0;
}

async function parseNetCDF(filePath) {
  if (!NetCDFReader) {
    throw new Error('netcdfjs is not installed on the server. Install with: npm i netcdfjs');
  }
  const buf = fs.readFileSync(filePath);
  const reader = new NetCDFReader(buf);

  // Heuristics for ARGO-style files
  const profDim = reader.dimensions.find(d => /N_PROF|profile/i.test(d.name));
  const profCount = profDim ? profDim.size : 0;

  const temp = readVar(reader, ['TEMP', 'temperature']);
  const pres = readVar(reader, ['PRES', 'pressure']);
  const sal  = readVar(reader, ['PSAL', 'salinity']);

  // Measurements count: max length among common measurement arrays
  const measurements = Math.max(tryLength(temp), tryLength(pres), tryLength(sal));

  // Floats: unique platform_number or wmo
  const platform = readVar(reader, ['PLATFORM_NUMBER', 'platform_number', 'WMO', 'wmo']);
  let floatCount = 0;
  if (platform && platform.data) {
    // platform_number may be character array; normalize
    if (typeof platform.data[0] === 'number') {
      floatCount = uniqueCount(platform.data);
    } else {
      floatCount = uniqueCount(platform.data.map(String));
    }
  } else {
    // fallback: if no platform var, assume 1 or infer from profCount
    floatCount = profCount > 0 ? Math.min(profCount, 1) : 1;
  }

  // Time range via JULD
  const juld = readVar(reader, ['JULD', 'time']);
  let start = null, end = null;
  if (juld && Array.isArray(juld.data) && juld.data.length > 0) {
    let min = Infinity, max = -Infinity;
    for (const d of juld.data) {
      if (d === null || d === undefined || isNaN(d)) continue;
      if (d < min) min = d;
      if (d > max) max = d;
    }
    if (isFinite(min)) start = juldToDate(min);
    if (isFinite(max)) end = juldToDate(max);
  }

  // Collect parameters present
  const parameters = [];
  if (temp) parameters.push('temperature');
  if (sal) parameters.push('salinity');
  if (pres) parameters.push('pressure');

  return {
    profiles: profCount || undefined,
    measurements: measurements || undefined,
    floats: floatCount || undefined,
    timeRange: start && end ? { start: start.toISOString().slice(0,10), end: end.toISOString().slice(0,10) } : undefined,
    parameters,
  };
}

// Save sidecar metadata JSON next to file
function saveSidecar(filePath, meta) {
  const metaPath = filePath + '.meta.json';
  fs.writeFileSync(metaPath, JSON.stringify({ success: true, data: meta }, null, 2));
  return metaPath;
}

function loadSidecar(filePath) {
  const metaPath = filePath + '.meta.json';
  if (!fs.existsSync(metaPath)) return null;
  try {
    const txt = fs.readFileSync(metaPath, 'utf8');
    return JSON.parse(txt);
  } catch {
    return null;
  }
}

module.exports = {
  parseNetCDF,
  saveSidecar,
  loadSidecar,
};
