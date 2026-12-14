/**
 * ============================================================================
 * Sistema Lótus - Motor CRM de Clientes, LTV, Recência & Curva ABC Dupla
 * Arquivo: js/clients-state.js (< 260 linhas)
 * ============================================================================
 */

const CLIENT_ORIGINS = ['Instagram', 'WhatsApp', 'Indicação', 'Loja / Feira', 'Marketplace', 'Outro'];
let _clientsMetricsRev = 0;
let _clientsMetricsCache = { rev: -1, map: null };

function invalidateClientsMetricsCache() {
    _clientsMetricsRev += 1;
    _clientsMetricsCache.rev = -1;
    _clientsMetricsCache.map = null;
}

function parseClientTags(raw) {
    if (Array.isArray(raw)) return raw.map(t => String(t || '').trim()).filter(Boolean);
    return String(raw || '').split(',').map(t => t.trim()).filter(Boolean);
}

function normalizeClientRecord(c) {
    if (!c || typeof c !== 'object') return c;
    return {
        ...c,
        nome: String(c.nome || '').trim(),
        telefone: String(c.telefone || '').trim(),
        instagram: String(c.instagram || '').trim(),
        cidade: String(c.cidade || '').trim(),
        origem: CLIENT_ORIGINS.includes(c.origem) ? c.origem : (c.origem || 'Instagram'),
        tags: parseClientTags(c.tags),
        notas: String(c.notas || '').trim(),
        data_cadastro: c.data_cadastro || new Date().toISOString(),
        ultimo_contato: c.ultimo_contato || null,
        ultimo_canal_contato: c.ultimo_canal_contato || null
    };
}

function recordClientContact(clientId, canal = 'WhatsApp') {
    const client = (appState.clientes || []).find(c => c && c.id === clientId);
    if (!client) return null;
    client.ultimo_contato = new Date().toISOString();
    client.ultimo_canal_contato = String(canal || 'WhatsApp');
    saveState(false);
    return client;
}

function saveClientRecord(payload = {}, editId = null) {
    const nome = String(payload.nome || '').trim();
    if (!nome) throw new Error('Informe o nome do cliente.');
    if (!Array.isArray(appState.clientes)) appState.clientes = [];

    let saved = null;
    if (editId) {
        const existing = appState.clientes.find(c => c.id === editId);
        if (!existing) throw new Error('Cliente não encontrado para edição.');
        Object.assign(existing, normalizeClientRecord({ ...existing, ...payload, nome }));
        saved = existing;
        (appState.vendas || []).forEach(v => {
            if (v && v.cliente_id === editId) v.cliente_nome = saved.nome;
        });
    } else {
        saved = normalizeClientRecord({
            id: generateId('cli'),
            ...payload,
            nome,
            data_cadastro: new Date().toISOString()
        });
        appState.clientes.unshift(saved);
    }

    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return saved;
}

function deleteClientRecord(clientId) {
    const idx = (appState.clientes || []).findIndex(c => c.id === clientId);
    if (idx < 0) return null;
    const snapshot = JSON.parse(JSON.stringify(appState.clientes[idx]));
    const unlinkedSaleIds = [];
    appState.clientes.splice(idx, 1);
    (appState.vendas || []).forEach(v => {
        if (v && v.cliente_id === clientId) {
            unlinkedSaleIds.push(v.id);
            v.cliente_id = null;
            if (!v.cliente_nome) v.cliente_nome = snapshot.nome;
        }
    });
    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return { snapshot, idx, unlinkedSaleIds };
}

function restoreDeletedClientRecord(removed) {
    if (!removed || !removed.snapshot) return null;
    if (!Array.isArray(appState.clientes)) appState.clientes = [];
    if (!appState.clientes.some(c => c.id === removed.snapshot.id)) {
        appState.clientes.splice(Math.min(removed.idx ?? 0, appState.clientes.length), 0, removed.snapshot);
    }
    const idSet = new Set(Array.isArray(removed.unlinkedSaleIds) ? removed.unlinkedSaleIds : []);
    if (idSet.size > 0) {
        (appState.vendas || []).forEach(v => {
            if (v && idSet.has(v.id)) {
                v.cliente_id = removed.snapshot.id;
                v.cliente_nome = removed.snapshot.nome;
            }
        });
    }
    saveState(true);
    if (typeof refreshAllViews === 'function') refreshAllViews();
    return removed.snapshot;
}

function getClientSales(clientId, vendasList = null) {
    const base = Array.isArray(vendasList) ? vendasList : (appState.vendas || []);
    return base
        .filter(v => v && !v.estornado && v.cliente_id === clientId)
        .sort((a, b) => new Date(b.data_criacao) - new Date(a.data_criacao));
}

function _isClientCatOperational(catName) {
    if (typeof isOperationalCategory === 'function') return isOperationalCategory(catName);
    return ['Embalagem', 'Brinde', 'Etiqueta', 'Outro'].includes(catName);
}

function _buildClientsCatalogLookup() {
    const itemsById = new Map();
    const itemsByName = new Map();
    (appState.itens || []).forEach(i => {
        if (i?.id) itemsById.set(i.id, i);
        if (i?.nome) itemsByName.set(i.nome, i);
    });
    const kitsById = new Map();
    (appState.kits || []).forEach(k => { if (k?.id) kitsById.set(k.id, k); });
    const catsByRaw = new Map();
    if (typeof ensureCategoriesInitialized === 'function') {
        ensureCategoriesInitialized();
        (appState.categorias || []).forEach(c => {
            if (!c?.nome) return;
            catsByRaw.set(c.nome, c);
            catsByRaw.set(String(c.nome).toLowerCase().trim(), c);
        });
    }
    const getCat = (catName) => {
        if (!catName) return null;
        const hit = catsByRaw.get(catName) || catsByRaw.get(String(catName).toLowerCase().trim());
        if (hit) return hit;
        const resolved = typeof getCategoryMeta === 'function'
            ? getCategoryMeta(catName)
            : { nome: catName, cor: '#64748b', operacional: ['Embalagem', 'Brinde', 'Etiqueta', 'Outro'].includes(catName) };
        catsByRaw.set(catName, resolved);
        return resolved;
    };
    return { itemsById, itemsByName, kitsById, getCat };
}

function _resolveClientFavoriteCategory(sales, lookup = null) {
    const counts = new Map();
    const lk = lookup || _buildClientsCatalogLookup();
    const findItem = (id, nome) => (id && lk.itemsById.get(id)) || (nome && lk.itemsByName.get(nome)) || null;
    const isCatOp = (catName) => {
        const meta = lk.getCat ? lk.getCat(catName) : null;
        return meta ? Boolean(meta.operacional) : _isClientCatOperational(catName);
    };
    const addQty = (catName, qty) => {
        if (!catName || qty <= 0) return;
        const meta = lk.getCat
            ? lk.getCat(catName)
            : (typeof getCategoryMeta === 'function' ? getCategoryMeta(catName) : { nome: catName, cor: '#64748b' });
        if (!meta || meta.operacional) return;
        const key = meta.nome || catName;
        const cur = counts.get(key) || { nome: key, cor: meta.cor || '#64748b', quantidade: 0 };
        cur.quantidade += qty;
        counts.set(key, cur);
    };

    (sales || []).forEach(v => {
        (v.itens || []).forEach(it => {
            const orderQty = Math.max(0, Number(it.quantidade || 0));
            if (orderQty <= 0) return;
            if ((it.tipo || 'kit') !== 'kit') {
                const ref = findItem(it.ref_id, it.nome);
                if (ref?.categoria) addQty(ref.categoria, orderQty);
                return;
            }
            const kit = lk.kitsById.get(it.ref_id);
            const snaps = Array.isArray(kit?.itens_snapshot) ? kit.itens_snapshot : [];
            let foundComm = false;
            snaps.forEach(snap => {
                const ref = findItem(snap?.item_id, snap?.nome_snapshot);
                if (ref?.categoria && !isCatOp(ref.categoria)) {
                    addQty(ref.categoria, (Number(snap.quantidade) || 1) * orderQty);
                    foundComm = true;
                }
            });
            if (!foundComm && kit?.categoria && !isCatOp(kit.categoria)) {
                addQty(kit.categoria, orderQty);
            }
        });
    });

    const top = Array.from(counts.values()).sort((a, b) => b.quantidade - a.quantidade)[0] || null;
    return top ? { ...top, quantidade: Number(top.quantidade.toFixed(2)) } : null;
}

function _computeMetricsFromClientSales(client, sales, lookup = null) {
    const list = Array.isArray(sales) ? sales : [];
    const pedidosCount = list.length;
    let ltvFaturamento = 0, ltvLucro = 0, totalPago = 0, totalPendente = 0, itensTotalComprados = 0;
    const metCount = {};
    const itemMap = new Map();

    list.forEach(v => {
        const val = Number(v.valor_total || 0);
        const luc = Number(v.lucro_liquido || 0);
        const isPago = (v.pagamento?.status || 'pago') === 'pago';
        const metodo = v.pagamento?.metodo || 'Pix';

        ltvFaturamento += val;
        ltvLucro += luc;
        if (isPago) totalPago += val;
        else totalPendente += val;
        metCount[metodo] = (metCount[metodo] || 0) + 1;

        (v.itens || []).forEach(it => {
            const q = Number(it.quantidade || 0);
            itensTotalComprados += q;
            const key = `${it.tipo || 'kit'}:${it.ref_id || it.nome}`;
            const cur = itemMap.get(key) || { tipo: it.tipo || 'kit', ref_id: it.ref_id || '', nome: it.nome || 'Item', quantidade: 0, total: 0 };
            cur.quantidade += q;
            cur.total += Number(it.subtotal_venda || 0);
            itemMap.set(key, cur);
        });
    });

    const ultimaCompra = pedidosCount > 0 ? list[0].data_criacao : null;
    const diasSemComprar = ultimaCompra
        ? Math.max(0, Math.floor((Date.now() - new Date(ultimaCompra).getTime()) / (1000 * 60 * 60 * 24)))
        : null;

    let intervaloMedioDias = null;
    if (pedidosCount >= 2) {
        const firstMs = new Date(list[pedidosCount - 1].data_criacao).getTime();
        const lastMs = new Date(list[0].data_criacao).getTime();
        intervaloMedioDias = Math.max(1, Math.round((lastMs - firstMs) / (1000 * 60 * 60 * 24 * (pedidosCount - 1))));
    }

    const limiteReativacao = Math.max(30, Math.round((intervaloMedioDias || 30) * 1.5));
    const precisaReativar = pedidosCount > 0 && diasSemComprar !== null && diasSemComprar >= limiteReativacao;
    const margemMediaReal = ltvFaturamento > 0 ? Number(((ltvLucro / ltvFaturamento) * 100).toFixed(1)) : 0;
    const proximaCompraEstimadaDias = (intervaloMedioDias !== null && diasSemComprar !== null)
        ? (intervaloMedioDias - diasSemComprar)
        : null;

    let saudeStatus = 'ativo';
    if (pedidosCount === 0) saudeStatus = 'sem_compras';
    else if (precisaReativar) saudeStatus = 'reativar';
    else if (totalPendente > 0 || (diasSemComprar !== null && diasSemComprar >= Math.round(limiteReativacao * 0.7))) saudeStatus = 'atencao';

    const ultimoContato = client?.ultimo_contato || null;
    const ultimoCanalContato = client?.ultimo_canal_contato || null;
    const diasDesdeContato = ultimoContato
        ? Math.max(0, Math.floor((Date.now() - new Date(ultimoContato).getTime()) / 86400000))
        : null;

    const metodoPreferido = Object.entries(metCount).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    const topItens = Array.from(itemMap.values())
        .sort((a, b) => (b.quantidade - a.quantidade) || (b.total - a.total));

    return {
        pedidosCount,
        ltvFaturamento: Number(ltvFaturamento.toFixed(2)),
        ltvLucro: Number(ltvLucro.toFixed(2)),
        totalPago: Number(totalPago.toFixed(2)),
        totalPendente: Number(totalPendente.toFixed(2)),
        ticketMedio: pedidosCount > 0 ? Number((ltvFaturamento / pedidosCount).toFixed(2)) : 0,
        margemMediaReal,
        itensTotalComprados: Number(itensTotalComprados.toFixed(2)),
        categoriaFavorita: _resolveClientFavoriteCategory(list, lookup),
        ultimaCompra,
        diasSemComprar,
        intervaloMedioDias,
        proximaCompraEstimadaDias,
        precisaReativar,
        saudeStatus,
        ultimoContato,
        ultimoCanalContato,
        diasDesdeContato,
        metodoPreferido,
        topItens
    };
}

function buildClientsMetricsIndex(vendasList = null) {
    const useCache = vendasList === null;
    if (useCache && _clientsMetricsCache.rev === _clientsMetricsRev && _clientsMetricsCache.map) {
        return _clientsMetricsCache.map;
    }
    const lookup = _buildClientsCatalogLookup();
    const base = Array.isArray(vendasList) ? vendasList : (appState.vendas || []);
    const salesByClient = new Map();
    for (let i = 0; i < base.length; i++) {
        const v = base[i];
        if (!v || v.estornado || !v.cliente_id) continue;
        let arr = salesByClient.get(v.cliente_id);
        if (!arr) { arr = []; salesByClient.set(v.cliente_id, arr); }
        arr.push(v);
    }
    salesByClient.forEach(arr => {
        if (arr.length > 1) arr.sort((a, b) => new Date(b.data_criacao) - new Date(a.data_criacao));
    });

    const indexMap = new Map();
    (appState.clientes || []).forEach(cli => {
        if (!cli || !cli.id) return;
        indexMap.set(cli.id, _computeMetricsFromClientSales(cli, salesByClient.get(cli.id) || [], lookup));
    });
    if (useCache) {
        _clientsMetricsCache = { rev: _clientsMetricsRev, map: indexMap };
    }
    return indexMap;
}

function computeClientMetrics(clientId, vendasList = null) {
    if (vendasList === null) {
        const cached = buildClientsMetricsIndex(null).get(clientId);
        if (cached) return cached;
    }
    const client = (appState.clientes || []).find(c => c && c.id === clientId) || null;
    return _computeMetricsFromClientSales(client, getClientSales(clientId, vendasList));
}

function computeABCClassification(entries = [], valueKey = 'valor') {
    const sorted = [...entries].sort((a, b) => (Number(b[valueKey]) || 0) - (Number(a[valueKey]) || 0));
    const total = sorted.reduce((acc, item) => acc + Math.max(0, Number(item[valueKey]) || 0), 0);
    let cum = 0;

    return sorted.map(item => {
        const val = Math.max(0, Number(item[valueKey]) || 0);
        const sharePct = total > 0 ? (val / total) * 100 : 0;
        const prevCum = cum;
        cum += sharePct;
        let classe = 'C';
        if (total > 0 && val > 0) {
            if (prevCum < 80) classe = 'A';
            else if (prevCum < 95) classe = 'B';
        }
        return {
            ...item,
            sharePct: Number(sharePct.toFixed(1)),
            cumPct: Number(Math.min(100, cum).toFixed(1)),
            classe
        };
    });
}

function computeClientsABC(criterio = 'faturamento', vendasList = null) {
    const valKey = criterio === 'lucro' ? 'ltvLucro' : 'ltvFaturamento';
    const idx = buildClientsMetricsIndex(vendasList);
    const raw = (appState.clientes || []).map(cli => {
        const metrics = idx.get(cli.id) || computeClientMetrics(cli.id, vendasList);
        return { client: cli, metrics, valor: metrics[valKey] };
    });
    return computeABCClassification(raw, 'valor');
}

function computeProductsABC(criterio = 'faturamento', vendasList = null) {
    const prodMap = new Map();
    const base = Array.isArray(vendasList) ? vendasList : (appState.vendas || []);
    base.filter(v => v && !v.estornado).forEach(v => {
        const items = Array.isArray(v.itens) ? v.itens : [];
        const saleBruto = Number(v.valor_bruto || 0) || items.reduce((s, x) => s + Number(x.subtotal_venda || 0), 0);
        const saleDesconto = Number(v.desconto || 0);
        const saleTaxas = Number(v.imposto_total || 0) + Number(v.comissao_total || 0);
        const saleLucro = Number(v.lucro_liquido || 0);

        items.forEach(it => {
            const key = `${it.tipo || 'kit'}:${it.ref_id || it.nome}`;
            const subVenda = Number(it.subtotal_venda || 0);
            const peso = saleBruto > 0 ? (subVenda / saleBruto) : 0;
            const hasCmv = it.subtotal_cmv !== undefined || it.custo_unitario !== undefined;
            const subCmv = it.subtotal_cmv !== undefined
                ? Number(it.subtotal_cmv || 0)
                : Number(it.custo_unitario || 0) * Number(it.quantidade || 0);
            const itemLucro = hasCmv
                ? ((subVenda - (saleDesconto * peso)) - subCmv - (saleTaxas * peso))
                : (saleLucro * peso);

            const cur = prodMap.get(key) || {
                key,
                tipo: it.tipo || 'kit',
                ref_id: it.ref_id || '',
                nome: it.nome || 'Item',
                quantidade: 0,
                faturamento: 0,
                cmv: 0,
                lucro: 0
            };
            cur.quantidade += Number(it.quantidade || 0);
            cur.faturamento += subVenda;
            cur.cmv += subCmv;
            cur.lucro += itemLucro;
            prodMap.set(key, cur);
        });
    });

    const list = Array.from(prodMap.values()).map(p => ({
        ...p,
        faturamento: Number(p.faturamento.toFixed(2)),
        cmv: Number(p.cmv.toFixed(2)),
        lucro: Number(p.lucro.toFixed(2))
    }));
    return computeABCClassification(list, criterio === 'lucro' ? 'lucro' : 'faturamento');
}
