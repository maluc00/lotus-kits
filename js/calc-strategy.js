/**
 * ============================================================================
 * Sistema Lótus - Frente 3: Estratégico da Calculadora (Sandbox & Auditoria)
 * Sandbox de Kit Rápido + Auditoria & Reajuste de Preços do Portfólio
 * ============================================================================
 */

var calcSandboxItems = [];
var calcAuditFilter = 'atencao_critica'; // 'atencao_critica' | 'critica' | 'defasados' | 'todos'
var calcAuditSearch = '';
var calcAuditMode = 'percent'; // 'percent' | 'target_margin' | 'sync_and_preserve'
var calcAuditValue = 10;
var calcAuditRound90 = false;
var calcAuditSelectedKeys = new Set();
var calcAuditLimit = 25;
var _calcAuditLastPreview = [];

// ============================================================================
// A) SANDBOX DE KIT RÁPIDO
// ============================================================================

function buildCalcSandboxShellHtml() {
    return `
        <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs text-slate-400">Combine insumos do estoque para simular o CMV e converter em Kit Comercial pronto.</p>
            <button type="button" onclick="addDefaultPackagingToSandbox()" class="lotus-btn-secondary px-2.5 py-1 text-[11px]"><i data-lucide="package-plus" class="w-3.5 h-3.5 text-lotus-accent"></i> + Embalagem Padrão</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <input type="text" id="calc-sb-search" oninput="populateCalcSandboxSelect(this.value)" placeholder="Buscar insumo..." class="sm:col-span-4 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus-lotus">
            <select id="calc-sb-select" class="sm:col-span-5 lotus-select w-full" aria-label="Selecionar insumo para sandbox"></select>
            <div class="sm:col-span-3 flex gap-1.5">
                <input type="number" id="calc-sb-qty" min="0.01" step="any" value="1" class="w-16 px-2 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center font-bold text-xs focus-lotus" aria-label="Quantidade">
                <button type="button" onclick="addInsumoToCalcSandbox()" class="lotus-btn-primary flex-1 justify-center"><i data-lucide="plus" class="w-3.5 h-3.5"></i> Incluir</button>
            </div>
        </div>
        <div id="calc-sb-items" class="space-y-1.5 max-h-52 overflow-y-auto pr-1"></div>
        <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span class="text-slate-400">CMV somado no Sandbox: <strong id="calc-sb-total-cmv" class="text-lotus-accent">R$ 0,00</strong></span>
            <div class="flex items-center gap-2">
                <button type="button" onclick="clearCalcSandbox()" class="lotus-btn-ghost">Limpar Bancada</button>
                <button type="button" onclick="convertSandboxToKit()" class="lotus-btn-primary"><i data-lucide="boxes" class="w-3.5 h-3.5"></i> Transformar em Kit</button>
            </div>
        </div>`;
}

function populateCalcSandboxSelect(searchTerm = '') {
    const sel = document.getElementById('calc-sb-select');
    if (!sel) return;
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
    const q = norm(searchTerm);
    const list = (appState.itens || []).filter(i => !q || norm(i.nome).includes(q) || norm(i.categoria).includes(q))
        .sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
    sel.innerHTML = list.length === 0
        ? `<option value="">Nenhum insumo encontrado...</option>`
        : list.map(i => `<option value="${escapeHtml(i.id)}">${escapeHtml(i.nome)} — ${formatCurrency(i.custo)}/${escapeHtml(i.unidade || 'un')}</option>`).join('');
}

function _syncSandboxToCockpit() {
    if (calcSandboxItems.length === 0) return;
    const cmv = typeof computeKitItemsCMV === 'function' ? computeKitItemsCMV(calcSandboxItems) : 0;
    if (typeof clearCalcLoadedContext === 'function') clearCalcLoadedContext(false);
    const elCusto = document.getElementById('calc-custo');
    if (elCusto) elCusto.value = cmv.toFixed(2);
    if (typeof runQuickCalc === 'function') runQuickCalc();
}

function addInsumoToCalcSandbox(itemIdArg = null, qtyArg = null) {
    const itemId = itemIdArg || document.getElementById('calc-sb-select')?.value;
    const qty = Math.max(0.01, Number(qtyArg ?? document.getElementById('calc-sb-qty')?.value ?? 1) || 1);
    const item = (appState.itens || []).find(i => i.id === itemId);
    if (!item) return typeof showToast === 'function' && showToast('Selecione um insumo válido.', 'error');

    const ex = calcSandboxItems.find(d => d.item_id === item.id);
    if (ex) {
        ex.quantidade = Number((ex.quantidade + qty).toFixed(2));
        ex.custo_unitario_snapshot = Number(item.custo) || 0;
    } else {
        calcSandboxItems.push({ item_id: item.id, nome_snapshot: item.nome, custo_unitario_snapshot: Number(item.custo) || 0, quantidade: qty, unidade: item.unidade || 'un' });
    }
    const qEl = document.getElementById('calc-sb-qty');
    if (qEl) qEl.value = '1';
    _syncSandboxToCockpit();
    refreshCalcSandboxUI();
}

function addDefaultPackagingToSandbox() {
    const existing = new Set(calcSandboxItems.map(d => d.item_id));
    const packItems = (appState.itens || []).filter(i => {
        if (existing.has(i.id)) return false;
        const meta = typeof getCategoryMeta === 'function' ? getCategoryMeta(i.categoria) : null;
        return Boolean(meta?.operacional) || ['Embalagem', 'Etiqueta'].includes(i.categoria);
    }).slice(0, 5);
    if (packItems.length === 0) return typeof showToast === 'function' && showToast('Nenhuma embalagem operacional nova encontrada para adicionar.', 'info');
    packItems.forEach(i => calcSandboxItems.push({ item_id: i.id, nome_snapshot: i.nome, custo_unitario_snapshot: Number(i.custo) || 0, quantidade: 1, unidade: i.unidade || 'un' }));
    _syncSandboxToCockpit();
    refreshCalcSandboxUI();
    if (typeof showToast === 'function') showToast(`${packItems.length} item(ns) de embalagem adicionados ao Sandbox!`, 'info');
}

function changeCalcSandboxItemQty(idx, delta) {
    if (!calcSandboxItems[idx]) return;
    const next = Number((calcSandboxItems[idx].quantidade + delta).toFixed(2));
    if (next <= 0) calcSandboxItems.splice(idx, 1);
    else calcSandboxItems[idx].quantidade = next;
    if (calcSandboxItems.length > 0) _syncSandboxToCockpit();
    refreshCalcSandboxUI();
}

function removeCalcSandboxItem(idx) {
    calcSandboxItems.splice(idx, 1);
    if (calcSandboxItems.length > 0) _syncSandboxToCockpit();
    refreshCalcSandboxUI();
}

function clearCalcSandbox() {
    calcSandboxItems = [];
    refreshCalcSandboxUI();
}

function refreshCalcSandboxUI() {
    const box = document.getElementById('calc-sb-items');
    const totEl = document.getElementById('calc-sb-total-cmv');
    const cmv = typeof computeKitItemsCMV === 'function' ? computeKitItemsCMV(calcSandboxItems) : 0;
    if (totEl) totEl.textContent = formatCurrency(cmv);
    if (!box) return;
    if (calcSandboxItems.length === 0) {
        box.innerHTML = `<div class="p-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">Nenhum insumo no Sandbox. Inclua itens acima para compor o custo direto na hora.</div>`;
        return;
    }
    box.innerHTML = calcSandboxItems.map((it, idx) => `
        <div class="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs">
            <div class="min-w-0 flex-1"><span class="font-semibold block truncate">${escapeHtml(it.nome_snapshot)}</span><span class="text-[11px] text-slate-400">${formatCurrency(it.custo_unitario_snapshot)} / ${escapeHtml(it.unidade || 'un')}</span></div>
            <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="changeCalcSandboxItemQty(${idx}, -1)" class="w-6 h-6 rounded-lg border border-slate-200 dark:border-slate-700 font-bold">-</button>
                <span class="px-1.5 font-bold">${formatQty(it.quantidade, it.unidade)}</span>
                <button type="button" onclick="changeCalcSandboxItemQty(${idx}, 1)" class="w-6 h-6 rounded-lg border border-slate-200 dark:border-slate-700 font-bold">+</button>
                <strong class="w-16 text-right">${formatCurrency(it.custo_unitario_snapshot * it.quantidade)}</strong>
                <button type="button" onclick="removeCalcSandboxItem(${idx})" class="p-1 text-slate-400 hover:text-rose-500" aria-label="Remover"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
            </div>
        </div>`).join('');
    if (window.lucide) window.lucide.createIcons();
}

function convertSandboxToKit() {
    if (calcSandboxItems.length === 0) return typeof showToast === 'function' && showToast('Inclua ao menos 1 insumo no Sandbox antes de converter em Kit.', 'error');
    const preco = calcMode === 'B' ? Math.max(0, Number(lastCalculatedSuggestedPrice) || 0) : Math.max(0, Number(document.getElementById('calc-preco')?.value || 0) || 0);
    const com = Math.max(0, Number(document.getElementById('calc-comissao')?.value || 0) || 0);
    const extraVal = typeof getCalcExtraCostValue === 'function' ? getCalcExtraCostValue() : 0;

    if (typeof switchTab === 'function') switchTab('kits');
    if (typeof openKitBuilderModal === 'function') {
        openKitBuilderModal();
        draftKitItems = JSON.parse(JSON.stringify(calcSandboxItems));
        const kitPreco = document.getElementById('kit-preco-venda') || document.getElementById('kit-preco');
        const kitCom = document.getElementById('kit-comissao-val') || document.getElementById('kit-comissao');
        const kitExtra = document.getElementById('kit-custo-extra');
        if (kitPreco) kitPreco.value = preco.toFixed(2);
        if (kitCom) kitCom.value = com;
        if (kitExtra) kitExtra.value = extraVal > 0 ? extraVal.toFixed(2) : '0.00';
        if (typeof setKitComissaoType === 'function') setKitComissaoType(calcComissaoType);
        if (typeof renderDraftKitTable === 'function') renderDraftKitTable();
        if (typeof updateKitPreview === 'function') updateKitPreview();
    }
    if (typeof showToast === 'function') showToast(`${calcSandboxItems.length} insumo(s) e preço (${formatCurrency(preco)}) transferidos para o Construtor de Kits!`, 'success');
}

// ============================================================================
// B) AUDITORIA & REAJUSTE DE PREÇOS DO PORTFÓLIO
// ============================================================================

function buildPortfolioPriceAudit({ filter = 'atencao_critica', search = '' } = {}) {
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
    const q = norm(search);
    const itemsMap = new Map((appState.itens || []).map(i => [i.id, i]));
    const allEntries = [];

    (appState.kits || []).forEach(kit => {
        const metrics = getSavedKitMetrics(kit);
        const div = typeof checkKitSnapshotDivergence === 'function' ? checkKitSnapshotDivergence(kit) : { isOutdated: false };
        const liveInsumos = (kit.itens_snapshot || []).reduce((acc, s) => {
            const ref = itemsMap.get(s.item_id);
            const c = ref ? Number(ref.custo || 0) : Number(s.custo_unitario_snapshot || 0);
            return acc + c * (Number(s.quantidade) || 0);
        }, 0);
        allEntries.push({
            key: `kit:${kit.id}`, tipo: 'kit', id: kit.id, nome: kit.nome, categoria: kit.categoria || 'Kits Temáticos',
            metrics, faixa: getSemaphoreClassKey(metrics.margem), outdated: Boolean(div.isOutdated),
            liveCmv: Number((liveInsumos + Math.max(0, Number(kit.custo_extra) || 0)).toFixed(2)),
            tipoComissao: kit.tipo_comissao || 'percentual', valorComissao: Number(kit.valor_comissao || 0)
        });
    });

    (appState.itens || []).filter(i => Boolean(i.vendavel_avulso)).forEach(item => {
        const metrics = typeof getItemSaleMetrics === 'function' ? getItemSaleMetrics(item) : calculateKitMetrics({ precoVenda: item.preco_venda || 0, cmvInsumos: item.custo || 0, tipoComissao: item.tipo_comissao || 'percentual', valorComissao: item.valor_comissao || 0 });
        allEntries.push({
            key: `avulso:${item.id}`, tipo: 'avulso', id: item.id, nome: item.nome, categoria: item.categoria || 'Produto',
            metrics, faixa: getSemaphoreClassKey(metrics.margem), outdated: false, liveCmv: Number(item.custo || 0),
            tipoComissao: item.tipo_comissao || 'percentual', valorComissao: Number(item.valor_comissao || 0)
        });
    });

    const summary = {
        total: allEntries.length,
        critica: allEntries.filter(e => e.faixa === 'critica').length,
        atencao: allEntries.filter(e => e.faixa === 'atencao').length,
        saudavel: allEntries.filter(e => e.faixa === 'ideal' || e.faixa === 'excelente').length,
        outdated: allEntries.filter(e => e.outdated).length
    };

    const rows = allEntries.filter(e => {
        if (filter === 'critica' && e.faixa !== 'critica') return false;
        if (filter === 'defasados' && !e.outdated) return false;
        if (filter === 'atencao_critica' && !(e.faixa === 'critica' || e.faixa === 'atencao' || e.outdated)) return false;
        if (q && !norm(`${e.nome} ${e.categoria}`).includes(q)) return false;
        return true;
    }).sort((a, b) => a.metrics.margem - b.metrics.margem);

    return { rows, summary };
}

function simulateMassPriceAdjustment(rows = [], { mode = 'percent', value = 10, round90 = false } = {}) {
    const val = Number(value) || 0;
    const minAtencao = Number(appState?.config?.faixas_margem?.atencao ?? 40);
    return (rows || []).map(row => {
        const pvAtual = Number(row.metrics.pv || 0), margemAtual = Number(row.metrics.margem || 0), lucroAtual = Number(row.metrics.lucro || 0);
        const syncKit = mode === 'sync_and_preserve' && row.tipo === 'kit' && row.outdated;
        const baseCmv = syncKit ? row.liveCmv : row.metrics.cmv;
        let pvCalc = pvAtual;

        if (mode === 'percent') {
            pvCalc = pvAtual * (1 + val / 100);
        } else if (mode === 'target_margin' && margemAtual < val) {
            const sug = suggestPriceByTargetMargin({ cmvTotal: row.metrics.cmv, targetMarginPct: val, tipoComissao: row.tipoComissao, valorComissao: row.valorComissao });
            if (sug.feasible) pvCalc = sug.precoSugerido;
        } else if (syncKit) {
            const targetM = Math.max(margemAtual, minAtencao);
            const sug = suggestPriceByTargetMargin({ cmvTotal: baseCmv, targetMarginPct: targetM, tipoComissao: row.tipoComissao, valorComissao: row.valorComissao });
            if (sug.feasible) pvCalc = sug.precoSugerido;
        }

        if (round90 && pvCalc > 0 && (Math.abs(pvCalc - pvAtual) >= 0.01 || syncKit)) pvCalc = roundPsychologicalPrice(pvCalc, 0.90);
        const pvNovo = Number(Math.max(0, pvCalc).toFixed(2));
        const newM = calculateKitMetrics({ precoVenda: pvNovo, cmvInsumos: baseCmv, custoExtra: 0, tipoComissao: row.tipoComissao, valorComissao: row.valorComissao });
        const changed = Math.abs(pvNovo - pvAtual) >= 0.01 || syncKit;
        return { ...row, pvAtual, pvNovo, deltaPv: Number((pvNovo - pvAtual).toFixed(2)), margemAtual, margemNova: newM.margem, lucroAtual, lucroNovo: newM.lucro, changed, syncKit };
    });
}

function applyMassPriceAdjustment(previewRows = [], selectedKeys = null) {
    const targets = (previewRows || []).filter(r => r.changed && (!selectedKeys || selectedKeys.has(r.key)));
    if (targets.length === 0) return { updated: 0 };

    const itemsMap = new Map((appState.itens || []).map(i => [i.id, i]));
    const beforeSnapshots = [];

    targets.forEach(r => {
        if (r.tipo === 'kit') {
            const kit = (appState.kits || []).find(k => k.id === r.id);
            if (!kit) return;
            beforeSnapshots.push({ tipo: 'kit', id: kit.id, snap: JSON.parse(JSON.stringify(kit)) });
            kit.preco_venda = r.pvNovo;
            if (r.syncKit) {
                (kit.itens_snapshot || []).forEach(s => {
                    const ref = itemsMap.get(s.item_id);
                    if (ref) s.custo_unitario_snapshot = Number(ref.custo) || 0;
                });
                kit.custo_total_gravado = computeKitItemsCMV(kit.itens_snapshot) + Math.max(0, Number(kit.custo_extra) || 0);
            }
        } else {
            const item = (appState.itens || []).find(i => i.id === r.id);
            if (!item) return;
            beforeSnapshots.push({ tipo: 'avulso', id: item.id, snap: JSON.parse(JSON.stringify(item)) });
            item.preco_venda = r.pvNovo;
        }
    });

    saveState(true);
    if (typeof refreshCalcAuditUI === 'function') refreshCalcAuditUI();
    if (typeof showToast === 'function') {
        showToast(`${beforeSnapshots.length} preço(s) reajustado(s) com sucesso!`, 'success', {
            onUndo: () => {
                beforeSnapshots.forEach(b => {
                    const arr = b.tipo === 'kit' ? appState.kits : appState.itens;
                    const found = (arr || []).find(x => x.id === b.id);
                    if (found) Object.assign(found, b.snap);
                });
                saveState(true);
                if (typeof refreshCalcAuditUI === 'function') refreshCalcAuditUI();
                showToast('Reajuste em lote desfeito.', 'info');
            }
        });
    }
    return { updated: beforeSnapshots.length };
}

function buildCalcAuditShellHtml() {
    const fPill = (k, lbl) => `<button type="button" id="btn-calc-audit-flt-${k}" onclick="setCalcAuditFilter('${k}')" class="btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold">${lbl}</button>`;
    return `
        <div id="calc-audit-summary" class="lotus-summary-strip"></div>
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">${fPill('atencao_critica', 'Críticos / Atenção')}${fPill('critica', 'Só Críticos')}${fPill('defasados', 'Defasados')}${fPill('todos', 'Todos')}</div>
            <input type="text" id="calc-audit-search" oninput="handleCalcAuditSearch(this.value)" placeholder="Buscar produto ou kit na auditoria..." class="lg:w-64 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus-lotus">
        </div>
        <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-2">
                <select id="calc-audit-mode" onchange="setCalcAuditMode(this.value)" class="lotus-select" aria-label="Estratégia de reajuste"><option value="percent">Reajuste percentual (%)</option><option value="target_margin">Trazer p/ margem mínima (%)</option><option value="sync_and_preserve">Sincronizar defasados e preservar margem</option></select>
                <input type="number" id="calc-audit-value" value="10" step="0.5" oninput="setCalcAuditValue(this.value)" class="w-20 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-xs focus-lotus" aria-label="Valor do reajuste">
                <label class="inline-flex items-center gap-1.5 cursor-pointer select-none"><input type="checkbox" id="calc-audit-round90" onchange="toggleCalcAuditRound90(this.checked)" class="rounded text-lotus-accent"><span>Final ,90</span></label>
            </div>
            <button type="button" onclick="confirmApplyCalcMassAudit()" class="lotus-btn-primary text-xs"><i data-lucide="check-circle-2" class="w-3.5 h-3.5"></i> Aplicar Reajuste (<span id="calc-audit-sel-count">0</span>)</button>
        </div>
        <div id="calc-audit-table" class="overflow-x-auto"></div>`;
}

function setCalcAuditFilter(f) { calcAuditFilter = f; calcAuditLimit = 25; refreshCalcAuditUI(); }
function handleCalcAuditSearch(q) { calcAuditSearch = q || ''; calcAuditLimit = 25; refreshCalcAuditUI(); }
function setCalcAuditMode(m) {
    calcAuditMode = m;
    const vEl = document.getElementById('calc-audit-value');
    if (vEl) {
        vEl.classList.toggle('hidden', m === 'sync_and_preserve');
        if (m === 'target_margin' && Number(vEl.value) < 20) { vEl.value = String(appState?.config?.faixas_margem?.atencao ?? 40); calcAuditValue = Number(vEl.value); }
    }
    refreshCalcAuditUI();
}
function setCalcAuditValue(v) { calcAuditValue = Number(v) || 0; refreshCalcAuditUI(); }
function toggleCalcAuditRound90(checked) { calcAuditRound90 = Boolean(checked); refreshCalcAuditUI(); }
function toggleCalcAuditRowKey(key, checked) { if (checked) calcAuditSelectedKeys.add(key); else calcAuditSelectedKeys.delete(key); const c = document.getElementById('calc-audit-sel-count'); if (c) c.textContent = String(_calcAuditLastPreview.filter(r => r.changed && calcAuditSelectedKeys.has(r.key)).length); }
function toggleCalcAuditSelectAll(checked) { _calcAuditLastPreview.forEach(r => checked ? calcAuditSelectedKeys.add(r.key) : calcAuditSelectedKeys.delete(r.key)); refreshCalcAuditUI(); }
function loadMoreCalcAuditRows() { calcAuditLimit += 25; refreshCalcAuditUI(); }

function confirmApplyCalcMassAudit() {
    const targets = _calcAuditLastPreview.filter(r => r.changed && calcAuditSelectedKeys.has(r.key));
    if (targets.length === 0) return typeof showToast === 'function' && showToast('Selecione ao menos 1 item com alteração prevista.', 'info');
    if (typeof openCustomModal === 'function') {
        openCustomModal('Aplicar Reajuste no Portfólio?', `Serão atualizados ${targets.length} item(ns)/kit(s) selecionados. Você poderá desfazer imediatamente pelo Toast.`, () => {
            applyMassPriceAdjustment(_calcAuditLastPreview, calcAuditSelectedKeys);
            return true;
        });
    } else applyMassPriceAdjustment(_calcAuditLastPreview, calcAuditSelectedKeys);
}

function refreshCalcAuditUI() {
    const { rows, summary } = buildPortfolioPriceAudit({ filter: calcAuditFilter, search: calcAuditSearch });
    const preview = simulateMassPriceAdjustment(rows, { mode: calcAuditMode, value: calcAuditValue, round90: calcAuditRound90 });
    _calcAuditLastPreview = preview;
    const validKeys = new Set(preview.map(r => r.key));
    calcAuditSelectedKeys.forEach(k => { if (!validKeys.has(k)) calcAuditSelectedKeys.delete(k); });
    if (calcAuditSelectedKeys.size === 0 && preview.some(r => r.changed)) preview.filter(r => r.changed).forEach(r => calcAuditSelectedKeys.add(r.key));

    ['atencao_critica', 'critica', 'defasados', 'todos'].forEach(k => {
        const b = document.getElementById(`btn-calc-audit-flt-${k}`);
        if (b) b.className = k === calcAuditFilter ? 'btn-press px-2.5 py-1 rounded-lg text-[11px] font-bold bg-lotus-accent text-white shadow-sm' : 'btn-press px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400';
    });
    const sumEl = document.getElementById('calc-audit-summary');
    if (sumEl) sumEl.innerHTML = `<span>Portfólio: <strong>${summary.total}</strong></span><span>Críticos: <strong class="text-rose-500">${summary.critica}</strong></span><span>Atenção: <strong class="text-amber-500">${summary.atencao}</strong></span><span>Defasados: <strong class="text-amber-500">${summary.outdated}</strong></span><span>Saudáveis: <strong class="text-emerald-500">${summary.saudavel}</strong></span>`;
    const cntEl = document.getElementById('calc-audit-sel-count');
    if (cntEl) cntEl.textContent = String(preview.filter(r => r.changed && calcAuditSelectedKeys.has(r.key)).length);

    const slot = document.getElementById('calc-audit-table');
    if (!slot) return;
    if (preview.length === 0) { slot.innerHTML = `<p class="text-xs text-slate-400 py-5 text-center">Nenhum item ou kit neste filtro.</p>`; return; }
    const vis = preview.slice(0, calcAuditLimit), rem = preview.length - vis.length;
    slot.innerHTML = `
        <table class="w-full text-left border-collapse text-[11px] min-w-[540px]">
            <thead><tr class="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase"><th class="py-1.5 pr-2"><input type="checkbox" checked onchange="toggleCalcAuditSelectAll(this.checked)" aria-label="Selecionar todos"></th><th class="py-1.5 px-2">Produto / Kit</th><th class="py-1.5 px-2 text-right">Atual</th><th class="py-1.5 px-2 text-right">Proposto</th><th class="py-1.5 pl-2 text-right">Margem</th></tr></thead>
            <tbody class="divide-y divide-slate-100 dark:divide-slate-800/70">
                ${vis.map(r => `<tr><td class="py-1.5 pr-2"><input type="checkbox" ${calcAuditSelectedKeys.has(r.key) ? 'checked' : ''} onchange="toggleCalcAuditRowKey('${escapeHtml(r.key)}', this.checked)"></td><td class="py-1.5 px-2"><span class="font-bold block truncate max-w-[200px]">${escapeHtml(r.nome)}</span><span class="text-[10px] text-slate-400">${r.tipo === 'kit' ? 'Kit' : 'Avulso'}${r.outdated ? ' • Defasado' : ''}</span></td><td class="py-1.5 px-2 text-right">${formatCurrency(r.pvAtual)}</td><td class="py-1.5 px-2 text-right font-bold ${r.changed ? 'text-lotus-accent' : 'text-slate-400'}">${formatCurrency(r.pvNovo)}</td><td class="py-1.5 pl-2 text-right">${formatPercent(r.margemAtual)} &rarr; <strong class="${r.margemNova >= (appState?.config?.faixas_margem?.atencao ?? 40) ? 'text-emerald-500' : 'text-amber-500'}">${formatPercent(r.margemNova)}</strong></td></tr>`).join('')}
            </tbody>
        </table>${rem > 0 ? `<div class="pt-2 text-center"><button type="button" onclick="loadMoreCalcAuditRows()" class="lotus-btn-secondary">Carregar mais (+${Math.min(25, rem)} de ${rem})</button></div>` : ''}`;
}

if (typeof window !== 'undefined') {
    window.buildPortfolioPriceAudit = buildPortfolioPriceAudit;
    window.simulateMassPriceAdjustment = simulateMassPriceAdjustment;
    window.applyMassPriceAdjustment = applyMassPriceAdjustment;
}
