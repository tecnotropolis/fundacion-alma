import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const MANIFEST_PATH = path.join(DATA_DIR, 'drive-manifest.json');
const DB_JSON_PATH = path.join(DATA_DIR, 'db.json');
const USERS_CSV_PATH = path.join(DATA_DIR, 'usuarios-registrados.csv');

const DEFAULT_MANIFEST = {
  rootFolderId: process.env.GDRIVE_ROOT_FOLDER_ID || '18GqjaHT4c1Ktu_enDHq8UgyutKKzT0Jc',
  dbFolderId: process.env.GDRIVE_DB_FOLDER_ID || '1aPcwHR9xiJUkpyB7g-SGmkUF5imMhumy',
  codeFolderId: process.env.GDRIVE_CODE_FOLDER_ID || '1VTsNj3ar600DsstwA-G4At4pkWCRDmYj',
  brandFolderId: process.env.GDRIVE_BRAND_FOLDER_ID || '1ZGvMOltxPav_3wNewcGCeNsaL5iWitHG',
  dbFileId: null,
  usersCsvFileId: null,
  lastSyncedAt: null,
  lastError: null
};

let manifestCache = null;
let syncInFlight = null;
let debounceTimer = null;

function loadManifest() {
  if (manifestCache) return manifestCache;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(MANIFEST_PATH)) {
    try {
      manifestCache = {
        ...DEFAULT_MANIFEST,
        ...JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'))
      };
      return manifestCache;
    } catch {
      // Rebuild manifest below
    }
  }
  manifestCache = { ...DEFAULT_MANIFEST };
  saveManifest();
  return manifestCache;
}

function saveManifest() {
  if (!manifestCache) return;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifestCache, null, 2), 'utf8');
}

function parseDriveId(stdout = '') {
  const match = stdout.match(/\(ID:\s*([a-zA-Z0-9_-]{15,})\)/) || stdout.match(/([a-zA-Z0-9_-]{22,})/);
  return match ? match[1] : null;
}

async function runGdrive(args) {
  const { stdout } = await execFileAsync('gdrive', args, {
    timeout: 25000,
    maxBuffer: 1024 * 1024 * 4
  });
  return stdout.trim();
}

function csvCell(val = '') {
  const s = String(val ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export function writeUsersCsv(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const header = ['ID', 'Nombre', 'Correo Electronico', 'Fecha de Registro', 'Sesiones', 'Registros de Animo'];
  const rows = (db.users || [])
    .filter((u) => u.role !== 'admin')
    .map((u) => {
    const sessCount = (db.sessions || []).filter((s) => s.userId === u.id).length;
    const moodCount = (db.moods || []).filter((m) => m.userId === u.id).length;
    return [u.id, u.name, u.email, u.createdAt, sessCount, moodCount].map(csvCell).join(',');
  });
  // UTF-8 BOM so Google Sheets & Excel display accents cleanly
  const content = '\uFEFF' + [header.map(csvCell).join(','), ...rows].join('\n') + '\n';
  fs.writeFileSync(USERS_CSV_PATH, content, 'utf8');
  return USERS_CSV_PATH;
}

async function upsertFileInFolder({ localPath, fileIdKey, parentId, mimeType }) {
  const manifest = loadManifest();
  const existingId = manifest[fileIdKey];

  if (existingId) {
    try {
      await runGdrive(['mutate', 'update', existingId, localPath, '--mime-type', mimeType]);
      return existingId;
    } catch (err) {
      console.warn(`[Fundación Alma Drive] Update failed for ${fileIdKey}, re-uploading:`, err.message);
    }
  }

  const out = await runGdrive([
    'mutate',
    'upload',
    localPath,
    '--parent',
    parentId,
    '--mime-type',
    mimeType
  ]);
  const newId = parseDriveId(out);
  if (newId) {
    manifest[fileIdKey] = newId;
    saveManifest();
  }
  return newId;
}

export async function syncDatabaseToDrive(db) {
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    const manifest = loadManifest();
    try {
      writeUsersCsv(db);
      if (!fs.existsSync(DB_JSON_PATH)) {
        fs.writeFileSync(DB_JSON_PATH, JSON.stringify(db, null, 2), 'utf8');
      }

      await upsertFileInFolder({
        localPath: DB_JSON_PATH,
        fileIdKey: 'dbFileId',
        parentId: manifest.dbFolderId,
        mimeType: 'application/json'
      });

      await upsertFileInFolder({
        localPath: USERS_CSV_PATH,
        fileIdKey: 'usersCsvFileId',
        parentId: manifest.dbFolderId,
        mimeType: 'text/csv'
      });

      manifest.lastSyncedAt = new Date().toISOString();
      manifest.lastError = null;
      saveManifest();
      return { ok: true, status: getDriveStatus() };
    } catch (err) {
      manifest.lastError = err.message;
      saveManifest();
      console.warn('[Fundación Alma Drive] Sync warning:', err.message);
      return { ok: false, error: err.message, status: getDriveStatus() };
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}

export function scheduleDriveSync(db, delayMs = 900) {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    syncDatabaseToDrive(db).catch(() => {});
  }, delayMs);
}

export function getDriveStatus() {
  const m = loadManifest();
  return {
    connected: true,
    rootFolderId: m.rootFolderId,
    rootFolderUrl: `https://drive.google.com/drive/folders/${m.rootFolderId}`,
    dbFolderId: m.dbFolderId,
    dbFolderUrl: `https://drive.google.com/drive/folders/${m.dbFolderId}`,
    codeFolderUrl: `https://drive.google.com/drive/folders/${m.codeFolderId}`,
    dbFileId: m.dbFileId,
    usersCsvFileId: m.usersCsvFileId,
    usersCsvUrl: m.usersCsvFileId ? `https://drive.google.com/file/d/${m.usersCsvFileId}/view` : null,
    lastSyncedAt: m.lastSyncedAt,
    lastError: m.lastError
  };
}
