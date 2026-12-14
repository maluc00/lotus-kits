/**
 * ============================================================================
 * Sistema Lótus - Interface de Categorias Dinâmicas & Biblioteca Sexshop
 * Arquivo: js/categories-ui.js (< 270 linhas)
 * ============================================================================
 */

var sexshopLibState = { cat: 'Todas', search: '', selected: new Set() };

function renderDynamicCategoryBadge(catName) {
    const meta = typeof getCategoryMeta === 'function'
        ? getCategoryMeta(catName)
        : { nome: catName || 'Outro', cor: '#64748b', operacional: true };
    const cor = meta.cor || '#64748b';
    return `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0" style="background:${cor}18;color:${cor};border-color:${cor}40">${escapeHtml(meta.nome || catName)}</span>`;
}

async function openQuickCreateCategoryModal(defaultOperacional = false) {
    const values = await openPromptModal({
        title: 'Nova Categoria Personalizada',
        subtitle: 'Crie categorias comerciais (entram nos gráficos) ou operacionais (embalagem/apoio).',
        icon: 'folder-plus',
        confirmText: 'Criar Categoria',
        fields: [
            { name: 'nome', label: 'Nome da Categoria *', type: 'text', placeholder: 'Ex: Moda Praia, Moda Íntima, BDSM', required: true },
            {
                name: 'operacional',
                label: 'Tipo no Sistema',
                type: 'select',
                defaultValue: defaultOperacional ? 'sim' : 'nao',
                options: [
                    { value: 'nao', label: 'Comercial (entra nos gráficos de vendas)' },
                    { value: 'sim', label: 'Operacional (embalagem / brinde / apoio)' }
                ]
            },
            { name: 'cor', label: 'Cor de Destaque (Hex)', type: 'color', defaultValue: '#ec4899' }
        ]
    });
    if (!values || !values.nome) return null;
    try {
        const created = addCustomCategory({
            nome: values.nome,
            cor: values.cor || '#ec4899',
            operacional: values.operacional === 'sim'
        });
        showToast(`Categoria "${created.nome}" criada!`);
        if (typeof renderCategoriesConfigCard === 'function') renderCategoriesConfigCard();
        return created;
    } catch (err) {
        showToast(err.message || 'Não foi possível criar categoria.', 'error');
        return null;
    }
}

async function quickAddCategoryForKitBuilder() {
    const created = await openQuickCreateCategoryModal(false);
    if (!created) return;
    if (typeof syncCategoryFilterDropdowns === 'function') syncCategoryFilterDropdowns();
    const sel = document.getElementById('kit-categoria');
    if (sel) sel.value = created.nome;
}

function _countCategoryUsage(catName) {
    const key = typeof _normCatKey === 'function' ? _normCatKey(catName) : String(catName || '').toLowerCase();
    const itensCount = (appState.itens || []).filter(i => (_normCatKey(i?.categoria) === key)).length;
    const kitsCount = (appState.kits || []).filter(k => k?.categoria && (_normCatKey(k.categoria) === key)).length;
    return itensCount + kitsCount;
}

function _buildCategoriesManagerListsHTML() {
    const cats = getAllCategories();
    const comList = cats.filter(c => !c.operacional);
    const opList = cats.filter(c => c.operacional);

    const renderGroup = (title, list) => `
        <div class="space-y-1.5">
            <h5 class="text-[11px] font-bold uppercase tracking-wider text-slate-400">${escapeHtml(title)} (${list.length})</h5>
            <div class="space-y-1.5">
                ${list.length === 0 ? `<p class="text-[11px] text-slate-400 py-2">Nenhuma categoria neste grupo.</p>` : list.map(c => {
                    const usage = _countCategoryUsage(c.nome);
                    const isOutro = _normCatKey(c.nome) === 'outro';
                    return `
                        <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs">
                            <div class="flex items-center gap-2 min-w-0">
                                <span class="w-3 h-3 rounded-full shrink-0" style="background:${escapeHtml(c.cor || '#64748b')}"></span>
                                <span class="font-semibold truncate">${escapeHtml(c.nome)}</span>
                                <span class="text-[11px] text-slate-400 shrink-0">${usage} item(ns)</span>
                            </div>
                            <div class="flex items-center gap-1 shrink-0">
                                <button type="button" onclick="editCategoryFromManager('${c.id}')" class="lotus-btn-ghost px-2 py-1 text-[11px]">Editar</button>
                                ${isOutro ? '' : `<button type="button" onclick="deleteCategoryFromManager('${c.id}')" class="lotus-btn-ghost px-2 py-1 text-[11px] text-rose-500">Excluir</button>`}
                            </div>
                        </div>`;
                }).join('')}
            </div>
        </div>`;

    return `${renderGroup('Categorias Comerciais (Gráficos de Vendas)', comList)}${renderGroup('Categorias Operacionais (Embalagens, Brindes & Apoio)', opList)}`;
}

function refreshCategoriesManagerLists() {
    const listsEl = document.getElementById('cat-mgr-lists');
    if (listsEl) listsEl.innerHTML = _buildCategoriesManagerListsHTML();
    if (typeof renderCategoriesConfigCard === 'function') renderCategoriesConfigCard();
    if (window.lucide) window.lucide.createIcons();
}

function openCategoriesManagerModal() {
    const backdrop = document.getElementById('prompt-modal-backdrop');
    const container = document.getElementById('prompt-modal-content');
    if (!backdrop || !container) return;

    container.classList.remove('max-w-md', 'max-w-lg', 'max-w-xl');
    container.classList.add('max-w-2xl');
    container.innerHTML = `
        <div class="space-y-4">
            <div class="flex items-center justify-between gap-2">
                <div>
                    <h4 class="font-bold text-base">Gerenciar Categorias</h4>
                    <p class="text-xs text-slate-400">Adicione, renomeie ou exclua categorias sem empilhar janelas.</p>
                </div>
                <button type="button" onclick="closePromptModal(null)" class="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white" aria-label="Fechar"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <form id="cat-mgr-inline-form" onsubmit="addCategoryInlineFromManager(event)" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input type="text" id="cat-mgr-new-name" placeholder="Nova categoria (ex: Moda Íntima)..." required class="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-semibold outline-none focus-lotus">
                <select id="cat-mgr-new-type" class="px-2.5 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-medium outline-none focus-lotus" aria-label="Tipo da categoria">
                    <option value="nao">Comercial</option>
                    <option value="sim">Operacional</option>
                </select>
                <input type="color" id="cat-mgr-new-color" value="#ec4899" title="Cor da categoria" class="w-9 h-9 p-0.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0">
                <button type="submit" class="lotus-btn-primary text-xs shrink-0"><i data-lucide="plus" class="w-3.5 h-3.5"></i> Adicionar</button>
            </form>
            <div id="cat-mgr-lists" class="max-h-80 overflow-y-auto space-y-4 pr-1">
                ${_buildCategoriesManagerListsHTML()}
            </div>
            <div class="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onclick="closePromptModal(null)" class="lotus-btn-secondary">Fechar</button>
            </div>
        </div>`;

    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}

function addCategoryInlineFromManager(event) {
    if (event && event.preventDefault) event.preventDefault();
    const nameEl = document.getElementById('cat-mgr-new-name');
    const typeEl = document.getElementById('cat-mgr-new-type');
    const colorEl = document.getElementById('cat-mgr-new-color');
    const nome = (nameEl?.value || '').trim();
    if (!nome) {
        showToast('Informe o nome da categoria.', 'error');
        if (nameEl) nameEl.focus();
        return;
    }
    try {
        const created = addCustomCategory({
            nome,
            cor: colorEl?.value || '#ec4899',
            operacional: typeEl?.value === 'sim'
        });
        if (nameEl) nameEl.value = '';
        showToast(`Categoria "${created.nome}" criada!`);
        refreshCategoriesManagerLists();
        if (nameEl) nameEl.focus();
    } catch (err) {
        showToast(err.message || 'Não foi possível criar categoria.', 'error');
        if (nameEl) nameEl.focus();
    }
}

async function addCategoryFromManager() {
    const inlineInput = document.getElementById('cat-mgr-new-name');
    if (inlineInput) { inlineInput.focus(); return; }
    await openQuickCreateCategoryModal(false);
    openCategoriesManagerModal();
}

async function editCategoryFromManager(catId) {
    const cat = getAllCategories().find(c => c.id === catId);
    if (!cat) return;
    const isOutro = _normCatKey(cat.nome) === 'outro';
    const fields = [
        { name: 'nome', label: 'Nome da Categoria *', type: 'text', defaultValue: cat.nome, required: true },
        { name: 'cor', label: 'Cor de Destaque', type: 'color', defaultValue: cat.cor || '#ec4899' }
    ];
    if (!isOutro) {
        fields.push({
            name: 'operacional',
            label: 'Tipo no Sistema',
            type: 'select',
            defaultValue: cat.operacional ? 'sim' : 'nao',
            options: [
                { value: 'nao', label: 'Comercial (entra nos gráficos)' },
                { value: 'sim', label: 'Operacional (embalagem / apoio)' }
            ]
        });
    }
    const vals = await openPromptModal({ title: `Editar Categoria: ${cat.nome}`, icon: 'pencil', confirmText: 'Salvar', fields });
    if (vals && vals.nome) {
        try {
            renameCategory(catId, {
                nome: vals.nome,
                cor: vals.cor,
                operacional: isOutro ? cat.operacional : (vals.operacional === 'sim')
            });
            showToast('Categoria atualizada!');
            if (typeof renderCategoriesConfigCard === 'function') renderCategoriesConfigCard();
            if (typeof refreshAllViews === 'function') refreshAllViews();
        } catch (err) {
            showToast(err.message, 'error');
        }
    }
    openCategoriesManagerModal();
}

async function deleteCategoryFromManager(catId) {
    const cat = getAllCategories().find(c => c.id === catId);
    if (!cat) return;
    const ok = await openCustomModal(
        `Excluir Categoria "${cat.nome}"?`,
        'Os produtos ou kits desta categoria serão movidos automaticamente para "Outro".',
        () => true
    );
    if (ok) {
        try {
            deleteCategory(catId, 'Outro');
            showToast(`Categoria "${cat.nome}" removida.`, 'info');
            if (typeof refreshAllViews === 'function') refreshAllViews();
            refreshCategoriesManagerLists();
        } catch (err) {
            showToast(err.message, 'error');
        }
    }
}

function _getFilteredSexshopTemplates() {
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase());
    const q = norm(sexshopLibState.search);
    return SEXSHOP_CATALOG_TEMPLATES.filter(tpl => {
        if (sexshopLibState.cat !== 'Todas' && tpl.categoria !== sexshopLibState.cat) return false;
        if (q && !norm(tpl.nome).includes(q) && !norm(tpl.marca).includes(q) && !norm(tpl.categoria).includes(q)) return false;
        return true;
    });
}

function openSexshopLibraryModal(reset = true) {
    if (reset) sexshopLibState = { cat: 'Todas', search: '', selected: new Set() };
    const backdrop = document.getElementById('prompt-modal-backdrop');
    const container = document.getElementById('prompt-modal-content');
    if (!backdrop || !container) return;

    const cats = ['Todas', ...new Set(SEXSHOP_CATALOG_TEMPLATES.map(t => t.categoria))];
    container.classList.remove('max-w-md', 'max-w-lg', 'max-w-xl');
    container.classList.add('max-w-2xl');
    container.innerHTML = `
        <div class="space-y-4">
            <div class="flex items-start justify-between gap-2">
                <div>
                    <h4 class="font-bold text-base">Biblioteca Base — Produtos Populares Sexshop</h4>
                    <p class="text-xs text-slate-400">Escolha itens clássicos do nicho para importar ao seu estoque já categorizados e com fornecedor sugerido.</p>
                </div>
                <button type="button" onclick="closePromptModal(null)" class="p-1 rounded-lg text-slate-400 hover:text-white"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="flex flex-col sm:flex-row gap-2">
                <input type="text" id="sexshop-lib-search" value="${escapeHtml(sexshopLibState.search)}" oninput="sexshopLibState.search=this.value;renderSexshopLibraryRows()" placeholder="Buscar gel, vibrador, prótese, marca..." class="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs focus-lotus">
                <select id="sexshop-lib-cat" onchange="sexshopLibState.cat=this.value;renderSexshopLibraryRows()" class="lotus-select">
                    ${cats.map(c => `<option value="${escapeHtml(c)}" ${c === sexshopLibState.cat ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
                </select>
            </div>
            <div id="sexshop-lib-rows" class="max-h-72 overflow-y-auto space-y-2 pr-1"></div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onclick="toggleVisibleSexshopTemplates()" class="lotus-btn-ghost text-xs">Selecionar visíveis</button>
                <div class="flex items-center gap-2">
                    <button type="button" onclick="closePromptModal(null)" class="lotus-btn-secondary">Cancelar</button>
                    <button type="button" id="btn-import-sexshop-lib" onclick="confirmImportSexshopLibrary()" class="lotus-btn-primary">Importar Selecionados</button>
                </div>
            </div>
        </div>`;

    renderSexshopLibraryRows();
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}

function renderSexshopLibraryRows() {
    const listEl = document.getElementById('sexshop-lib-rows');
    const btnEl = document.getElementById('btn-import-sexshop-lib');
    if (!listEl) return;

    const existingNames = new Set((appState.itens || []).map(i => _normCatKey(i?.nome)));
    const visible = _getFilteredSexshopTemplates();

    listEl.innerHTML = visible.length === 0
        ? `<div class="py-8 text-center text-xs text-slate-400">Nenhum modelo encontrado nesta busca.</div>`
        : visible.map(tpl => {
            const exists = existingNames.has(_normCatKey(tpl.nome));
            const checked = !exists && sexshopLibState.selected.has(tpl.id);
            return `
                <label class="flex items-center justify-between gap-3 p-2.5 rounded-xl border ${exists ? 'opacity-60 border-slate-200 dark:border-slate-800' : 'border-slate-200/80 dark:border-slate-800 hover:border-pink-500/40 cursor-pointer'} bg-slate-50/70 dark:bg-slate-800/40 text-xs">
                    <div class="flex items-center gap-2.5 min-w-0 flex-1">
                        <input type="checkbox" ${exists ? 'disabled' : ''} ${checked ? 'checked' : ''} onchange="toggleSexshopTemplateCheck('${tpl.id}', this.checked)" class="rounded border-slate-300 text-pink-600 focus:ring-pink-500 w-4 h-4 shrink-0">
                        <div class="min-w-0">
                            <span class="font-bold block truncate">${escapeHtml(tpl.nome)}</span>
                            <div class="flex flex-wrap items-center gap-1.5 mt-0.5">${renderDynamicCategoryBadge(tpl.categoria)}<span class="text-[11px] text-slate-400">${escapeHtml(tpl.marca)}</span></div>
                        </div>
                    </div>
                    <div class="text-right shrink-0">
                        ${exists ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-500 whitespace-nowrap">No estoque</span>`
                        : `<span class="text-[11px] text-slate-400 block">Ref: ${formatCurrency(tpl.custo_ref)}</span>${tpl.vendavel_avulso ? `<strong class="text-lotus-accent">PV ${formatCurrency(tpl.preco_ref)}</strong>` : '<span class="text-[10px] text-slate-400">Apoio</span>'}`}
                    </div>
                </label>`;
        }).join('');

    if (btnEl) btnEl.textContent = `Importar Selecionados (${sexshopLibState.selected.size})`;
}

function toggleSexshopTemplateCheck(id, checked) {
    if (checked) sexshopLibState.selected.add(id);
    else sexshopLibState.selected.delete(id);
    const btnEl = document.getElementById('btn-import-sexshop-lib');
    if (btnEl) btnEl.textContent = `Importar Selecionados (${sexshopLibState.selected.size})`;
}

function toggleVisibleSexshopTemplates() {
    const existingNames = new Set((appState.itens || []).map(i => _normCatKey(i?.nome)));
    const addable = _getFilteredSexshopTemplates().filter(t => !existingNames.has(_normCatKey(t.nome)));
    const allSelected = addable.length > 0 && addable.every(t => sexshopLibState.selected.has(t.id));
    addable.forEach(t => allSelected ? sexshopLibState.selected.delete(t.id) : sexshopLibState.selected.add(t.id));
    renderSexshopLibraryRows();
}

function confirmImportSexshopLibrary() {
    if (sexshopLibState.selected.size === 0) {
        showToast('Selecione ao menos um produto da biblioteca para importar.', 'info');
        return;
    }
    const res = importSexshopTemplates(Array.from(sexshopLibState.selected));
    closePromptModal(null);
    if (res.added > 0) showToast(`${res.added} produto(s) adicionados ao estoque com saldo 0 para precificação!`);
    else showToast('Todos os itens selecionados já existiam no seu estoque.', 'info');
}

function renderCategoriesConfigCard() {
    const el = document.getElementById('config-categories-card');
    if (!el) return;
    const cats = getAllCategories();
    el.className = 'bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4';
    el.innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
                <h3 class="font-bold text-sm flex items-center gap-2"><i data-lucide="tags" class="w-4 h-4 text-lotus-accent"></i> Categorias de Produtos &amp; Base Sexshop</h3>
                <p class="text-xs text-slate-400">Personalize categorias para análise no Dashboard ou importe itens populares do nicho.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
                <button type="button" onclick="openSexshopLibraryModal()" class="lotus-btn-secondary"><i data-lucide="sparkles" class="w-3.5 h-3.5 text-lotus-accent"></i> Biblioteca Sexshop</button>
                <button type="button" onclick="openCategoriesManagerModal()" class="lotus-btn-secondary"><i data-lucide="sliders-horizontal" class="w-3.5 h-3.5"></i> Gerenciar Categorias</button>
            </div>
        </div>
        <div class="flex flex-wrap gap-1.5">${cats.map(c => renderDynamicCategoryBadge(c.nome)).join('')}</div>`;
    if (window.lucide) window.lucide.createIcons();
}
