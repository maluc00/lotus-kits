/**
 * ============================================================================
 * Sistema Lótus - Central Flutuante Unificada (Ctrl+K & FAB Mobile)
 * Aba 1: Calculadora Flutuante de Margem (sem sair da tela atual)
 * Aba 2: Ações Rápidas & Busca NFD (Kits, Insumos & Atalhos)
 * Arquivo: js/quick-menu.js (< 330 linhas)
 * ============================================================================
 */

var quickMenuActiveTab = 'calc'; // 'calc' | 'actions'
var popupCalcMode = 'A';
var popupComissaoType = 'percentual';
var lastPopupSuggestedPrice = 45.00;
var quickMenuRenderedItems = [];
var quickMenuSelectedIndex = 0;

function switchQuickMenuTab(tab) {
    quickMenuActiveTab = tab === 'actions' ? 'actions' : 'calc';
    const isCalc = quickMenuActiveTab === 'calc';
    const btnCalc = document.getElementById('btn-quick-tab-calc');
    const btnAct = document.getElementById('btn-quick-tab-actions');
    const panelCalc = document.getElementById('quick-panel-calc');
    const panelAct = document.getElementById('quick-panel-actions');

    if (btnCalc) {
        btnCalc.className = `lotus-tab-underline${isCalc ? ' is-active' : ''}`;
        if (typeof btnCalc.setAttribute === 'function') btnCalc.setAttribute('aria-selected', isCalc ? 'true' : 'false');
    }
    if (btnAct) {
        btnAct.className = `lotus-tab-underline${!isCalc ? ' is-active' : ''}`;
        if (typeof btnAct.setAttribute === 'function') btnAct.setAttribute('aria-selected', !isCalc ? 'true' : 'false');
    }
    if (panelCalc) panelCalc.classList.toggle('hidden', !isCalc);
    if (panelAct) panelAct.classList.toggle('hidden', isCalc);

    if (isCalc) {
        if (typeof renderCommissionPresetsUI === 'function') renderCommissionPresetsUI();
        runPopupCalc();
        const custoEl = document.getElementById('pop-calc-custo');
        if (custoEl && typeof window !== 'undefined' && window.innerWidth >= 768) {
            setTimeout(() => { custoEl.focus(); custoEl.select(); }, 35);
        }
    } else {
        const searchEl = document.getElementById('quick-menu-search');
        if (searchEl) searchEl.value = '';
        quickMenuSelectedIndex = 0;
        renderQuickMenuResults('');
        if (searchEl && typeof window !== 'undefined' && window.innerWidth >= 768) {
            setTimeout(() => searchEl.focus(), 35);
        }
    }
}

function setPopupCalcMode(mode) {
    const prev = popupCalcMode;
    popupCalcMode = mode === 'B' ? 'B' : 'A';
    const btnA = document.getElementById('btn-pop-mode-a');
    const btnB = document.getElementById('btn-pop-mode-b');
    const wrapPreco = document.getElementById('pop-field-preco-wrap');
    const wrapAlvo = document.getElementById('pop-field-alvo-wrap');

    if (prev === 'B' && popupCalcMode === 'A' && lastPopupSuggestedPrice > 0) {
        const elPreco = document.getElementById('pop-calc-preco');
        if (elPreco) elPreco.value = lastPopupSuggestedPrice.toFixed(2);
    }

    const activeCls = 'px-3 py-1 rounded-lg text-xs font-semibold transition bg-lotus-accent text-white shadow-sm';
    const idleCls = 'px-3 py-1 rounded-lg text-xs font-semibold transition text-slate-500 dark:text-slate-400';

    if (btnA) btnA.className = popupCalcMode === 'A' ? activeCls : idleCls;
    if (btnB) btnB.className = popupCalcMode === 'B' ? activeCls : idleCls;
    if (wrapPreco) wrapPreco.classList.toggle('hidden', popupCalcMode !== 'A');
    if (wrapAlvo) wrapAlvo.classList.toggle('hidden', popupCalcMode !== 'B');
    runPopupCalc();
}

function setPopupComissaoType(type) {
    const isPct = type === 'percent' || type === 'percentual';
    popupComissaoType = isPct ? 'percentual' : 'fixo';
    const pctBtn = document.getElementById('btn-pop-com-pct');
    const fixBtn = document.getElementById('btn-pop-com-fix');
    const unitEl = document.getElementById('pop-calc-com-unit');

    if (pctBtn) pctBtn.className = isPct ? 'px-2 py-0.5 text-[11px] font-bold rounded bg-lotus-accent text-white' : 'px-2 py-0.5 text-[11px] font-medium text-slate-400 rounded';
    if (fixBtn) fixBtn.className = !isPct ? 'px-2 py-0.5 text-[11px] font-bold rounded bg-lotus-accent text-white' : 'px-2 py-0.5 text-[11px] font-medium text-slate-400 rounded';
    if (unitEl) unitEl.textContent = isPct ? '%' : 'R$';
    runPopupCalc();
}

function setPopupMargemPreset(pct) {
    const inp = document.getElementById('pop-calc-alvo');
    if (inp) {
        inp.value = String(pct);
        runPopupCalc();
    }
}

function runPopupCalc() {
    const custoEl = document.getElementById('pop-calc-custo');
    const impEl = document.getElementById('pop-calc-imposto');
    const comEl = document.getElementById('pop-calc-comissao');
    if (!custoEl || !impEl || !comEl) return;

    const custo = Math.max(0, Number(custoEl.value) || 0);
    const impPct = Math.max(0, Number(impEl.value) || 0);
    const comVal = Math.max(0, Number(comEl.value) || 0);
    const errEl = document.getElementById('pop-calc-error');
    if (errEl) errEl.classList.add('hidden');

    let precoVenda = 0;
    if (popupCalcMode === 'A') {
        const elPreco = document.getElementById('pop-calc-preco');
        precoVenda = Math.max(0, Number(elPreco ? elPreco.value : 0) || 0);
    } else {
        const elAlvo = document.getElementById('pop-calc-alvo');
        const alvo = Math.max(0, Number(elAlvo ? elAlvo.value : 0) || 0);
        const sug = suggestPriceByTargetMargin({
            cmvTotal: custo,
            targetMarginPct: alvo,
            tipoComissao: popupComissaoType,
            valorComissao: comVal,
            aliquotaImposto: impPct
        });
        if (!sug.feasible) {
            if (errEl) errEl.classList.remove('hidden');
            precoVenda = 0;
        } else {
            precoVenda = sug.precoSugerido;
            lastPopupSuggestedPrice = precoVenda;
        }
    }

    const m = calculateKitMetrics({
        precoVenda,
        cmvInsumos: custo,
        custoExtra: 0,
        tipoComissao: popupComissaoType,
        valorComissao: comVal,
        aliquotaImposto: impPct
    });

    const elMainTitle = document.getElementById('pop-kpi-main-title');
    const elMainVal = document.getElementById('pop-kpi-main-val');
    const elBadge = document.getElementById('pop-kpi-badge');
    const elLucro = document.getElementById('pop-kpi-lucro');
    const elMarkup = document.getElementById('pop-kpi-markup');
    const elDed = document.getElementById('pop-kpi-deducoes');

    if (elMainTitle) elMainTitle.textContent = popupCalcMode === 'A' ? 'Margem Líquida' : 'Preço Sugerido';
    if (elMainVal) elMainVal.textContent = popupCalcMode === 'A' ? formatPercent(m.margem) : formatCurrency(m.pv);
    if (elBadge) elBadge.innerHTML = getSemaphoreBadgeHTML(m.margem);
    if (elLucro) {
        elLucro.textContent = formatCurrency(m.lucro);
        elLucro.className = `text-lg font-bold ${m.lucro >= 0 ? 'text-emerald-500' : 'text-rose-500'}`;
    }
    if (elMarkup) elMarkup.textContent = `${m.markupMult.toFixed(2)}x (${formatPercent(m.markupPct)})`;
    if (elDed) elDed.textContent = `Imp: ${formatCurrency(m.impostoReais)} • Com: ${formatCurrency(m.comissaoReais)}`;
}

function populatePopupItemSelector() {
    const sel = document.getElementById('pop-calc-load-item');
    if (!sel) return;
    const kits = (appState.kits || []).map(k => `<option value="kit:${escapeHtml(k.id)}">[Kit] ${escapeHtml(k.nome)} (${formatCurrency(k.preco_venda)})</option>`).join('');
    const avulsos = (appState.itens || []).filter(i => i.vendavel_avulso).map(i => `<option value="avulso:${escapeHtml(i.id)}">[Avulso] ${escapeHtml(i.nome)} (${formatCurrency(i.preco_venda || 0)})</option>`).join('');
    sel.innerHTML = `<option value="">Carregar Kit ou Produto Avulso na calculadora...</option>${kits}${avulsos}`;
}

function loadItemIntoPopupCalc(encodedRef) {
    if (!encodedRef || !encodedRef.includes(':')) return;
    const [tipo, id] = encodedRef.split(':');
    let cmv = 0, pv = 0, tipoCom = 'percentual', valCom = 0;

    if (tipo === 'kit') {
        const kit = (appState.kits || []).find(k => k.id === id);
        if (!kit) return;
        cmv = (typeof computeKitItemsCMV === 'function' ? computeKitItemsCMV(kit.itens_snapshot) : Number(kit.custo_total_gravado || 0)) + Number(kit.custo_extra || 0);
        pv = Number(kit.preco_venda || 0);
        tipoCom = kit.tipo_comissao || 'percentual';
        valCom = Number(kit.valor_comissao || 0);
    } else {
        const item = (appState.itens || []).find(i => i.id === id);
        if (!item) return;
        cmv = Number(item.custo || 0);
        pv = Number(item.preco_venda || 0);
        tipoCom = item.tipo_comissao || 'percentual';
        valCom = Number(item.valor_comissao || 0);
    }

    const sel = document.getElementById('pop-calc-load-item');
    if (sel) sel.value = encodedRef;
    const custoEl = document.getElementById('pop-calc-custo');
    const precoEl = document.getElementById('pop-calc-preco');
    const comEl = document.getElementById('pop-calc-comissao');
    if (custoEl) custoEl.value = cmv.toFixed(2);
    if (precoEl) precoEl.value = pv > 0 ? pv.toFixed(2) : '0.00';
    if (comEl) comEl.value = String(valCom);
    setPopupComissaoType(tipoCom);
    setPopupCalcMode(pv > 0 ? 'A' : 'B');
}

function resetPopupCalc() {
    const custoEl = document.getElementById('pop-calc-custo');
    const precoEl = document.getElementById('pop-calc-preco');
    const impEl = document.getElementById('pop-calc-imposto');
    const comEl = document.getElementById('pop-calc-comissao');
    const sel = document.getElementById('pop-calc-load-item');
    if (custoEl) custoEl.value = '15.00';
    if (precoEl) precoEl.value = '45.00';
    if (impEl) impEl.value = String(appState.config.aliquota_imposto);
    if (comEl) comEl.value = '5.0';
    if (sel) sel.value = '';
    setPopupComissaoType('percentual');
    setPopupCalcMode('A');
}

function transferPopupCalcToCockpit() {
    const loadedRef = document.getElementById('pop-calc-load-item')?.value || '';
    const custo = Number(document.getElementById('pop-calc-custo')?.value || 0);
    const imp = Number(document.getElementById('pop-calc-imposto')?.value || appState.config.aliquota_imposto);
    const com = Number(document.getElementById('pop-calc-comissao')?.value || 0);
    const preco = popupCalcMode === 'B' ? lastPopupSuggestedPrice : Number(document.getElementById('pop-calc-preco')?.value || 0);

    closeQuickMenu();
    if (typeof switchTab === 'function') switchTab('calc');
    if (loadedRef.includes(':') && typeof loadEntityIntoQuickCalc === 'function') loadEntityIntoQuickCalc(loadedRef);
    else if (typeof clearCalcLoadedContext === 'function') clearCalcLoadedContext(false);

    const extraNow = typeof getCalcExtraCostValue === 'function' ? getCalcExtraCostValue() : 0;
    const elCusto = document.getElementById('calc-custo');
    const elPreco = document.getElementById('calc-preco');
    const elImp = document.getElementById('calc-imposto');
    const elCom = document.getElementById('calc-comissao');
    if (elCusto) elCusto.value = Math.max(0, custo - extraNow).toFixed(2);
    if (elPreco && preco > 0) elPreco.value = Number(preco).toFixed(2);
    if (elImp) elImp.value = String(imp);
    if (elCom) elCom.value = String(com);
    if (typeof setCalcComissaoType === 'function') setCalcComissaoType(popupComissaoType);
    if (typeof setCalcMode === 'function') setCalcMode('A', { skipTransfer: true });
}

function applyPopupPsychPrice(ending) {
    const elPreco = document.getElementById('pop-calc-preco');
    const base = popupCalcMode === 'B' ? lastPopupSuggestedPrice : (Number(elPreco ? elPreco.value : 0) || 0);
    if (base <= 0) return;
    let rounded = Math.floor(base) + ending;
    if (rounded < base) rounded += 1;
    if (elPreco) elPreco.value = rounded.toFixed(2);
    lastPopupSuggestedPrice = rounded;
    if (popupCalcMode === 'B') setPopupCalcMode('A');
    else runPopupCalc();
    showToast(`Preço simulado ajustado para ${formatCurrency(rounded)}!`, 'info');
}

function copyPopupCalcPrice() {
    const elPreco = document.getElementById('pop-calc-preco');
    const val = popupCalcMode === 'B' ? lastPopupSuggestedPrice : (Number(elPreco ? elPreco.value : 0) || 0);
    if (val <= 0) return;
    const txt = formatCurrency(val);
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(() => showToast(`Preço ${txt} copiado!`, 'info')).catch(() => showToast(`Preço: ${txt}`, 'info'));
    } else {
        showToast(`Preço: ${txt}`, 'info');
    }
}

function getQuickMenuItems(query = '') {
    const norm = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
    const q = norm(query);

    const quickActions = [
        { id: 'act_venda', group: 'Ações Rápidas', title: 'Nova Venda (Pedido)', subtitle: 'Vender kits e avulsos com pagamento simples', icon: 'receipt', keywords: 'venda pedido faturar cliente pix cartao', action: () => { if (typeof openNovaVendaModal === 'function') openNovaVendaModal(); } },
        { id: 'act_cliente', group: 'Ações Rápidas', title: 'Novo Cliente', subtitle: 'Cadastrar cliente no CRM com WhatsApp e tags', icon: 'user-plus', keywords: 'cliente crm cadastrar contato vip whatsapp', action: () => { if (typeof openClientModal === 'function') openClientModal(); } },
        { id: 'act_compra', group: 'Ações Rápidas', title: 'Nova Compra / Entrada', subtitle: 'Lançar reposição de insumos no estoque', icon: 'shopping-bag', keywords: 'compra entrada fornecedor repor estoque', action: () => { if (typeof openNovaCompraModal === 'function') openNovaCompraModal(); } },
        { id: 'act_shopping', group: 'Ações Rápidas', title: 'Lista de Compras (Faltantes)', subtitle: 'Ver itens críticos e enviar pelo WhatsApp', icon: 'shopping-cart', keywords: 'lista compras faltantes critico whatsapp', action: () => { if (typeof openShoppingListModal === 'function') openShoppingListModal(); } },
        { id: 'act_avulso', group: 'Ações Rápidas', title: 'Novo Produto Avulso', subtitle: 'Cadastrar item vendável avulso no estoque', icon: 'tag', keywords: 'produto avulso venda preco cadastrar', action: () => { if (typeof openNewProdutoAvulsoModal === 'function') openNewProdutoAvulsoModal(); } },
        { id: 'act_insumo', group: 'Ações Rápidas', title: 'Novo Insumo', subtitle: 'Cadastrar matéria-prima, embalagem ou brinde', icon: 'package-plus', keywords: 'insumo embalagem novo cadastrar', action: () => { if (typeof openNewInsumoModal === 'function') openNewInsumoModal(); } },
        { id: 'act_kit', group: 'Ações Rápidas', title: 'Criar Novo Kit', subtitle: 'Montar ficha técnica congelada (BOM) e preço', icon: 'boxes', keywords: 'kit ficha tecnica bom criar novo', action: () => { if (typeof openKitBuilderModal === 'function') openKitBuilderModal(); } },
        { id: 'act_dash', group: 'Navegação', title: 'Ir para Dashboard', subtitle: 'Resumo operacional e ações rápidas', icon: 'layout-dashboard', keywords: 'dashboard inicio painel home', action: () => { if (typeof switchTab === 'function') switchTab('dashboard'); } },
        { id: 'act_calc', group: 'Navegação', title: 'Ir para Calculadora de Bancada', subtitle: 'Simulador completo, comparador de canais e metas', icon: 'calculator', keywords: 'calculadora margem markup desconto meta', action: () => { if (typeof switchTab === 'function') switchTab('calc'); } },
        { id: 'act_vendas', group: 'Navegação', title: 'Ir para Vendas & Fluxo', subtitle: 'Pedidos multi-item, pagamentos, compras e saídas', icon: 'receipt', keywords: 'vendas fluxo historico entradas saidas', action: () => { if (typeof switchTab === 'function') switchTab('historico'); } },
        { id: 'act_produtos', group: 'Navegação', title: 'Ir para Produtos & Kits', subtitle: 'Portfólio comercial completo', icon: 'boxes', keywords: 'produtos kits avulsos portfolio', action: () => { if (typeof switchTab === 'function') switchTab('kits'); } },
        { id: 'act_estoque', group: 'Navegação', title: 'Ir para Estoque & Insumos', subtitle: 'Saldo físico, custos e lista de compras', icon: 'package', keywords: 'estoque insumos catalogo', action: () => { if (typeof switchTab === 'function') switchTab('itens'); } },
        { id: 'act_clientes', group: 'Navegação', title: 'Ir para Clientes (CRM)', subtitle: 'Cadastro de clientes, LTV e Curva ABC', icon: 'users', keywords: 'clientes crm ltv abc', action: () => { if (typeof switchTab === 'function') switchTab('clientes'); } },
        { id: 'act_config', group: 'Navegação', title: 'Abrir Configurações & Backup', subtitle: 'Aparência, imposto, backup JSON e atualizações', icon: 'settings', keywords: 'configuracoes backup tema imposto atualizar', action: () => { if (typeof switchTab === 'function') switchTab('config'); } },
        { id: 'act_tema', group: 'Preferências', title: 'Alternar Tema Claro / Escuro', subtitle: 'Trocar aparência visual do Lótus', icon: 'sun-moon', keywords: 'tema claro escuro dark light', action: () => { if (typeof toggleTheme === 'function') toggleTheme(); } }
    ];

    const matchedActions = q
        ? quickActions.filter(a => norm(a.title).includes(q) || norm(a.subtitle).includes(q) || norm(a.keywords).includes(q))
        : quickActions;

    if (!q) return matchedActions;

    const matchedKits = (appState.kits || [])
        .filter(k => norm(k.nome).includes(q))
        .slice(0, 5)
        .map(k => ({
            id: `kit_${k.id}`,
            group: 'Kits Salvos',
            title: k.nome,
            subtitle: `Venda: ${formatCurrency(k.preco_venda)} • Prontos: ${k.estoque_pronto || 0} un`,
            icon: 'boxes',
            action: () => { if (typeof openPortfolioQuickPreview === 'function') openPortfolioQuickPreview('kit', k.id); else if (typeof openKitBuilderModal === 'function') openKitBuilderModal(k.id); }
        }));

    const matchedItens = (appState.itens || [])
        .filter(i => norm(i.nome).includes(q) || norm(i.categoria).includes(q) || norm(i.marca || '').includes(q))
        .slice(0, 5)
        .map(i => ({
            id: `item_${i.id}`,
            group: 'Insumos do Catálogo',
            title: i.nome,
            subtitle: `${i.categoria} • Custo: ${formatCurrency(i.custo)}${i.vendavel_avulso ? ` • Avulso: ${formatCurrency(i.preco_venda || 0)}` : ''} • Estoque: ${formatQty(i.estoque_atual, i.unidade)} ${i.unidade || 'un'}`,
            icon: 'package',
            action: () => { if (typeof openItemProfileDrawer === 'function') openItemProfileDrawer(i.id); else if (typeof openInsumoModal === 'function') openInsumoModal(i.id); }
        }));

    const matchedClientes = (appState.clientes || [])
        .filter(c => norm(`${c.nome} ${c.telefone} ${c.instagram} ${(c.tags || []).join(' ')}`).includes(q))
        .slice(0, 5)
        .map(c => ({
            id: `cli_${c.id}`,
            group: 'Clientes (CRM)',
            title: c.nome,
            subtitle: `${c.telefone || c.instagram || c.origem || 'Cliente'}${(c.tags || []).length ? ` • ${(c.tags || []).slice(0, 2).join(', ')}` : ''}`,
            icon: 'user',
            action: () => { if (typeof openClientProfileModal === 'function') openClientProfileModal(c.id); }
        }));

    const matchedVendas = (appState.vendas || [])
        .filter(v => v && !v.estornado && (
            norm(v.cliente_nome || '').includes(q) ||
            norm(v.pagamento?.metodo || '').includes(q) ||
            norm(v.observacoes || '').includes(q) ||
            (v.itens || []).some(it => norm(it.nome || '').includes(q))
        ))
        .sort((a, b) => new Date(b.data_criacao || 0) - new Date(a.data_criacao || 0))
        .slice(0, 5)
        .map(v => ({
            id: `sale_${v.id}`,
            group: 'Vendas Recentes',
            title: `${v.cliente_nome || 'Cliente Balcão'} • ${formatCurrency(v.valor_total)}`,
            subtitle: `${new Date(v.data_criacao).toLocaleDateString('pt-BR')} • ${v.pagamento?.metodo || 'Pix'} • ${(v.itens || []).map(it => it.nome).slice(0, 2).join(', ')}`,
            icon: 'receipt',
            action: () => {
                if (typeof switchTab === 'function') switchTab('historico');
                if (typeof setHistoryPeriod === 'function') setHistoryPeriod('tudo');
                if (typeof setHistoryTab === 'function') setHistoryTab('vendas');
                if (typeof handleHistorySearch === 'function') handleHistorySearch(v.cliente_nome || '');
            }
        }));

    return [...matchedActions, ...matchedClientes, ...matchedKits, ...matchedItens, ...matchedVendas];
}

function openQuickMenu(initialTab = 'calc') {
    const backdrop = document.getElementById('quick-menu-backdrop');
    const popImp = document.getElementById('pop-calc-imposto');
    if (popImp) {
        const globalTaxStr = String(appState.config.aliquota_imposto);
        if (!popImp.dataset.initialized || popImp.value === popImp.dataset.syncedTax) {
            popImp.value = globalTaxStr;
        }
        popImp.dataset.initialized = '1';
        popImp.dataset.syncedTax = globalTaxStr;
    }
    if (!backdrop) return;
    populatePopupItemSelector();
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
    if (typeof syncSideCalcOnQuickMenuOpen === 'function') syncSideCalcOnQuickMenuOpen();
    switchQuickMenuTab(initialTab);
    if (window.lucide) window.lucide.createIcons();
}

function closeQuickMenu() {
    if (typeof detachSideCalcFromSlot === 'function') detachSideCalcFromSlot();
    const backdrop = document.getElementById('quick-menu-backdrop');
    if (backdrop) {
        backdrop.classList.add('hidden');
        backdrop.classList.remove('flex');
    }
}

function toggleQuickMenu(initialTab = 'calc') {
    if (typeof isSideCalcAttachedOpen === 'function' && isSideCalcAttachedOpen()) {
        if (typeof detachSideCalcFromSlot === 'function') detachSideCalcFromSlot();
        return;
    }
    const backdrop = document.getElementById('quick-menu-backdrop');
    if (backdrop && !backdrop.classList.contains('hidden')) closeQuickMenu();
    else openQuickMenu(initialTab);
}

function renderQuickMenuResults(query = '') {
    const container = document.getElementById('quick-menu-results');
    quickMenuRenderedItems = getQuickMenuItems(query);
    if (!container) return;

    if (quickMenuSelectedIndex >= quickMenuRenderedItems.length) quickMenuSelectedIndex = 0;

    if (quickMenuRenderedItems.length === 0) {
        container.innerHTML = `<div class="py-8 text-center text-xs text-slate-400">Nenhum resultado para "${escapeHtml(query)}".</div>`;
        return;
    }

    let lastGroup = '';
    container.innerHTML = quickMenuRenderedItems.map((item, idx) => {
        const header = item.group !== lastGroup
            ? `<div class="px-2 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">${escapeHtml(item.group)}</div>`
            : '';
        lastGroup = item.group;
        const isSel = idx === quickMenuSelectedIndex;
        return `${header}
            <button type="button" onclick="executeQuickMenuItem(${idx})" class="w-full flex items-center gap-3 px-3 py-2.5 text-left rounded-xl ${isSel ? 'bg-lotus-soft border' : 'hover:bg-slate-100 dark:hover:bg-slate-800/70 border border-transparent'} transition">
                <div class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 text-lotus-accent"><i data-lucide="${item.icon}" class="w-4 h-4"></i></div>
                <div class="min-w-0 flex-1">
                    <span class="block text-xs font-bold text-slate-800 dark:text-slate-100 truncate">${escapeHtml(item.title)}</span>
                    <span class="block text-[11px] text-slate-400 truncate">${escapeHtml(item.subtitle)}</span>
                </div>
            </button>`;
    }).join('');
    if (window.lucide) window.lucide.createIcons();
}

function handleQuickMenuKeydown(event) {
    if (!quickMenuRenderedItems.length) return;
    if (event.key === 'ArrowDown') {
        event.preventDefault();
        quickMenuSelectedIndex = (quickMenuSelectedIndex + 1) % quickMenuRenderedItems.length;
        renderQuickMenuResults(document.getElementById('quick-menu-search')?.value || '');
    } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        quickMenuSelectedIndex = (quickMenuSelectedIndex - 1 + quickMenuRenderedItems.length) % quickMenuRenderedItems.length;
        renderQuickMenuResults(document.getElementById('quick-menu-search')?.value || '');
    } else if (event.key === 'Enter') {
        event.preventDefault();
        executeQuickMenuItem(quickMenuSelectedIndex);
    }
}

function executeQuickMenuItem(index) {
    const entry = quickMenuRenderedItems[index];
    if (!entry) return;
    if (typeof triggerHaptic === 'function') triggerHaptic(12);
    closeQuickMenu();
    if (typeof entry.action === 'function') entry.action();
}
