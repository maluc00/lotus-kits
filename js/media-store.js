/**
 * ============================================================================
 * Sistema Lótus - Armazenamento Offline de Fotos (IndexedDB) & Compressão
 * Arquivo: js/media-store.js (< 250 linhas)
 * ============================================================================
 */

const LOTUS_MEDIA_DB = 'lotus_media_db';
const LOTUS_MEDIA_STORE = 'photos';
var lotusPhotoCache = new Map();
var _mediaDbPromise = null;

function _openMediaDB() {
    if (typeof indexedDB === 'undefined') return Promise.resolve(null);
    if (_mediaDbPromise) return _mediaDbPromise;
    _mediaDbPromise = new Promise((resolve) => {
        try {
            const req = indexedDB.open(LOTUS_MEDIA_DB, 1);
            req.onupgradeneeded = (ev) => {
                const db = ev.target.result;
                if (!db.objectStoreNames.contains(LOTUS_MEDIA_STORE)) {
                    db.createObjectStore(LOTUS_MEDIA_STORE, { keyPath: 'id' });
                }
            };
            req.onsuccess = (ev) => resolve(ev.target.result);
            req.onerror = () => resolve(null);
        } catch (e) {
            resolve(null);
        }
    });
    return _mediaDbPromise;
}

async function initMediaStore() {
    const db = await _openMediaDB();
    if (!db) return 0;
    return new Promise((resolve) => {
        try {
            const tx = db.transaction(LOTUS_MEDIA_STORE, 'readonly');
            const req = tx.objectStore(LOTUS_MEDIA_STORE).getAll();
            req.onsuccess = () => {
                const rows = Array.isArray(req.result) ? req.result : [];
                rows.forEach(r => { if (r && r.id && r.dataUrl) lotusPhotoCache.set(r.id, r.dataUrl); });
                if (rows.length > 0 && typeof refreshAllViews === 'function') refreshAllViews();
                resolve(rows.length);
            };
            req.onerror = () => resolve(0);
        } catch (e) {
            resolve(0);
        }
    });
}

async function savePhotoDataUrl(fotoId, dataUrl) {
    if (!fotoId || !dataUrl) return false;
    lotusPhotoCache.set(fotoId, dataUrl);
    const db = await _openMediaDB();
    if (!db) return true;
    return new Promise((resolve) => {
        try {
            const tx = db.transaction(LOTUS_MEDIA_STORE, 'readwrite');
            tx.objectStore(LOTUS_MEDIA_STORE).put({ id: fotoId, dataUrl, updatedAt: new Date().toISOString() });
            tx.oncomplete = () => resolve(true);
            tx.onerror = () => resolve(true);
        } catch (e) {
            resolve(true);
        }
    });
}

function getCachedPhotoUrl(fotoId) {
    if (!fotoId) return null;
    return lotusPhotoCache.get(fotoId) || null;
}

async function deletePhotoRecord(fotoId) {
    if (!fotoId) return;
    lotusPhotoCache.delete(fotoId);
    const db = await _openMediaDB();
    if (!db) return;
    return new Promise((resolve) => {
        try {
            const tx = db.transaction(LOTUS_MEDIA_STORE, 'readwrite');
            tx.objectStore(LOTUS_MEDIA_STORE).delete(fotoId);
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        } catch (e) {
            resolve();
        }
    });
}

async function clearAllStoredPhotos() {
    lotusPhotoCache.clear();
    const db = await _openMediaDB();
    if (!db) return;
    return new Promise((resolve) => {
        try {
            const tx = db.transaction(LOTUS_MEDIA_STORE, 'readwrite');
            tx.objectStore(LOTUS_MEDIA_STORE).clear();
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        } catch (e) {
            resolve();
        }
    });
}

async function exportAllPhotosMap() {
    const out = {};
    lotusPhotoCache.forEach((url, id) => { if (id && url) out[id] = url; });
    return out;
}

async function importPhotosFromBackupPayload(photosMap, modo = 'mesclar') {
    if (!photosMap || typeof photosMap !== 'object') return 0;
    const entries = Object.entries(photosMap).filter(([k, v]) => k && typeof v === 'string' && v.startsWith('data:image/'));
    if (modo === 'substituir') lotusPhotoCache.clear();
    const toPersist = [];
    entries.forEach(([id, dataUrl]) => {
        if (modo === 'mesclar' && lotusPhotoCache.has(id)) return;
        lotusPhotoCache.set(id, dataUrl);
        toPersist.push([id, dataUrl]);
    });
    if (toPersist.length > 0 && typeof refreshAllViews === 'function') refreshAllViews();
    if (modo === 'substituir') {
        const db = await _openMediaDB();
        if (db) {
            await new Promise((resolve) => {
                try {
                    const tx = db.transaction(LOTUS_MEDIA_STORE, 'readwrite');
                    tx.objectStore(LOTUS_MEDIA_STORE).clear();
                    tx.oncomplete = () => resolve();
                    tx.onerror = () => resolve();
                } catch (e) { resolve(); }
            });
        }
    }
    for (const [id, dataUrl] of toPersist) {
        await savePhotoDataUrl(id, dataUrl);
    }
    return toPersist.length;
}

function getStoredPhotosStats() {
    let bytes = 0;
    lotusPhotoCache.forEach(v => { bytes += String(v || '').length; });
    return { count: lotusPhotoCache.size, approxKB: Math.round(bytes / 1024) };
}

function compressImageFileToDataUrl(file, maxDim = 720, quality = 0.78) {
    return new Promise((resolve, reject) => {
        if (!file || !/^image\//i.test(file.type || '')) {
            reject(new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).'));
            return;
        }
        if (file.size > 15 * 1024 * 1024) {
            reject(new Error('A imagem excede o limite de 15 MB.'));
            return;
        }
        if (typeof FileReader === 'undefined' || typeof Image === 'undefined' || typeof document === 'undefined') {
            reject(new Error('Processamento de imagem indisponível neste ambiente.'));
            return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Falha ao ler a imagem selecionada.'));
        reader.onload = () => {
            const img = new Image();
            img.onerror = () => reject(new Error('Formato de imagem não suportado.'));
            img.onload = () => {
                let w = img.naturalWidth || img.width || 1;
                let h = img.naturalHeight || img.height || 1;
                if (w > maxDim || h > maxDim) {
                    const ratio = Math.min(maxDim / w, maxDim / h);
                    w = Math.max(1, Math.round(w * ratio));
                    h = Math.max(1, Math.round(h * ratio));
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx2d = canvas.getContext('2d');
                if (!ctx2d) { resolve(reader.result); return; }
                ctx2d.drawImage(img, 0, 0, w, h);
                let out = canvas.toDataURL('image/webp', quality);
                if (!out || !out.startsWith('data:image/webp')) {
                    out = canvas.toDataURL('image/jpeg', quality);
                }
                resolve(out);
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    });
}

function attachPhotoToEntity(tipo, entityId, dataUrl) {
    const isKit = tipo === 'kit';
    const list = isKit ? (appState.kits || []) : (appState.itens || []);
    const entity = list.find(e => e.id === entityId);
    if (!entity || !dataUrl) return null;
    const fotoId = entity.foto_id || `img_${isKit ? 'kit' : 'item'}_${entity.id}`;
    entity.foto_id = fotoId;
    savePhotoDataUrl(fotoId, dataUrl);
    saveState(false);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return fotoId;
}

function removePhotoFromEntity(tipo, entityId) {
    const isKit = tipo === 'kit';
    const list = isKit ? (appState.kits || []) : (appState.itens || []);
    const entity = list.find(e => e.id === entityId);
    if (!entity) return false;
    const oldId = entity.foto_id;
    entity.foto_id = null;
    if (oldId) deletePhotoRecord(oldId);
    saveState(false);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return true;
}

function getEntityPhotoUrl(tipo, entity) {
    return entity?.foto_id ? getCachedPhotoUrl(entity.foto_id) : null;
}

function getKitCollagePhotoUrls(kit, limit = 4) {
    if (!kit || getEntityPhotoUrl('kit', kit)) return [];
    const snaps = Array.isArray(kit.itens_snapshot) ? kit.itens_snapshot : [];
    const urls = [];
    const sorted = [...snaps].sort((a, b) => {
        const itA = (appState.itens || []).find(i => i.id === a.item_id);
        const itB = (appState.itens || []).find(i => i.id === b.item_id);
        const opA = (itA && typeof isOperationalCategory === 'function' && isOperationalCategory(itA.categoria)) ? 1 : 0;
        const opB = (itB && typeof isOperationalCategory === 'function' && isOperationalCategory(itB.categoria)) ? 1 : 0;
        return opA - opB;
    });
    for (const s of sorted) {
        if (urls.length >= limit) break;
        const item = (appState.itens || []).find(i => i.id === s.item_id);
        const url = item ? getEntityPhotoUrl('item', item) : null;
        if (url && !urls.includes(url)) urls.push(url);
    }
    return urls;
}

async function exportBackupJsonWithPhotos() {
    const now = new Date();
    const nowIso = now.toISOString();
    const pad = n => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
    const basePayload = typeof buildLotusBackupPayload === 'function' ? buildLotusBackupPayload(nowIso) : { ...appState };
    const photos = await exportAllPhotosMap();
    const payload = { ...basePayload, lotus_photos: photos };
    const filename = `lotus_backup_com_fotos_${stamp}.json`;
    const res = await saveOrShareTextFile({
        filename,
        content: JSON.stringify(payload, null, 2),
        mimeType: 'application/json',
        title: `Backup Lótus com Fotos (${stamp})`
    });
    if (res && res.aborted) return false;
    if (!res || res.ok === false) {
        if (typeof showToast === 'function') showToast('Não foi possível exportar o backup com fotos.', 'error');
        return false;
    }
    appState.last_backup_export = nowIso;
    saveState(false);
    if (typeof renderDatabaseDiagnostics === 'function') renderDatabaseDiagnostics();
    if (typeof showToast === 'function') showToast(`Backup com ${Object.keys(photos).length} foto(s) exportado (${filename})!`);
    return payload;
}
