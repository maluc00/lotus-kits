/**
 * ============================================================================
 * Sistema Lótus - Modal de Nova Venda Multi-Item & Simulação de Pedido
 * Arquivo: js/sales-modal.js (< 300 linhas)
 * ============================================================================
 */

var draftVendaItens = []; // [{ tipo: 'kit'|'avulso', ref_id, nome, unidade, quantidade, preco_unitario }]
var draftVendaComissaoType = 'percentual';
var draftVendaDescontoType = 'fixo'; // 'fixo' | 'percentual'
var draftVendaTaxaFixa = 0;

function buildSaleModalShell() {
    const bd = document.getElementById('sale-modal-backdrop');
    if (!bd) return null;
    const nowLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const clientes = Array.isArray(appState.clientes) ? appState.clientes : [];
    const clientOpts = `<option value="">Cliente Balcão / Informar nome</option>` +
        clientes.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.nome)}</option>`).join('');

    bd.innerHTML = `
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl animate-modal-in overflow-hidden">
            <div class="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                <h3 class="font-bold text-base flex items-center gap-2"><i data-lucide="receipt" class="w-5 h-5 text-lotus-accent"></i> Registrar Nova Venda</h3>
                <button type="button" onclick="closeNovaVendaModal()" class="p-1.5 rounded-lg text-slate-400 hover:text-white" aria-label="Fechar janela de venda"><i data-lucide="x" class="w-4 h-4"></i></button>
            </div>
            <div class="p-5 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div class="lg:col-span-7 space-y-4">
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                        <div><div class="flex items-center justify-between mb-1"><label class="font-medium text-slate-400">Cliente Cadastrado</label><button type="button" onclick="quickCreateClientInSale()" class="text-[11px] font-bold text-lotus-accent hover:underline">+ Novo</button></div><select id="venda-cliente-select" onchange="syncVendaClienteNome(this.value)" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-medium focus-lotus">${clientOpts}</select></div>
                        <div><label class="block font-medium text-slate-400 mb-1">Nome na Venda</label><input type="text" id="venda-cliente-nome" value="Cliente Balcão" onfocus="this.select()" class="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-semibold focus-lotus"></div>
                    </div>
                    <div class="space-y-1.5 text-xs">
                        <label class="block font-medium text-slate-400">Adicionar Kit ou Produto Avulso</label>
                        <input type="text" id="venda-search-item" oninput="populateVendaItemsSelect(this.value)" placeholder="Buscar kit ou produto avulso..." class="w-full px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-lotus">
                        <div class="flex gap-2">
                            <select id="venda-select-item" class="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 focus-lotus"></select>
                            <button type="button" onclick="addSelectedItemToDraftVenda()" class="btn-press px-3.5 py-2 rounded-xl bg-lotus-accent text-white font-bold shrink-0">+ Incluir</button>
                        </div>
                    </div>
                    <div>
                        <label class="block text-xs font-medium text-slate-400 mb-1.5">Itens do Pedido</label>
                        <div id="venda-draft-items" class="space-y-2 max-h-56 overflow-y-auto pr-1"></div>
                    </div>
                </div>
                <div class="lg:col-span-5 bg-slate-50 dark:bg-slate-950/60 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4 text-xs">
                    <div class="space-y-3">
                        <div class="flex items-center justify-between"><h4 class="font-bold uppercase tracking-wider text-slate-400">Canal &amp; Pagamento</h4><div id="venda-preview-badge"></div></div>
                        <div class="flex flex-wrap gap-1">${(typeof getSalesChannels === 'function' ? getSalesChannels() : COMMISSION_PRESETS).map(p => `<button type="button" onclick="applyVendaCanalPreset('${escapeHtml(p.label)}', '${p.tipo}', ${Number(p.valor) || 0}, ${Math.max(0, Number(p.taxa_fixa) || 0)})" class="btn-press px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">${escapeHtml(p.label)}</button>`).join('')}</div>
                        <div class="grid grid-cols-2 gap-2">
                            <div><div class="flex justify-between mb-1"><label class="text-slate-400">Comissão (<span id="venda-com-unit">%</span>)</label><button type="button" onclick="toggleVendaComissaoType()" class="text-[10px] font-bold text-lotus-accent">Alternar %/R$</button></div><input type="number" id="venda-comissao-val" value="0" min="0" step="0.1" oninput="updateVendaPreview()" class="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-bold"></div>
                            <div><div class="flex justify-between mb-1"><label class="text-slate-400">Desconto (<span id="venda-desc-unit">R$</span>)</label><button type="button" onclick="toggleVendaDescontoType()" class="text-[10px] font-bold text-lotus-accent">Alternar R$/%</button></div><input type="number" id="venda-desconto" value="0" min="0" step="0.01" oninput="updateVendaPreview()" class="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-bold"></div>
                        </div>
                        <div class="flex flex-wrap items-center justify-between gap-1.5">
                            <span class="text-[10px] text-slate-400">Atalhos desconto:</span>
                            <div class="flex items-center gap-1"><button type="button" onclick="applyVendaDescontoPreset(0)" class="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold">0</button><button type="button" onclick="applyVendaDescontoPreset(5)" class="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold">5%</button><button type="button" onclick="applyVendaDescontoPreset(10)" class="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold">10%</button><button type="button" onclick="applyVendaDescontoPreset(15)" class="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold">15%</button></div>
                        </div>
                        <div id="venda-discount-alert" class="hidden p-2 rounded-xl text-[11px] font-semibold"></div>
                        <div class="grid grid-cols-2 gap-2">
                            <div><label class="block text-slate-400 mb-1">Status Pagamento</label><select id="venda-pag-status" class="lotus-select w-full font-bold"><option value="pago">Pago</option><option value="pendente">Pendente</option></select></div>
                            <div><label class="block text-slate-400 mb-1">Método</label><select id="venda-pag-metodo" class="lotus-select w-full">${PAYMENT_METHODS.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('')}</select></div>
                        </div>
                        <details class="pt-1">
                            <summary class="cursor-pointer text-[11px] font-semibold text-slate-400 hover:text-lotus-accent select-none">Detalhes extras (data, canal, observações)</summary>
                            <div class="space-y-2 mt-2">
                                <div class="grid grid-cols-2 gap-2">
                                    <div><label class="block text-slate-400 mb-1">Data de Criação</label><input type="datetime-local" id="venda-data-criacao" value="${nowLocal}" class="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-medium"></div>
                                    <div><label class="block text-slate-400 mb-1">Canal</label><input type="text" id="venda-canal-nome" value="Balcão 0%" class="w-full px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-medium"></div>
                                </div>
                                <div><label class="block text-slate-400 mb-1">Observações</label><input type="text" id="venda-obs" placeholder="Opcional (ex: embalagem presente)" class="w-full px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"></div>
                            </div>
                        </details>
                        <div class="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                            <div class="flex justify-between text-slate-400"><span>Total Líquido Venda:</span><strong id="venda-prev-total" class="text-slate-900 dark:text-white">R$ 0,00</strong></div>
                            <div class="flex justify-between text-slate-400"><span>CMV Congelado + Taxas:</span><span id="venda-prev-custos" class="font-semibold">R$ 0,00</span></div>
                            <div class="flex justify-between text-sm pt-1"><strong>Lucro Real:</strong><strong id="venda-prev-lucro" class="text-emerald-500">R$ 0,00 (0,0%)</strong></div>
                        </div>
                    </div>
                    <button type="button" onclick="salvarNovaVenda()" class="btn-press w-full py-3 rounded-xl bg-lotus-accent text-white font-bold flex items-center justify-center gap-2 shadow-sm"><i data-lucide="check-circle-2" class="w-4 h-4"></i> Confirmar Venda</button>
                </div>
            </div>
        </div>`;
    return bd;
}

function openNovaVendaModal(prefill = null) {
    draftVendaItens = [];
    draftVendaComissaoType = 'percentual';
    draftVendaDescontoType = 'fixo';
    draftVendaTaxaFixa = 0;
    if (prefill && prefill.ref_id) addRefToDraftVenda(prefill.tipo === 'kit' ? 'kit' : 'avulso', prefill.ref_id);
    const bd = buildSaleModalShell();
    if (!bd) return;
    if (prefill && prefill.cliente_id) {
        const sel = document.getElementById('venda-cliente-select');
        if (sel) sel.value = prefill.cliente_id;
        syncVendaClienteNome(prefill.cliente_id);
    }
    populateVendaItemsSelect('');
    renderDraftVendaItems();
    bd.classList.remove('hidden');
    bd.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}

async function quickCreateClientInSale() {
    if (typeof openClientModal !== 'function') return;
    const savedDraft = [...draftVendaItens];
    const snapForm = {
        comissaoType: draftVendaComissaoType,
        descontoType: draftVendaDescontoType,
        comissaoVal: document.getElementById('venda-comissao-val')?.value ?? '0',
        desconto: document.getElementById('venda-desconto')?.value ?? '0',
        status: document.getElementById('venda-pag-status')?.value ?? 'pago',
        metodo: document.getElementById('venda-pag-metodo')?.value ?? 'Pix',
        dataCriacao: document.getElementById('venda-data-criacao')?.value ?? '',
        canal: document.getElementById('venda-canal-nome')?.value ?? 'Balcão 0%',
        obs: document.getElementById('venda-obs')?.value ?? '',
        clienteId: document.getElementById('venda-cliente-select')?.value ?? '',
        clienteNome: document.getElementById('venda-cliente-nome')?.value ?? 'Cliente Balcão'
    };
    const bd = document.getElementById('sale-modal-backdrop');
    if (bd) { bd.classList.add('hidden'); bd.classList.remove('flex'); }
    const created = await openClientModal();
    draftVendaItens = savedDraft;
    draftVendaComissaoType = snapForm.comissaoType;
    draftVendaDescontoType = snapForm.descontoType || 'fixo';
    const shell = buildSaleModalShell();
    if (!shell) return;
    const setVal = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined && v !== null) el.value = v; };
    setVal('venda-comissao-val', snapForm.comissaoVal);
    setVal('venda-desconto', snapForm.desconto);
    const descUnitEl = document.getElementById('venda-desc-unit');
    if (descUnitEl) descUnitEl.textContent = draftVendaDescontoType === 'percentual' ? '%' : 'R$';
    setVal('venda-pag-status', snapForm.status);
    setVal('venda-pag-metodo', snapForm.metodo);
    if (snapForm.dataCriacao) setVal('venda-data-criacao', snapForm.dataCriacao);
    setVal('venda-canal-nome', snapForm.canal);
    setVal('venda-obs', snapForm.obs);
    const unitEl = document.getElementById('venda-com-unit');
    if (unitEl) unitEl.textContent = draftVendaComissaoType === 'percentual' ? '%' : 'R$';
    if (created && created.id) {
        setVal('venda-cliente-select', created.id);
        syncVendaClienteNome(created.id);
    } else {
        setVal('venda-cliente-select', snapForm.clienteId);
        setVal('venda-cliente-nome', snapForm.clienteNome);
    }
    populateVendaItemsSelect('');
    renderDraftVendaItems();
    shell.classList.remove('hidden');
    shell.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}

function closeNovaVendaModal() {
    const bd = document.getElementById('sale-modal-backdrop');
    if (bd) { bd.classList.add('hidden'); bd.classList.remove('flex'); }
    draftVendaItens = [];
}

function syncVendaClienteNome(clienteId) {
    const inp = document.getElementById('venda-cliente-nome');
    if (!inp) return;
    const cli = (appState.clientes || []).find(c => c.id === clienteId);
    inp.value = cli ? cli.nome : 'Cliente Balcão';
}

function populateVendaItemsSelect(searchTerm = '') {
    const sel = document.getElementById('venda-select-item');
    if (!sel) return;
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
    const q = norm(searchTerm);
    const kits = (appState.kits || []).filter(k => !q || norm(k.nome).includes(q)).map(k => ({
        val: `kit:${k.id}`,
        label: `[Kit] ${k.nome} • ${formatCurrency(k.preco_venda)} (Prontos: ${k.estoque_pronto || 0})`
    }));
    const avulsos = (appState.itens || []).filter(i => i.vendavel_avulso && (!q || norm(i.nome).includes(q))).map(i => ({
        val: `avulso:${i.id}`,
        label: `[Avulso] ${i.nome} • ${formatCurrency(i.preco_venda || 0)} (Est: ${formatQty(i.estoque_atual, i.unidade)})`
    }));
    const all = [...kits, ...avulsos];
    sel.innerHTML = all.length === 0
        ? `<option value="">Nenhum item comercial encontrado...</option>`
        : all.map(o => `<option value="${escapeHtml(o.val)}">${escapeHtml(o.label)}</option>`).join('');
}

function addRefToDraftVenda(tipo, refId) {
    const existing = draftVendaItens.find(d => d.tipo === tipo && d.ref_id === refId);
    if (existing) { existing.quantidade += 1; return; }
    if (tipo === 'kit') {
        const kit = (appState.kits || []).find(k => k.id === refId);
        if (kit) draftVendaItens.push({ tipo: 'kit', ref_id: kit.id, nome: kit.nome, unidade: 'un', quantidade: 1, preco_unitario: Number(kit.preco_venda || 0) });
    } else {
        const item = (appState.itens || []).find(i => i.id === refId);
        if (item) draftVendaItens.push({ tipo: 'avulso', ref_id: item.id, nome: item.nome, unidade: item.unidade || 'un', quantidade: 1, preco_unitario: Number(item.preco_venda || 0) });
    }
}

function addSelectedItemToDraftVenda() {
    const val = document.getElementById('venda-select-item')?.value || '';
    const [tipo, refId] = val.split(':');
    if (!refId) return;
    addRefToDraftVenda(tipo, refId);
    renderDraftVendaItems();
}

function updateDraftVendaItem(idx, field, val) {
    const row = draftVendaItens[idx];
    if (!row) return;
    const num = Number(val);
    if (field === 'qtd') row.quantidade = Number.isFinite(num) ? Math.max(row.tipo === 'kit' ? 1 : 0.01, num) : (row.tipo === 'kit' ? 1 : 0.01);
    else if (field === 'preco') row.preco_unitario = Number.isFinite(num) ? Math.max(0, num) : 0;
    updateVendaPreview();
}

function removeDraftVendaItem(idx) {
    draftVendaItens.splice(idx, 1);
    renderDraftVendaItems();
}

function applyVendaCanalPreset(label, tipo, valor, taxaFixa = 0) {
    const canalEl = document.getElementById('venda-canal-nome');
    const comEl = document.getElementById('venda-comissao-val');
    if (canalEl) canalEl.value = label;
    if (comEl) comEl.value = String(valor);
    draftVendaComissaoType = tipo === 'fixo' ? 'fixo' : 'percentual';
    draftVendaTaxaFixa = Math.max(0, Number(taxaFixa) || 0);
    const unitEl = document.getElementById('venda-com-unit');
    if (unitEl) unitEl.textContent = draftVendaComissaoType === 'percentual' ? '%' : 'R$';
    updateVendaPreview();
}

function toggleVendaComissaoType() {
    draftVendaComissaoType = draftVendaComissaoType === 'percentual' ? 'fixo' : 'percentual';
    draftVendaTaxaFixa = 0;
    const unitEl = document.getElementById('venda-com-unit');
    if (unitEl) unitEl.textContent = draftVendaComissaoType === 'percentual' ? '%' : 'R$';
    updateVendaPreview();
}

function toggleVendaDescontoType() {
    draftVendaDescontoType = draftVendaDescontoType === 'fixo' ? 'percentual' : 'fixo';
    const unitEl = document.getElementById('venda-desc-unit');
    if (unitEl) unitEl.textContent = draftVendaDescontoType === 'percentual' ? '%' : 'R$';
    updateVendaPreview();
}

function applyVendaDescontoPreset(pct) {
    const inp = document.getElementById('venda-desconto');
    const unitEl = document.getElementById('venda-desc-unit');
    if (pct <= 0) {
        draftVendaDescontoType = 'fixo';
        if (unitEl) unitEl.textContent = 'R$';
        if (inp) inp.value = '0';
    } else {
        draftVendaDescontoType = 'percentual';
        if (unitEl) unitEl.textContent = '%';
        if (inp) inp.value = String(pct);
    }
    updateVendaPreview();
}

function _computeDraftVendaDiscount(bruto) {
    const raw = Math.max(0, Number(document.getElementById('venda-desconto')?.value || 0));
    const disc = draftVendaDescontoType === 'percentual' ? (bruto * Math.min(100, raw)) / 100 : raw;
    return Math.min(bruto, Number(disc.toFixed(2)));
}

function updateVendaPreview() {
    let bruto = 0, cmv = 0;
    draftVendaItens.forEach(d => {
        bruto += d.quantidade * d.preco_unitario;
        if (d.tipo === 'kit') {
            const kit = (appState.kits || []).find(k => k.id === d.ref_id);
            const unitCmv = kit ? ((typeof computeKitItemsCMV === 'function' ? computeKitItemsCMV(kit.itens_snapshot) : Number(kit.custo_total_gravado || 0)) + Number(kit.custo_extra || 0)) : 0;
            cmv += d.quantidade * unitCmv;
        } else {
            const item = (appState.itens || []).find(i => i.id === d.ref_id);
            cmv += d.quantidade * Number(item?.custo || 0);
        }
    });
    const desc = _computeDraftVendaDiscount(bruto);
    const total = Math.max(0, bruto - desc);
    const comVal = Math.max(0, Number(document.getElementById('venda-comissao-val')?.value || 0));
    const m = calculateKitMetrics({ precoVenda: total, cmvInsumos: cmv, custoExtra: 0, tipoComissao: draftVendaComissaoType, valorComissao: comVal, taxaFixa: draftVendaTaxaFixa });

    const totEl = document.getElementById('venda-prev-total');
    const custEl = document.getElementById('venda-prev-custos');
    const lucEl = document.getElementById('venda-prev-lucro');
    const badgeEl = document.getElementById('venda-preview-badge');
    const alertEl = document.getElementById('venda-discount-alert');
    if (totEl) totEl.textContent = formatCurrency(total);
    if (custEl) custEl.textContent = formatCurrency(m.cmv + m.impostoReais + m.comissaoReais);
    if (lucEl) {
        lucEl.textContent = `${formatCurrency(m.lucro)} (${formatPercent(m.margem)})`;
        lucEl.className = m.lucro >= 0 ? 'text-emerald-500 font-bold' : 'text-rose-500 font-bold';
    }
    if (badgeEl) badgeEl.innerHTML = getSemaphoreBadgeHTML(m.margem);
    if (alertEl) {
        const f = appState.config?.faixas_margem || { critica: 25, atencao: 40 };
        if (desc > 0 && bruto > 0 && m.margem < f.critica) {
            const sim = typeof computeDiscountSimulation === 'function'
                ? computeDiscountSimulation({ cmv, pv: bruto, impPct: appState.config?.aliquota_imposto || 0, tipoComissao: draftVendaComissaoType, valorComissao: comVal }, 0)
                : { maxSafeDiscountPct: 0 };
            alertEl.className = 'p-2 rounded-xl text-[11px] font-semibold bg-rose-500/15 border border-rose-500/30 text-rose-500';
            alertEl.textContent = `Atenção: desconto de ${formatCurrency(desc)} deixa a margem crítica (${formatPercent(m.margem)}). Seguro até ${formatPercent(sim.maxSafeDiscountPct)}.`;
        } else if (desc > 0 && bruto > 0 && m.margem < f.atencao) {
            alertEl.className = 'p-2 rounded-xl text-[11px] font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-500';
            alertEl.textContent = `Aviso: desconto de ${formatCurrency(desc)} reduziu a margem para zona de atenção (${formatPercent(m.margem)}).`;
        } else {
            alertEl.className = 'hidden p-2 rounded-xl text-[11px] font-semibold';
            alertEl.textContent = '';
        }
    }
}

function renderDraftVendaItems() {
    const box = document.getElementById('venda-draft-items');
    if (box) {
        box.innerHTML = draftVendaItens.length === 0
            ? `<p class="text-xs text-slate-400 py-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">Adicione kits ou produtos avulsos ao pedido.</p>`
            : draftVendaItens.map((d, idx) => `
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs">
                    <span class="font-semibold flex-1 min-w-[120px] truncate">${escapeHtml(d.nome)} <span class="text-[10px] text-slate-400">(${d.tipo === 'kit' ? 'Kit' : 'Avulso'})</span></span>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <input type="number" min="${d.tipo === 'kit' ? '1' : '0.01'}" step="any" value="${d.quantidade}" oninput="updateDraftVendaItem(${idx}, 'qtd', this.value)" class="w-16 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-center font-bold">
                        <input type="number" min="0" step="0.01" value="${d.preco_unitario.toFixed(2)}" oninput="updateDraftVendaItem(${idx}, 'preco', this.value)" class="w-20 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-right font-bold">
                        <button type="button" onclick="removeDraftVendaItem(${idx})" class="p-1 text-rose-500" aria-label="Remover item"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                    </div>
                </div>`).join('');
        if (window.lucide) window.lucide.createIcons();
    }
    updateVendaPreview();
}

function salvarNovaVenda() {
    try {
        registrarVenda({
            cliente_id: document.getElementById('venda-cliente-select')?.value || null,
            cliente_nome: document.getElementById('venda-cliente-nome')?.value || 'Cliente Balcão',
            itens: draftVendaItens,
            canal: document.getElementById('venda-canal-nome')?.value || 'Balcão 0%',
            tipo_comissao: draftVendaComissaoType,
            valor_comissao: Number(document.getElementById('venda-comissao-val')?.value || 0),
            taxa_fixa: draftVendaTaxaFixa,
            tipo_desconto: draftVendaDescontoType,
            desconto_valor: Number(document.getElementById('venda-desconto')?.value || 0),
            desconto: _computeDraftVendaDiscount(draftVendaItens.reduce((acc, d) => acc + (d.quantidade * d.preco_unitario), 0)),
            pagamento: {
                status: document.getElementById('venda-pag-status')?.value || 'pago',
                metodo: document.getElementById('venda-pag-metodo')?.value || 'Pix',
                data_criacao: document.getElementById('venda-data-criacao')?.value || new Date().toISOString()
            },
            observacoes: document.getElementById('venda-obs')?.value || ''
        });
        closeNovaVendaModal();
        showToast('Venda registrada com sucesso!');
        if (typeof switchTab === 'function') switchTab('historico');
        if (typeof setHistoryTab === 'function') setHistoryTab('vendas');
    } catch (err) {
        showToast(err.message, 'error');
    }
}
