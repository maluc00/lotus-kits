/**
 * ============================================================================
 * Sistema Lótus - Canais de Venda Reais (% + R$ fixo) & Taxas de Parcelamento
 * Compartilhado entre Calculadora, Construtor de Kits e Nova Venda
 * ============================================================================
 */

const DEFAULT_SALES_CHANNELS = [
    { id: 'ch_balcao', label: 'Pix / Balcão', tipo: 'percentual', valor: 0, taxa_fixa: 0 },
    { id: 'ch_cartao', label: 'Cartão 4%', tipo: 'percentual', valor: 4, taxa_fixa: 0 },
    { id: 'ch_loja', label: 'Loja 10%', tipo: 'percentual', valor: 10, taxa_fixa: 0 },
    { id: 'ch_mkt', label: 'Marketplace 18%+R$4', tipo: 'percentual', valor: 18, taxa_fixa: 4 }
];

const DEFAULT_INSTALLMENT_RATES = [
    { parcelas: 1, taxa: 3.5 },
    { parcelas: 2, taxa: 4.9 },
    { parcelas: 3, taxa: 5.9 },
    { parcelas: 4, taxa: 6.9 },
    { parcelas: 6, taxa: 8.5 },
    { parcelas: 10, taxa: 11.9 },
    { parcelas: 12, taxa: 13.5 }
];

function normalizeSalesChannel(ch, idx = 0) {
    const raw = ch && typeof ch === 'object' ? ch : {};
    const tipo = (raw.tipo === 'fixo' || raw.tipo === 'fixed') ? 'fixo' : 'percentual';
    const valor = Math.max(0, Number(raw.valor) || 0);
    const taxaFixa = Math.max(0, Number(raw.taxa_fixa) || 0);
    const label = String(raw.label || `Canal ${idx + 1}`).trim() || `Canal ${idx + 1}`;
    return {
        id: String(raw.id || `ch_${idx + 1}`),
        label,
        tipo,
        valor,
        taxa_fixa: taxaFixa
    };
}

function normalizeInstallmentRates(list) {
    const src = Array.isArray(list) && list.length > 0 ? list : DEFAULT_INSTALLMENT_RATES;
    return src
        .map(r => ({
            parcelas: Math.max(1, Math.min(24, Math.floor(Number(r?.parcelas) || 1))),
            taxa: Math.max(0, Math.min(90, Number(r?.taxa) || 0))
        }))
        .sort((a, b) => a.parcelas - b.parcelas);
}

function ensureChannelsInitialized() {
    if (!appState || !appState.config) return;
    const rawCh = appState.config.canais_venda;
    appState.config.canais_venda = (Array.isArray(rawCh) && rawCh.length > 0)
        ? rawCh.map((c, i) => normalizeSalesChannel(c, i))
        : DEFAULT_SALES_CHANNELS.map((c, i) => normalizeSalesChannel(c, i));

    const rawRates = appState.config.parcelamento_taxas;
    appState.config.parcelamento_taxas = (Array.isArray(rawRates) && rawRates.length > 0)
        ? normalizeInstallmentRates(rawRates)
        : normalizeInstallmentRates(DEFAULT_INSTALLMENT_RATES);
}

function getSalesChannels() {
    ensureChannelsInitialized();
    return appState.config.canais_venda;
}

function getInstallmentRates() {
    ensureChannelsInitialized();
    return appState.config.parcelamento_taxas;
}

function formatChannelRateLabel(ch) {
    const c = normalizeSalesChannel(ch);
    const main = c.tipo === 'fixo' ? formatCurrency(c.valor) : `${Number(c.valor).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
    return c.taxa_fixa > 0 ? `${main} + ${formatCurrency(c.taxa_fixa)}` : main;
}

function _syncAfterChannelChange() {
    saveState(true);
    if (typeof renderCommissionPresetsUI === 'function') renderCommissionPresetsUI();
    if (typeof renderChannelsConfigCard === 'function') renderChannelsConfigCard();
    if (typeof refreshCalcChannelsGrid === 'function') refreshCalcChannelsGrid(true);
    if (typeof runQuickCalc === 'function') runQuickCalc();
}

function addSalesChannel({ label, tipo = 'percentual', valor = 0, taxa_fixa = 0 } = {}) {
    const name = String(label || '').trim();
    if (!name) throw new Error('Informe o nome do canal.');
    const list = getSalesChannels();
    const created = normalizeSalesChannel({ id: generateId('ch'), label: name, tipo, valor, taxa_fixa }, list.length);
    list.push(created);
    _syncAfterChannelChange();
    return created;
}

function updateSalesChannel(id, patch = {}) {
    const list = getSalesChannels();
    const idx = list.findIndex(c => c.id === id);
    if (idx < 0) throw new Error('Canal não encontrado.');
    const merged = normalizeSalesChannel({ ...list[idx], ...patch, id }, idx);
    if (!merged.label) throw new Error('Informe o nome do canal.');
    list[idx] = merged;
    _syncAfterChannelChange();
    return merged;
}

function deleteSalesChannel(id) {
    const list = getSalesChannels();
    if (list.length <= 1) throw new Error('Mantenha ao menos 1 canal cadastrado.');
    const next = list.filter(c => c.id !== id);
    if (next.length === list.length) return false;
    appState.config.canais_venda = next;
    _syncAfterChannelChange();
    return true;
}

function resetSalesChannelsToDefault() {
    appState.config.canais_venda = DEFAULT_SALES_CHANNELS.map((c, i) => normalizeSalesChannel(c, i));
    _syncAfterChannelChange();
}

function saveInstallmentRates(rates) {
    appState.config.parcelamento_taxas = normalizeInstallmentRates(rates);
    _syncAfterChannelChange();
}

async function openChannelFormModal(channelId = null) {
    const list = getSalesChannels();
    const existing = channelId ? list.find(c => c.id === channelId) : null;
    const values = await openPromptModal({
        title: existing ? `Editar Canal: ${existing.label}` : 'Novo Canal de Venda',
        subtitle: 'Configure comissão percentual ou fixa e tarifa fixa por pedido (ex: Shopee % + R$ 4,00).',
        icon: 'store',
        confirmText: existing ? 'Salvar Alterações' : 'Criar Canal',
        twoColumns: true,
        fields: [
            { name: 'label', label: 'Nome do Canal *', type: 'text', defaultValue: existing?.label || '', placeholder: 'Ex: Shopee, Cartão 3x, Revendedora', required: true, fullWidth: true },
            { name: 'tipo', label: 'Tipo da Taxa Principal', type: 'select', defaultValue: existing?.tipo || 'percentual', options: [
                { value: 'percentual', label: 'Percentual (%)' },
                { value: 'fixo', label: 'Valor Fixo (R$)' }
            ]},
            { name: 'valor', label: 'Taxa Principal (% ou R$)', type: 'number', defaultValue: existing?.valor ?? 0, min: 0, step: 0.1 },
            { name: 'taxa_fixa', label: 'Tarifa Fixa Adicional (R$)', type: 'number', defaultValue: existing?.taxa_fixa ?? 0, min: 0, step: 0.01, fullWidth: true }
        ]
    });
    if (!values || !values.label) return;
    try {
        if (existing) updateSalesChannel(existing.id, values);
        else addSalesChannel(values);
        if (typeof showToast === 'function') showToast(`Canal "${values.label}" salvo com sucesso!`);
    } catch (err) {
        if (typeof showToast === 'function') showToast(err.message || 'Erro ao salvar canal.', 'error');
    }
}

function openChannelsManagerModal() {
    const backdrop = document.getElementById('prompt-modal-backdrop');
    const container = document.getElementById('prompt-modal-content');
    if (!backdrop || !container) return;

    const list = getSalesChannels();
    const rowsHtml = list.map(ch => `
        <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs">
            <div class="min-w-0">
                <strong class="block truncate text-slate-800 dark:text-slate-100">${escapeHtml(ch.label)}</strong>
                <span class="text-[11px] text-slate-400">Taxa: ${escapeHtml(formatChannelRateLabel(ch))}</span>
            </div>
            <div class="flex items-center gap-1 shrink-0">
                <button type="button" onclick="openChannelFormModal('${escapeHtml(ch.id)}')" class="lotus-btn-ghost px-2 py-1 text-[11px]">Editar</button>
                ${list.length > 1 ? `<button type="button" onclick="handleDeleteSalesChannel('${escapeHtml(ch.id)}')" class="lotus-btn-ghost px-2 py-1 text-[11px] text-rose-500">Excluir</button>` : ''}
            </div>
        </div>`).join('');

    container.classList.remove('max-w-md', 'max-w-xl', 'max-w-2xl');
    container.classList.add('max-w-lg');
    container.innerHTML = `
        <div class="space-y-4">
            <div class="flex items-center justify-between gap-2">
                <div><h4 class="font-bold text-base">Canais de Venda &amp; Taxas</h4><p class="text-xs text-slate-400">Disponíveis na Calculadora, Kits e Nova Venda.</p></div>
                <button type="button" onclick="openChannelFormModal()" class="lotus-btn-primary text-xs"><i data-lucide="plus" class="w-3.5 h-3.5"></i> Novo Canal</button>
            </div>
            <div class="max-h-72 overflow-y-auto space-y-2 pr-1">${rowsHtml}</div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onclick="resetSalesChannelsToDefault(); openChannelsManagerModal(); showToast('Canais restaurados ao padrão.', 'info');" class="lotus-btn-ghost text-xs">Restaurar Padrão</button>
                <button type="button" onclick="closePromptModal(null)" class="lotus-btn-secondary">Fechar</button>
            </div>
        </div>`;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (window.lucide) window.lucide.createIcons();
}

function handleDeleteSalesChannel(id) {
    try {
        deleteSalesChannel(id);
        openChannelsManagerModal();
        if (typeof showToast === 'function') showToast('Canal removido.', 'info');
    } catch (err) {
        if (typeof showToast === 'function') showToast(err.message, 'error');
    }
}

async function openInstallmentRatesModal() {
    const rates = getInstallmentRates();
    const values = await openPromptModal({
        title: 'Taxas de Parcelamento no Cartão',
        subtitle: 'Informe a taxa total (%) cobrada pela maquininha/gateway em cada parcelamento.',
        icon: 'credit-card',
        confirmText: 'Salvar Taxas',
        twoColumns: true,
        fields: rates.map(r => ({
            name: `p_${r.parcelas}`,
            label: `${r.parcelas}x (%)`,
            type: 'number',
            defaultValue: r.taxa,
            min: 0,
            max: 90,
            step: 0.1
        }))
    });
    if (!values) return;
    const updated = rates.map(r => ({ parcelas: r.parcelas, taxa: Math.max(0, Number(values[`p_${r.parcelas}`]) || 0) }));
    saveInstallmentRates(updated);
    if (typeof showToast === 'function') showToast('Taxas de parcelamento atualizadas!');
}

function renderChannelsConfigCard() {
    if (typeof document === 'undefined') return;
    let card = document.getElementById('config-channels-card');
    if (!card) {
        const catEl = document.getElementById('config-categories-card');
        if (!catEl || typeof catEl.insertAdjacentElement !== 'function') return;
        card = document.createElement('div');
        card.id = 'config-channels-card';
        catEl.insertAdjacentElement('afterend', card);
    }
    const list = getSalesChannels();
    card.className = 'bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4';
    card.innerHTML = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
                <h3 class="font-bold text-sm flex items-center gap-2"><i data-lucide="store" class="w-4 h-4 text-lotus-accent"></i> Canais de Venda &amp; Taxas (% + R$)</h3>
                <p class="text-xs text-slate-400">Personalize taxas de Pix, maquininha, marketplaces e parcelamento para todo o sistema.</p>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
                <button type="button" onclick="openInstallmentRatesModal()" class="lotus-btn-secondary"><i data-lucide="credit-card" class="w-3.5 h-3.5 text-lotus-accent"></i> Taxas Parcelamento</button>
                <button type="button" onclick="openChannelsManagerModal()" class="lotus-btn-secondary"><i data-lucide="sliders-horizontal" class="w-3.5 h-3.5"></i> Gerenciar Canais</button>
            </div>
        </div>
        <div class="flex flex-wrap gap-1.5">${list.map(c => `<span class="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 whitespace-nowrap">${escapeHtml(c.label)} <strong class="text-lotus-accent">(${escapeHtml(formatChannelRateLabel(c))})</strong></span>`).join('')}</div>`;
    if (window.lucide) window.lucide.createIcons();
}

if (typeof window !== 'undefined') {
    window.getSalesChannels = getSalesChannels;
    window.getInstallmentRates = getInstallmentRates;
    window.addSalesChannel = addSalesChannel;
    window.updateSalesChannel = updateSalesChannel;
    window.deleteSalesChannel = deleteSalesChannel;
}
