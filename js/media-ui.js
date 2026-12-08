/**
 * ============================================================================
 * Sistema Lótus - Interface Visual, Miniaturas, Colagem & Seletor de Fotos
 * Arquivo: js/media-ui.js (< 230 linhas)
 * ============================================================================
 */

var draftKitPhotoDataUrl = null; // null = sem alteração | '__REMOVE__' = remover | 'data:image/...' = nova foto

function renderEntityVisualInner(tipo, entry, opts = {}) {
    const isKit = tipo === 'kit';
    const entityKind = isKit ? 'kit' : 'item';
    const ownUrl = typeof getEntityPhotoUrl === 'function' ? getEntityPhotoUrl(entityKind, entry) : null;
    const fitCls = opts.contain ? 'object-contain bg-slate-950/5 dark:bg-slate-950/40' : 'object-cover';

    if (ownUrl) {
        return `<img src="${ownUrl}" alt="${escapeHtml(entry?.nome || 'Foto')}" class="w-full h-full ${fitCls}">`;
    }

    if (isKit && typeof getKitCollagePhotoUrls === 'function') {
        const collage = getKitCollagePhotoUrls(entry, 4);
        if (collage.length > 0) {
            const imgs = collage.length === 1
                ? `<img src="${collage[0]}" alt="${escapeHtml(entry?.nome || 'Kit')}" class="w-full h-full ${fitCls}">`
                : `<div class="w-full h-full grid grid-cols-2 gap-0.5 bg-slate-200 dark:bg-slate-800">${collage.slice(0, 4).map(u => `<img src="${u}" alt="" class="w-full h-full object-cover">`).join('')}</div>`;
            const badge = !opts.compact
                ? `<span class="absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-950/75 text-white backdrop-blur-sm">Colagem dos itens</span>`
                : '';
            return `${imgs}${badge}`;
        }
    }

    const catName = isKit ? (entry?.categoria || 'Kits Temáticos') : (entry?.categoria || 'Produto');
    const cor = typeof _getPortfolioItemTone === 'function' ? _getPortfolioItemTone(catName) : '#f472b6';
    const icon = isKit ? 'boxes' : 'sparkles';
    if (opts.compact) {
        return `<i data-lucide="${icon}" class="w-4 h-4" style="color:${cor}"></i>`;
    }
    return `
        <div class="w-full h-full flex flex-col items-center justify-center p-3 text-center" style="background:linear-gradient(135deg,${cor}22,${cor}08)">
            <div class="w-14 h-14 rounded-2xl flex items-center justify-center border shadow-sm" style="background:${cor}20;border-color:${cor}40;color:${cor}">
                <i data-lucide="${icon}" class="w-7 h-7"></i>
            </div>
            ${opts.showHint ? '<span class="text-[10px] font-medium text-slate-400 mt-1.5 group-hover:text-lotus-accent transition">Clique para detalhes</span>' : ''}
        </div>`;
}

function _getHiddenPhotoInput() {
    if (typeof document === 'undefined') return null;
    let inp = document.getElementById('lotus-photo-file-input');
    if (!inp && document.body) {
        inp = document.createElement('input');
        inp.type = 'file';
        inp.id = 'lotus-photo-file-input';
        inp.accept = 'image/*';
        inp.className = 'hidden';
        document.body.appendChild(inp);
    }
    return inp;
}

function _selectAndCompressPhoto(onCompressed) {
    const inp = _getHiddenPhotoInput();
    if (!inp) return;
    inp.value = '';
    inp.onchange = async (ev) => {
        const file = ev.target?.files?.[0];
        if (!file) return;
        try {
            const dataUrl = await compressImageFileToDataUrl(file, 720, 0.78);
            onCompressed(dataUrl);
        } catch (err) {
            if (typeof showToast === 'function') showToast(err.message || 'Erro ao processar foto.', 'error');
        }
    };
    inp.click();
}

function pickPhotoForEntity(tipo, entityId, onDone = null) {
    const entityKind = tipo === 'kit' ? 'kit' : 'item';
    _selectAndCompressPhoto((dataUrl) => {
        attachPhotoToEntity(entityKind, entityId, dataUrl);
        if (typeof showToast === 'function') showToast('Foto salva offline com sucesso!');
        if (typeof onDone === 'function') onDone();
    });
}

async function removePhotoWithConfirm(tipo, entityId, onDone = null) {
    const entityKind = tipo === 'kit' ? 'kit' : 'item';
    const ok = await openCustomModal(
        'Remover Foto de Referência?',
        'A imagem será removida do armazenamento local deste dispositivo.',
        () => true
    );
    if (!ok) return;
    removePhotoFromEntity(entityKind, entityId);
    if (typeof showToast === 'function') showToast('Foto removida.', 'info');
    if (typeof onDone === 'function') onDone();
}

function pickDraftKitPhoto() {
    _selectAndCompressPhoto((dataUrl) => {
        draftKitPhotoDataUrl = dataUrl;
        renderKitBuilderPhotoSection();
        if (typeof showToast === 'function') showToast('Foto anexada ao rascunho! Salve o kit para aplicar.', 'info');
    });
}

function removeDraftKitPhoto() {
    draftKitPhotoDataUrl = '__REMOVE__';
    renderKitBuilderPhotoSection();
}

function renderKitBuilderPhotoSection() {
    const slot = document.getElementById('kit-builder-photo-slot');
    if (!slot) return;
    const existingKit = editingKitId ? (appState.kits || []).find(k => k.id === editingKitId) : null;
    const existingUrl = (draftKitPhotoDataUrl !== '__REMOVE__' && existingKit) ? getEntityPhotoUrl('kit', existingKit) : null;
    const previewUrl = (draftKitPhotoDataUrl && draftKitPhotoDataUrl !== '__REMOVE__') ? draftKitPhotoDataUrl : existingUrl;
    const hasOwn = Boolean(previewUrl);
    const thumbHtml = hasOwn
        ? `<img src="${previewUrl}" alt="Foto do Kit" class="w-full h-full object-cover">`
        : (existingKit ? renderEntityVisualInner('kit', existingKit, { compact: true }) : `<i data-lucide="camera" class="w-4 h-4 text-slate-400"></i>`);

    slot.innerHTML = `
        <div class="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
            <div class="flex items-center gap-2.5 min-w-0">
                <div class="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center bg-white dark:bg-slate-900 shrink-0">${thumbHtml}</div>
                <div class="min-w-0">
                    <span class="text-xs font-semibold block truncate">${hasOwn ? 'Foto do Kit definida' : 'Foto de Referência (Opcional)'}</span>
                    <span class="text-[10px] text-slate-400 block truncate">${hasOwn ? 'Salva offline em IndexedDB' : 'Sem foto própria, exibe colagem dos itens'}</span>
                </div>
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="pickDraftKitPhoto()" class="lotus-btn-secondary px-2.5 py-1.5 text-[11px]"><i data-lucide="camera" class="w-3.5 h-3.5 text-lotus-accent"></i> ${hasOwn ? 'Trocar' : 'Foto'}</button>
                ${hasOwn ? `<button type="button" onclick="removeDraftKitPhoto()" class="lotus-btn-ghost px-2 py-1.5 text-[11px] text-rose-500">Remover</button>` : ''}
            </div>
        </div>`;
    if (window.lucide) window.lucide.createIcons();
}
