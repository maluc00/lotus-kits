/**
 * ============================================================================
 * Sistema Lótus - Construtor de Fichas Técnicas & Precificação Widescreen
 * Arquivo: js/kits-builder.js (< 450 linhas)
 * ============================================================================
 */

var editingKitId = null;

function openKitBuilderModal(kitId = null) {
    editingKitId = kitId;
    const backdrop = document.getElementById('kit-builder-modal-backdrop');
    const modalTitle = document.getElementById('kit-builder-modal-title');
    const clearBtn = document.getElementById('btn-clear-draft-kit');

    if (typeof syncCategoryFilterDropdowns === 'function') syncCategoryFilterDropdowns();
    if (typeof draftKitPhotoDataUrl !== 'undefined') draftKitPhotoDataUrl = null;
    const elCat = document.getElementById('kit-categoria');

    if (kitId) {
        const kit = appState.kits.find(k => k.id === kitId);
        if (!kit) return;
        if (modalTitle) modalTitle.textContent = `Editar Kit: ${kit.nome}`;
        if (clearBtn) clearBtn.classList.add('hidden');

        draftKitItems = (kit.itens_snapshot || []).map(snap => ({ ...snap }));
        kitComissaoType = kit.tipo_comissao || 'percentual';

        const elNome = document.getElementById('kit-nome');
        const elPreco = document.getElementById('kit-preco') || document.getElementById('kit-preco-venda');
        const elCom = document.getElementById('kit-comissao') || document.getElementById('kit-comissao-val');
        const elExtra = document.getElementById('kit-custo-extra');

        if (elNome) elNome.value = kit.nome || '';
        if (elCat) elCat.value = kit.categoria || 'Kits Temáticos';
        if (elPreco) elPreco.value = Number(kit.preco_venda || 0).toFixed(2);
        if (elCom) elCom.value = Number(kit.valor_comissao || 0);
        if (elExtra) elExtra.value = Number(kit.custo_extra || 0).toFixed(2);
    } else {
        if (modalTitle) modalTitle.textContent = 'Montar Novo Kit Comercial';
        if (clearBtn) clearBtn.classList.remove('hidden');
        resetKitDraft();
        if (elCat) elCat.value = 'Kits Temáticos';
    }

    const searchInput = document.getElementById('kit-search-insumo');
    if (searchInput) searchInput.value = '';

    setKitComissaoType(kitComissaoType);
    populateKitInsumosSelect('');
    renderDraftKitTable();
    renderKitTargetMarginButtons();
    updateKitPreview();
    if (typeof renderKitBuilderPhotoSection === 'function') renderKitBuilderPhotoSection();

    if (backdrop) {
        backdrop.classList.remove('hidden');
        backdrop.classList.add('flex');
    }
    if (typeof syncSideCalcWithActiveForm === 'function') syncSideCalcWithActiveForm(true);
    if (window.lucide) window.lucide.createIcons();
}

function closeKitBuilderModal() {
    const backdrop = document.getElementById('kit-builder-modal-backdrop');
    if (backdrop) {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
    }
    editingKitId = null;
    if (typeof syncSideCalcWithActiveForm === 'function') syncSideCalcWithActiveForm(false);
}

function resetKitDraft() {
    draftKitItems = [];
    if (typeof draftKitPhotoDataUrl !== 'undefined') draftKitPhotoDataUrl = null;
    const elNome = document.getElementById('kit-nome');
    const elPreco = document.getElementById('kit-preco') || document.getElementById('kit-preco-venda');
    const elCom = document.getElementById('kit-comissao') || document.getElementById('kit-comissao-val');
    const elExtra = document.getElementById('kit-custo-extra');

    if (elNome) elNome.value = '';
    if (elPreco) elPreco.value = '0.00';
    if (elCom) elCom.value = '0.0';
    if (elExtra) elExtra.value = '0.00';

    renderDraftKitTable();
    updateKitPreview();
}

function populateKitInsumosSelect(searchTerm = '') {
    const select = document.getElementById('kit-select-insumo');
    if (!select) return;

    if (appState.itens.length === 0) {
        select.innerHTML = `<option value="">Nenhum insumo disponível. Cadastre na Aba Insumos...</option>`;
        return;
    }

    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
    const term = norm(searchTerm);
    const filtered = term
        ? appState.itens.filter(i => norm(i.nome).includes(term) || norm(i.categoria).includes(term))
        : appState.itens;

    if (filtered.length === 0) {
        select.innerHTML = `<option value="">Nenhum insumo encontrado para "${escapeHtml(searchTerm)}"</option>`;
        return;
    }

    const groups = {};
    filtered.forEach(item => {
        const cat = item.categoria || 'Outro';
        if (!groups[cat]) groups[cat] = [];
        groups[cat].push(item);
    });

    const groupsHtml = Object.keys(groups).sort().map(cat => {
        const options = groups[cat].sort((a, b) => a.nome.localeCompare(b.nome)).map(item =>
            `<option value="${item.id}">${escapeHtml(item.nome)} — ${formatCurrency(item.custo)}/${item.unidade || 'un'} (Est: ${formatQty(item.estoque_atual, item.unidade)})</option>`
        ).join('');
        return `<optgroup label="${escapeHtml(cat)}">${options}</optgroup>`;
    }).join('');

    if (term) {
        select.innerHTML = groupsHtml;
        select.value = filtered[0].id;
    } else {
        select.innerHTML = `<option value="">Selecione um insumo do catálogo...</option>` + groupsHtml;
    }
}

function renderKitTargetMarginButtons() {
    const container = document.getElementById('kit-target-margin-btns');
    if (!container) return;
    const f = appState.config.faixas_margem;
    const midIdeal = Number(((f.atencao + f.ideal) / 2).toFixed(1));

    container.innerHTML = `
        <button type="button" onclick="suggestPriceForKit(${f.atencao})" class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-lotus-accent text-xs font-semibold transition">Mín. Ideal (${f.atencao}%)</button>
        <button type="button" onclick="suggestPriceForKit(${midIdeal})" class="px-2.5 py-1 rounded-lg bg-lotus-soft border text-xs font-bold transition">Meta (${midIdeal}%)</button>
        <button type="button" onclick="suggestPriceForKit(${f.ideal})" class="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-lotus-accent text-xs font-semibold transition">Excelente (${f.ideal}%)</button>
        <button type="button" onclick="roundKitSalePrice(0.90)" class="px-2.5 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 hover:opacity-85 text-[11px] font-semibold transition ml-auto" title="Arredondar para final ,90">Arredondar ,90</button>
    `;
}

function stepBuilderQty(delta) {
    const input = document.getElementById('kit-insumo-qty');
    if (!input) return;
    const current = Number(input.value) || 1;
    input.value = Math.max(0.1, Number((current + delta).toFixed(2)));
}

function addInsumoToDraftKit() {
    const select = document.getElementById('kit-select-insumo');
    const itemId = select ? select.value : '';
    const qtyInput = document.getElementById('kit-insumo-qty');
    const quantidade = Math.max(0.01, Number(qtyInput ? qtyInput.value : 1) || 1);

    if (!itemId) {
        showToast('Selecione um insumo do catálogo para incluir no kit.', 'error');
        return;
    }

    const catalogItem = appState.itens.find(i => i.id === itemId);
    if (!catalogItem) return;

    const existingIdx = draftKitItems.findIndex(d => d.item_id === itemId);
    if (existingIdx > -1) {
        draftKitItems[existingIdx].quantidade = Number((draftKitItems[existingIdx].quantidade + quantidade).toFixed(2));
        draftKitItems[existingIdx].nome_snapshot = catalogItem.nome;
        draftKitItems[existingIdx].custo_unitario_snapshot = Number(catalogItem.custo);
        draftKitItems[existingIdx].unidade = catalogItem.unidade || 'un';
    } else {
        draftKitItems.push({
            item_id: catalogItem.id,
            nome_snapshot: catalogItem.nome,
            custo_unitario_snapshot: Number(catalogItem.custo),
            quantidade: quantidade,
            unidade: catalogItem.unidade || 'un'
        });
    }

    if (qtyInput) qtyInput.value = '1';
    const searchInput = document.getElementById('kit-search-insumo');
    if (searchInput && searchInput.value) {
        searchInput.value = '';
        populateKitInsumosSelect('');
    }
    if (select) select.value = '';

    renderDraftKitTable();
    updateKitPreview();
}

function changeDraftItemQty(index, delta) {
    if (!draftKitItems[index]) return;
    const nextQty = Number((draftKitItems[index].quantidade + delta).toFixed(2));
    if (nextQty <= 0) draftKitItems.splice(index, 1);
    else draftKitItems[index].quantidade = nextQty;
    renderDraftKitTable();
    updateKitPreview();
}

function removeDraftItem(index) {
    draftKitItems.splice(index, 1);
    renderDraftKitTable();
    updateKitPreview();
}

function renderDraftKitTable() {
    const container = document.getElementById('kit-draft-table-container') || document.getElementById('kit-builder-items-container');
    const counterEl = document.getElementById('kit-draft-items-count');
    if (!container) return;

    const totalUnits = draftKitItems.reduce((acc, i) => acc + i.quantidade, 0);
    if (counterEl) counterEl.textContent = `${formatQty(totalUnits)} un (${draftKitItems.length} tipo${draftKitItems.length !== 1 ? 's' : ''})`;

    if (draftKitItems.length === 0) {
        container.innerHTML = `<div class="p-6 text-center text-xs text-slate-400"><i data-lucide="layers" class="w-8 h-8 mx-auto mb-2 opacity-40"></i>Nenhum insumo incluído neste kit ainda. Selecione acima e clique em <strong>+ Incluir</strong>.</div>`;
        if (window.lucide) window.lucide.createIcons();
        return;
    }

    container.innerHTML = `
        <div class="space-y-1.5 max-h-56 overflow-y-auto pr-1">
            ${draftKitItems.map((item, idx) => {
                const subtotal = item.custo_unitario_snapshot * item.quantidade;
                return `
                    <div class="flex items-center justify-between p-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs">
                        <div class="min-w-0 flex-1 pr-2">
                            <span class="font-semibold block truncate">${escapeHtml(item.nome_snapshot)}</span>
                            <span class="text-[11px] text-slate-400">${formatCurrency(item.custo_unitario_snapshot)} / ${item.unidade || 'un'}</span>
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                            <div class="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                                <button type="button" onclick="changeDraftItemQty(${idx}, -1)" class="w-6 h-6 rounded-l-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 font-bold">-</button>
                                <span class="px-2 font-bold">${formatQty(item.quantidade, item.unidade)}</span>
                                <button type="button" onclick="changeDraftItemQty(${idx}, 1)" class="w-6 h-6 rounded-r-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 font-bold">+</button>
                            </div>
                            <span class="w-16 text-right font-bold text-slate-700 dark:text-slate-200">${formatCurrency(subtotal)}</span>
                            <button type="button" onclick="removeDraftItem(${idx})" class="p-1 text-slate-400 hover:text-rose-500 transition"><i data-lucide="x" class="w-3.5 h-3.5"></i></button>
                        </div>
                    </div>
                `;
            }).join('')}
        </div>
    `;
    if (window.lucide) window.lucide.createIcons();
}

function updateKitPreview() {
    const rawCMV = computeKitItemsCMV(draftKitItems);
    const custoExtra = Math.max(0, Number(document.getElementById('kit-custo-extra')?.value) || 0);
    const precoVenda = Math.max(0, Number(document.getElementById('kit-preco')?.value || document.getElementById('kit-preco-venda')?.value) || 0);
    const comissaoVal = Math.max(0, Number(document.getElementById('kit-comissao')?.value || document.getElementById('kit-comissao-val')?.value) || 0);

    const m = calculateKitMetrics({
        precoVenda,
        cmvInsumos: rawCMV,
        custoExtra,
        tipoComissao: kitComissaoType,
        valorComissao: comissaoVal
    });

    const elCmv = document.getElementById('kit-prev-cmv') || document.getElementById('kit-preview-cmv');
    const elImp = document.getElementById('kit-prev-imposto') || document.getElementById('kit-preview-imposto');
    const elCom = document.getElementById('kit-prev-comissao') || document.getElementById('kit-preview-comissao');
    const elLucro = document.getElementById('kit-prev-lucro') || document.getElementById('kit-preview-lucro');
    const elMargem = document.getElementById('kit-prev-margem') || document.getElementById('kit-preview-margem');
    const elBadge = document.getElementById('kit-prev-semaphore-badge') || document.getElementById('kit-preview-badge');

    if (elCmv) elCmv.textContent = formatCurrency(m.cmv);
    if (elImp) elImp.textContent = `- ${formatCurrency(m.impostoReais)}`;
    if (elCom) elCom.textContent = `- ${formatCurrency(m.comissaoReais)}`;
    if (elLucro) {
        elLucro.textContent = formatCurrency(m.lucro);
        elLucro.className = `text-lg font-bold ${m.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}`;
    }
    if (elMargem) elMargem.textContent = formatPercent(m.margem);
    if (elBadge) elBadge.innerHTML = getSemaphoreBadgeHTML(m.margem);
}

function suggestPriceForKit(targetMarginPct) {
    const rawCMV = computeKitItemsCMV(draftKitItems);
    const custoExtra = Math.max(0, Number(document.getElementById('kit-custo-extra')?.value) || 0);
    const cmvTotal = rawCMV + custoExtra;
    if (cmvTotal <= 0) {
        showToast('Inclua insumos no kit primeiro para calcular o custo base.', 'error');
        return;
    }

    const comissaoVal = Math.max(0, Number(document.getElementById('kit-comissao')?.value || document.getElementById('kit-comissao-val')?.value) || 0);

    const sug = suggestPriceByTargetMargin({
        cmvTotal,
        targetMarginPct,
        tipoComissao: kitComissaoType,
        valorComissao: comissaoVal
    });

    if (!sug.feasible) {
        showToast('Margem inviável com os impostos e comissões atuais.', 'error');
        return;
    }

    const precoInput = document.getElementById('kit-preco') || document.getElementById('kit-preco-venda');
    if (precoInput) {
        precoInput.value = sug.precoSugerido.toFixed(2);
        updateKitPreview();
        showToast(`Preço sugerido p/ ${formatPercent(targetMarginPct)} de margem: ${formatCurrency(sug.precoSugerido)}!`, 'info');
    }
}

function roundKitSalePrice(ending) {
    const input = document.getElementById('kit-preco') || document.getElementById('kit-preco-venda');
    const val = Number(input?.value) || 0;
    if (val <= 0) return;
    const baseInt = Math.floor(val);
    let rounded = baseInt + ending;
    if (rounded < val) rounded += 1;
    input.value = rounded.toFixed(2);
    updateKitPreview();
    showToast(`Preço arredondado para ${formatCurrency(rounded)}!`, 'info');
}

function setKitComissaoType(type) {
    const isPercent = type === 'percent' || type === 'percentual';
    kitComissaoType = isPercent ? 'percentual' : 'fixo';
    const pctBtn = document.getElementById('btn-kit-com-pct') || document.getElementById('kit-btn-com-pct');
    const fixBtn = document.getElementById('btn-kit-com-fix') || document.getElementById('kit-btn-com-fix');
    const suffix = document.getElementById('kit-comissao-suffix');

    if (isPercent) {
        if (pctBtn) pctBtn.className = 'btn-press px-2 py-0.5 text-[10px] font-bold rounded bg-lotus-accent text-white';
        if (fixBtn) fixBtn.className = 'btn-press px-2 py-0.5 text-[10px] font-medium text-slate-400 rounded';
        if (suffix) suffix.textContent = '%';
    } else {
        if (fixBtn) fixBtn.className = 'btn-press px-2 py-0.5 text-[10px] font-bold rounded bg-lotus-accent text-white';
        if (pctBtn) pctBtn.className = 'btn-press px-2 py-0.5 text-[10px] font-medium text-slate-400 rounded';
        if (suffix) suffix.textContent = 'R$';
    }
    updateKitPreview();
}

function saveKit() {
    const nome = document.getElementById('kit-nome')?.value.trim();
    const categoria = document.getElementById('kit-categoria')?.value || 'Kits Temáticos';
    const preco = Math.max(0, Number(document.getElementById('kit-preco')?.value || document.getElementById('kit-preco-venda')?.value) || 0);
    const comissao = Math.max(0, Number(document.getElementById('kit-comissao')?.value || document.getElementById('kit-comissao-val')?.value) || 0);
    const custoExtra = Math.max(0, Number(document.getElementById('kit-custo-extra')?.value) || 0);

    if (!nome) {
        showToast('Informe o nome comercial do kit.', 'error');
        return;
    }
    if (draftKitItems.length === 0) {
        showToast('Inclua ao menos um insumo na ficha técnica do kit.', 'error');
        return;
    }
    if (preco <= 0) {
        showToast('Informe um Preço de Venda maior que R$ 0,00 para o kit.', 'error');
        return;
    }

    const cmvInsumos = computeKitItemsCMV(draftKitItems);
    const custoTotalGravado = cmvInsumos + custoExtra;

    let savedKitId = editingKitId;
    if (editingKitId) {
        const idx = appState.kits.findIndex(k => k.id === editingKitId);
        if (idx > -1) {
            appState.kits[idx] = {
                ...appState.kits[idx],
                nome,
                categoria,
                preco_venda: preco,
                tipo_comissao: kitComissaoType,
                valor_comissao: comissao,
                custo_extra: custoExtra,
                custo_total_gravado: custoTotalGravado,
                estoque_pronto: Number(appState.kits[idx].estoque_pronto || 0),
                itens_snapshot: JSON.parse(JSON.stringify(draftKitItems))
            };
            showToast(`Kit "${nome}" atualizado com sucesso!`);
        }
    } else {
        const newKit = {
            id: generateId('kit'),
            nome,
            categoria,
            preco_venda: preco,
            tipo_comissao: kitComissaoType,
            valor_comissao: comissao,
            custo_extra: custoExtra,
            custo_total_gravado: custoTotalGravado,
            estoque_pronto: 0,
            foto_id: null,
            itens_snapshot: JSON.parse(JSON.stringify(draftKitItems))
        };
        savedKitId = newKit.id;
        appState.kits.unshift(newKit);
        showToast(`Kit "${nome}" cadastrado com sucesso!`);
    }

    if (typeof draftKitPhotoDataUrl !== 'undefined' && draftKitPhotoDataUrl && savedKitId) {
        if (draftKitPhotoDataUrl === '__REMOVE__' && typeof removePhotoFromEntity === 'function') removePhotoFromEntity('kit', savedKitId);
        else if (draftKitPhotoDataUrl !== '__REMOVE__' && typeof attachPhotoToEntity === 'function') attachPhotoToEntity('kit', savedKitId, draftKitPhotoDataUrl);
        draftKitPhotoDataUrl = null;
    }

    saveState(true);
    closeKitBuilderModal();
    renderKitsCards();
}

function duplicateKit(kitId) {
    const orig = appState.kits.find(k => k.id === kitId);
    if (!orig) return;
    const copy = {
        ...JSON.parse(JSON.stringify(orig)),
        id: generateId('kit'),
        nome: `${orig.nome} (Variação)`,
        estoque_pronto: 0,
        foto_id: null
    };
    appState.kits.unshift(copy);
    saveState(true);
    renderKitsCards();
    showToast(`Kit "${orig.nome}" duplicado com sucesso!`, 'success');
}

function addInsumoToCurrentKit() { return addInsumoToDraftKit(); }
function calculateKitBuilderPreview() { return updateKitPreview(); }
function suggestKitPriceForMargin(targetMarginPct) { return suggestPriceForKit(targetMarginPct); }

