/**
 * ============================================================================
 * Sistema Lótus - Motor Universal de Backup, Transferência & Exportação Multiplataforma
 * Compatível 100% com Mobile (Android/Capacitor), Desktop (Windows) e Web
 * Retrocompatível integralmente com backups v1 (gestor_precificacao_v1)
 * Arquivo: js/backup-io.js (< 350 linhas)
 * ============================================================================
 */

const SAFETY_BACKUP_KEY = 'lotus_pre_import_safety_backup';

/**
 * Identifica a plataforma atual de execução
 * @returns {'desktop-nsis'|'desktop-portable'|'android'|'web'}
 */
function detectLotusPlatform() {
    if (typeof window !== 'undefined' && window.lotusDesktop && window.lotusDesktop.isDesktop) {
        return window.lotusDesktop.isPortable ? 'desktop-portable' : 'desktop-nsis';
    }
    if (typeof window !== 'undefined' && window.Capacitor) {
        if (typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) {
            return 'android';
        }
        if (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '')) {
            return 'android';
        }
    }
    return 'web';
}

async function saveOrShareTextFile({ filename, content, mimeType = 'application/json', title = 'Arquivo Lótus' }) {
    const capPlugins = typeof window !== 'undefined' ? window.Capacitor?.Plugins : null;

    if (capPlugins && capPlugins.Filesystem && capPlugins.Share) {
        try {
            await capPlugins.Filesystem.writeFile({ path: filename, data: content, directory: 'CACHE', encoding: 'utf8' });
            const uriRes = await capPlugins.Filesystem.getUri({ directory: 'CACHE', path: filename });
            if (uriRes && uriRes.uri) {
                await capPlugins.Share.share({ title, text: title, files: [uriRes.uri], dialogTitle: title });
                return { ok: true, method: 'capacitor-share' };
            }
        } catch (err) {
            console.warn('[Lótus Backup] Fallback do Capacitor Share:', err?.message || err);
        }
    }

    const isMobileUA = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    if (isMobileUA && typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof File === 'function') {
        try {
            const fileObj = new File([content], filename, { type: mimeType });
            if (!navigator.canShare || navigator.canShare({ files: [fileObj] })) {
                await navigator.share({ title, files: [fileObj] });
                return { ok: true, method: 'web-share' };
            }
        } catch (err) {
            if (err && err.name === 'AbortError') return { ok: false, aborted: true };
        }
    }

    if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        return { ok: true, method: 'blob-download' };
    }
    return { ok: false };
}

function buildLotusBackupPayload(exportedAtIso = new Date().toISOString()) {
    return {
        ...appState, config: JSON.parse(JSON.stringify(appState.config || {})),
        last_backup_export: exportedAtIso,
        lotus_theme: typeof lotusThemeState !== 'undefined' ? lotusThemeState : undefined,
        lotus_meta: {
            schema_version: 2,
            app_version: typeof LOTUS_CURRENT_VERSION !== 'undefined' ? LOTUS_CURRENT_VERSION : '1.1.0',
            platform: detectLotusPlatform(),
            exported_at: exportedAtIso
        }
    };
}

function encodeQuickBackupCode(payload) {
    const jsonStr = JSON.stringify(payload);
    let base64 = '';
    if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
        const bytes = new TextEncoder().encode(jsonStr);
        let bin = '';
        const chunkSize = 0x8000;
        for (let i = 0; i < bytes.length; i += chunkSize) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
        }
        base64 = btoa(bin);
    } else if (typeof Buffer !== 'undefined') {
        base64 = Buffer.from(jsonStr, 'utf8').toString('base64');
    } else {
        base64 = btoa(unescape(encodeURIComponent(jsonStr)));
    }
    return `LOTUS1:${base64}`;
}

function decodeQuickBackupCode(rawText) {
    const clean = String(rawText || '').trim();
    if (!clean.startsWith('LOTUS1:')) {
        throw new Error('Prefixo LOTUS1: não encontrado.');
    }
    const b64 = clean.slice(7).replace(/\s+/g, '');
    let jsonStr = '';
    if (typeof TextDecoder !== 'undefined' && typeof atob === 'function') {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        jsonStr = new TextDecoder().decode(bytes);
    } else if (typeof Buffer !== 'undefined') {
        jsonStr = Buffer.from(b64, 'base64').toString('utf8');
    } else {
        jsonStr = decodeURIComponent(escape(atob(b64)));
    }
    return JSON.parse(jsonStr);
}

/**
 * Interpreta tanto código rápido (LOTUS1:...) quanto JSON puro (v1 ou v2)
 */
function parseLotusBackupInput(rawText) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) {
        throw new Error('Conteúdo de backup vazio.');
    }
    const parsed = trimmed.startsWith('LOTUS1:') ? decodeQuickBackupCode(trimmed) : JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.itens) && !Array.isArray(parsed.kits))) {
        throw new Error('Backup inválido ou incompatível com o Lótus.');
    }
    return parsed;
}

async function exportBackupJson() {
    const now = new Date();
    const nowIso = now.toISOString();
    const pad = n => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
    const filename = `lotus_backup_${stamp}.json`;
    const dataStr = JSON.stringify(buildLotusBackupPayload(nowIso), null, 2);

    const res = await saveOrShareTextFile({
        filename,
        content: dataStr,
        mimeType: 'application/json',
        title: `Backup Lótus (${stamp})`
    });

    if (res && res.aborted) return;
    if (!res || res.ok === false) {
        showToast('Não foi possível exportar o arquivo de backup.', 'error');
        return;
    }

    appState.last_backup_export = nowIso;
    saveState(false);
    if (typeof renderDatabaseDiagnostics === 'function') renderDatabaseDiagnostics();
    showToast(res.method?.includes('share') ? `Backup pronto para compartilhar (${filename})!` : `Backup salvo como ${filename}!`);
}

async function copyQuickBackupCode() {
    const nowIso = new Date().toISOString();
    const code = encodeQuickBackupCode(buildLotusBackupPayload(nowIso));

    let copied = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        try {
            await navigator.clipboard.writeText(code);
            copied = true;
        } catch (err) {
            copied = false;
        }
    }
    if (!copied && typeof document !== 'undefined') {
        try {
            const ta = document.createElement('textarea');
            ta.value = code;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            copied = document.execCommand && document.execCommand('copy');
            document.body.removeChild(ta);
        } catch (e) {}
    }

    if (copied) {
        appState.last_backup_export = nowIso;
        saveState(false);
        if (typeof renderDatabaseDiagnostics === 'function') renderDatabaseDiagnostics();
        showToast('Código de backup copiado! Cole no seu celular ou PC em "Colar Código".');
    } else {
        showToast('Não foi possível copiar automaticamente. Use Exportar Backup JSON.', 'error');
    }
}

async function openPasteBackupModal() {
    const values = await openPromptModal({
        title: 'Importar Backup por Código ou JSON',
        subtitle: 'Cole aqui o código LOTUS1:... copiado de outro aparelho ou o conteúdo de um arquivo .json.',
        icon: 'clipboard-paste',
        confirmText: 'Validar e Importar',
        cancelText: 'Cancelar',
        fields: [
            {
                name: 'raw',
                label: 'Código LOTUS1 ou JSON *',
                type: 'textarea',
                rows: 4,
                placeholder: 'LOTUS1:eyJjb25maWc... ou { "itens": [...] }',
                required: true
            },
            {
                name: 'modo',
                label: 'Modo de Importação',
                type: 'select',
                defaultValue: 'mesclar',
                options: [
                    { value: 'mesclar', label: 'Mesclar Registros (adiciona novos e preserva seus dados atuais)' },
                    { value: 'substituir', label: 'Substituir Tudo (restaura exatamente este backup)' }
                ]
            }
        ]
    });

    if (!values || !values.raw) return;

    try {
        const parsed = parseLotusBackupInput(values.raw);
        aplicarImportacao(parsed, values.modo || 'mesclar');
    } catch (err) {
        showToast(err.message || 'Código ou JSON inválido.', 'error');
    }
}

function importBackupJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function(evt) {
        try {
            const parsed = parseLotusBackupInput(evt.target.result);
            const nItens = Array.isArray(parsed.itens) ? parsed.itens.length : 0;
            const nKits = Array.isArray(parsed.kits) ? parsed.kits.length : 0;
            const nVendas = Array.isArray(parsed.vendas) ? parsed.vendas.length : 0;
            const nClientes = Array.isArray(parsed.clientes) ? parsed.clientes.length : 0;
            const nHist = (Array.isArray(parsed.historico_compras) ? parsed.historico_compras.length : 0)
                + (Array.isArray(parsed.historico_baixas) ? parsed.historico_baixas.length : 0);

            const nFotos = parsed.lotus_photos && typeof parsed.lotus_photos === 'object' ? Object.keys(parsed.lotus_photos).length : 0;

            const result = await openPromptModal({
                title: 'Importar Backup Lótus (JSON)',
                subtitle: `Encontrados: ${nItens} insumo(s), ${nKits} kit(s), ${nVendas} venda(s), ${nClientes} cliente(s)${nFotos > 0 ? `, ${nFotos} foto(s)` : ''} e ${nHist} mov. de estoque.`,
                icon: 'upload',
                confirmText: 'Aplicar Importação',
                cancelText: 'Cancelar',
                fields: [
                    {
                        name: 'modo',
                        label: 'Modo de Importação',
                        type: 'select',
                        defaultValue: 'mesclar',
                        options: [
                            { value: 'mesclar', label: 'Mesclar Registros (adiciona novos e preserva seus dados atuais)' },
                            { value: 'substituir', label: 'Substituir Tudo (restaura exatamente este arquivo)' }
                        ]
                    }
                ]
            });

            if (result && result.modo) {
                aplicarImportacao(parsed, result.modo);
            }
        } catch (err) {
            showToast('Arquivo JSON inválido ou corrompido.', 'error');
        }
        event.target.value = '';
    };
    reader.readAsText(file);
}

function hasSafetyBackup() {
    try { return Boolean(localStorage.getItem(SAFETY_BACKUP_KEY)); } catch (e) { return false; }
}

function saveSafetyBackupBeforeOverwrite() {
    try { localStorage.setItem(SAFETY_BACKUP_KEY, JSON.stringify(buildLotusBackupPayload())); } catch (e) {}
}

function undoLastBackupImport() {
    try {
        const raw = localStorage.getItem(SAFETY_BACKUP_KEY);
        if (!raw) {
            showToast('Nenhum ponto de restauração anterior disponível.', 'info');
            return;
        }
        const prev = JSON.parse(raw);
        localStorage.removeItem(SAFETY_BACKUP_KEY);
        aplicarImportacao(prev, 'substituir', true);
        showToast('Importação desfeita! Seus dados anteriores foram restaurados.', 'info');
    } catch (err) {
        showToast('Não foi possível restaurar o backup de segurança.', 'error');
    }
}

function aplicarImportacao(parsed, modo = 'substituir', skipSafetySave = false) {
    if (modo === 'substituir') {
        if (!skipSafetySave) saveSafetyBackupBeforeOverwrite();

        appState.config = {
            tema: parsed.config?.tema || appState.config.tema,
            aliquota_imposto: Number(parsed.config?.aliquota_imposto ?? DEFAULT_CONFIG.aliquota_imposto),
            faixas_margem: {
                critica: Number(parsed.config?.faixas_margem?.critica ?? DEFAULT_CONFIG.faixas_margem.critica),
                atencao: Number(parsed.config?.faixas_margem?.atencao ?? DEFAULT_CONFIG.faixas_margem.atencao),
                ideal: Number(parsed.config?.faixas_margem?.ideal ?? DEFAULT_CONFIG.faixas_margem.ideal)
            },
            canais_venda: Array.isArray(parsed.config?.canais_venda) ? parsed.config.canais_venda : undefined,
            parcelamento_taxas: Array.isArray(parsed.config?.parcelamento_taxas) ? parsed.config.parcelamento_taxas : undefined
        };
        const normFn = typeof normalizeCatalogItem === 'function' ? normalizeCatalogItem : (i => ({ ...i }));
        const normCli = typeof normalizeClientRecord === 'function' ? normalizeClientRecord : (c => ({ ...c }));
        appState.categorias = Array.isArray(parsed.categorias) ? parsed.categorias : [];
        appState.itens = Array.isArray(parsed.itens) ? parsed.itens.map(normFn) : [];
        appState.kits = Array.isArray(parsed.kits) ? parsed.kits.map(k => ({ ...k, estoque_pronto: Number(k.estoque_pronto || 0) })) : [];
        appState.vendas = Array.isArray(parsed.vendas) ? parsed.vendas : [];
        appState.clientes = Array.isArray(parsed.clientes) ? parsed.clientes.map(normCli) : [];
        if (parsed.lote_atual) appState.lote_atual = { ...parsed.lote_atual, abater_kits_prontos: Boolean(parsed.lote_atual.abater_kits_prontos) };
        appState.lotes_salvos = Array.isArray(parsed.lotes_salvos) ? parsed.lotes_salvos : [];
        appState.historico_compras = Array.isArray(parsed.historico_compras) ? parsed.historico_compras : [];
        appState.historico_baixas = Array.isArray(parsed.historico_baixas) ? parsed.historico_baixas : [];
        appState.last_backup_export = parsed.last_backup_export || new Date().toISOString();
        if (typeof ensureCategoriesInitialized === 'function') ensureCategoriesInitialized();
        if (typeof ensureChannelsInitialized === 'function') ensureChannelsInitialized();

        if (parsed.lotus_theme && typeof lotusThemeState !== 'undefined') {
            lotusThemeState = { ...lotusThemeState, ...parsed.lotus_theme };
            applyLotusTheme();
        }

        if (parsed.lotus_photos && typeof importPhotosFromBackupPayload === 'function') importPhotosFromBackupPayload(parsed.lotus_photos, 'substituir');
        saveState(true);
        if (typeof loadConfigForm === 'function') loadConfigForm();
        if (typeof refreshAllViews === 'function') refreshAllViews();
        if (!skipSafetySave) showToast('Backup Lótus restaurado com sucesso!');
        return;
    }

    if (modo === 'mesclar') {
        const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
        const itemIds = new Set(appState.itens.map(i => i.id));
        const itemNames = new Set(appState.itens.map(i => norm(i.nome)));
        let addItens = 0;

        const normFn = typeof normalizeCatalogItem === 'function' ? normalizeCatalogItem : (i => ({ ...i }));
        (Array.isArray(parsed.itens) ? parsed.itens : []).forEach(item => {
            if (!item || !item.id || itemIds.has(item.id) || itemNames.has(norm(item.nome))) return;
            appState.itens.push(normFn(item));
            itemIds.add(item.id);
            itemNames.add(norm(item.nome));
            addItens++;
        });

        const kitIds = new Set(appState.kits.map(k => k.id));
        let addKits = 0;
        (Array.isArray(parsed.kits) ? parsed.kits : []).forEach(kit => {
            if (!kit || !kit.id || kitIds.has(kit.id)) return;
            appState.kits.push({ ...kit, estoque_pronto: Number(kit.estoque_pronto || 0) });
            kitIds.add(kit.id);
            addKits++;
        });

        if (!Array.isArray(appState.historico_compras)) appState.historico_compras = [];
        if (!Array.isArray(appState.historico_baixas)) appState.historico_baixas = [];

        const compraIds = new Set(appState.historico_compras.map(c => c.id));
        const baixaIds = new Set(appState.historico_baixas.map(b => b.id));
        let addHist = 0;

        (Array.isArray(parsed.historico_compras) ? parsed.historico_compras : []).forEach(c => {
            if (!c || !c.id || compraIds.has(c.id)) return;
            appState.historico_compras.push({ ...c });
            compraIds.add(c.id);
            addHist++;
        });

        (Array.isArray(parsed.historico_baixas) ? parsed.historico_baixas : []).forEach(b => {
            if (!b || !b.id || baixaIds.has(b.id)) return;
            appState.historico_baixas.push({ ...b });
            baixaIds.add(b.id);
            addHist++;
        });

        appState.historico_compras.sort((a, b) => new Date(b.data) - new Date(a.data));
        appState.historico_baixas.sort((a, b) => new Date(b.data) - new Date(a.data));

        if (!Array.isArray(appState.lotes_salvos)) appState.lotes_salvos = [];
        const tplIds = new Set(appState.lotes_salvos.map(t => t.id));
        (Array.isArray(parsed.lotes_salvos) ? parsed.lotes_salvos : []).forEach(t => {
            if (t && t.id && !tplIds.has(t.id)) { appState.lotes_salvos.push({ ...t }); tplIds.add(t.id); }
        });

        if (!Array.isArray(appState.vendas)) appState.vendas = [];
        if (!Array.isArray(appState.clientes)) appState.clientes = [];
        const normCli = typeof normalizeClientRecord === 'function' ? normalizeClientRecord : (c => ({ ...c }));
        const mergeById = (target, incoming, mapFn) => {
            const ids = new Set(target.map(x => x.id));
            let added = 0;
            (Array.isArray(incoming) ? incoming : []).forEach(el => {
                if (el && el.id && !ids.has(el.id)) {
                    target.push(mapFn ? mapFn({ ...el }) : { ...el });
                    ids.add(el.id);
                    added++;
                }
            });
            return added;
        };
        const addVendas = mergeById(appState.vendas, parsed.vendas);
        appState.vendas.sort((a, b) => new Date(b.data_criacao || 0) - new Date(a.data_criacao || 0));
        const addClientes = mergeById(appState.clientes, parsed.clientes, normCli);
        if (!Array.isArray(appState.categorias)) appState.categorias = [];
        const catNames = new Set(appState.categorias.map(c => norm(c?.nome)));
        (Array.isArray(parsed.categorias) ? parsed.categorias : []).forEach(c => {
            if (c && c.nome && !catNames.has(norm(c.nome))) { appState.categorias.push({ ...c }); catNames.add(norm(c.nome)); }
        });
        if (typeof ensureCategoriesInitialized === 'function') ensureCategoriesInitialized();
        if (typeof ensureChannelsInitialized === 'function') ensureChannelsInitialized();

        if (parsed.lotus_photos && typeof importPhotosFromBackupPayload === 'function') importPhotosFromBackupPayload(parsed.lotus_photos, 'mesclar');
        saveState(true);
        if (typeof loadConfigForm === 'function') loadConfigForm();
        if (typeof refreshAllViews === 'function') refreshAllViews();
        showToast(`Mesclagem: +${addItens} insumo(s), +${addKits} kit(s), +${addVendas} venda(s), +${addClientes} cliente(s) e +${addHist} mov(s)!`);
    }
}

function exportLotusBackupJSON() { return exportBackupJson(); }
function importLotusBackupJSON(e) { return importBackupJson(e); }
