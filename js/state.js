/**
 * ============================================================================
 * Sistema Lótus - Gerenciamento de Estado, Persistência Local & Formatadores
 * ============================================================================
 */

const STORAGE_KEY = 'gestor_precificacao_v1';

const DEFAULT_CONFIG = {
    tema: 'dark',
    aliquota_imposto: 6.0,
    faixas_margem: {
        critica: 25.0,
        atencao: 40.0,
        ideal: 60.0
    }
};

var appState = {
    config: { ...DEFAULT_CONFIG },
    categorias: [],
    itens: [],
    kits: [],
    vendas: [],
    clientes: [],
    lote_atual: {
        quantidades_kits: {},
        quantidades_itens: {},
        picking_checked: {},
        ordem_titulo: 'Lote de Bancada',
        abater_kits_prontos: false
    },
    lotes_salvos: [],
    historico_compras: [],
    historico_baixas: [],
    last_updated: null,
    last_backup_export: null
};

if (typeof window !== 'undefined') {
    window.appState = appState;
}

/**
 * Normaliza item do catálogo preservando campos legados e habilitando Venda Avulsa
 */
function normalizeCatalogItem(item) {
    if (!item || typeof item !== 'object') return item;
    return {
        ...item,
        marca: String(item.marca || '').trim(),
        foto_id: item.foto_id || null,
        vendavel_avulso: Boolean(item.vendavel_avulso),
        preco_venda: Math.max(0, Number(item.preco_venda || 0)),
        tipo_comissao: item.tipo_comissao === 'fixo' ? 'fixo' : 'percentual',
        valor_comissao: Math.max(0, Number(item.valor_comissao || 0))
    };
}

const DEMO_DATA = {
    itens: [
        { id: 'item_demo_1', nome: 'Sacola Discreta Preta M', categoria: 'Embalagem', marca: 'Embalagens Próprias', unidade: 'un', custo: 1.80, estoque_atual: 45, estoque_minimo: 10, vendavel_avulso: false, preco_venda: 0, tipo_comissao: 'percentual', valor_comissao: 0 },
        { id: 'item_demo_2', nome: 'Fita de Cetim Preta 50cm', categoria: 'Embalagem', marca: 'Embalagens Próprias', unidade: 'un', custo: 0.60, estoque_atual: 80, estoque_minimo: 20, vendavel_avulso: false, preco_venda: 0, tipo_comissao: 'percentual', valor_comissao: 0 },
        { id: 'item_demo_3', nome: 'Tag Discreta de Cuidados', categoria: 'Etiqueta', marca: 'Embalagens Próprias', unidade: 'un', custo: 0.40, estoque_atual: 100, estoque_minimo: 30, vendavel_avulso: false, preco_venda: 0, tipo_comissao: 'percentual', valor_comissao: 0 },
        { id: 'item_demo_4', nome: 'Vela de Massagem Beijável Morango 100g', categoria: 'Cremes & Óleos', marca: 'INTT', unidade: 'un', custo: 12.50, estoque_atual: 12, estoque_minimo: 5, vendavel_avulso: true, preco_venda: 38.00, tipo_comissao: 'percentual', valor_comissao: 5.0 },
        { id: 'item_demo_5', nome: 'Gel Lubrificante Beijável Morango 60g', categoria: 'Géis & Lubrificantes', marca: 'Hot Flowers', unidade: 'un', custo: 4.20, estoque_atual: 25, estoque_minimo: 10, vendavel_avulso: true, preco_venda: 16.00, tipo_comissao: 'percentual', valor_comissao: 5.0 },
        { id: 'item_demo_6', nome: 'Vibrador Bullet Mini Soft', categoria: 'Vibradores', marca: 'Sexy Fantasy', unidade: 'un', custo: 14.00, estoque_atual: 8, estoque_minimo: 5, vendavel_avulso: true, preco_venda: 42.00, tipo_comissao: 'percentual', valor_comissao: 5.0 },
        { id: 'item_demo_7', nome: 'Óleo Corporal Esquenta/Esfria 50ml', categoria: 'Cremes & Óleos', marca: 'La Pimienta', unidade: 'un', custo: 9.80, estoque_atual: 15, estoque_minimo: 5, vendavel_avulso: true, preco_venda: 32.00, tipo_comissao: 'percentual', valor_comissao: 5.0 },
        { id: 'item_demo_8', nome: 'Cartão Manual de Cuidados (Brinde)', categoria: 'Brinde', marca: 'Gráfica Lótus', unidade: 'un', custo: 0.90, estoque_atual: 30, estoque_minimo: 10, vendavel_avulso: false, preco_venda: 0, tipo_comissao: 'percentual', valor_comissao: 0 },
        { id: 'item_demo_9', nome: 'Prótese Realística Silicone 15cm', categoria: 'Próteses', marca: 'Sexy Fantasy', unidade: 'un', custo: 32.00, estoque_atual: 6, estoque_minimo: 3, vendavel_avulso: true, preco_venda: 89.90, tipo_comissao: 'percentual', valor_comissao: 5.0 }
    ],
    kits: [
        {
            id: 'kit_demo_1',
            nome: 'Kit Noite Romântica (Vela + Gel)',
            categoria: 'Kits Temáticos',
            preco_venda: 58.00,
            tipo_comissao: 'percentual',
            valor_comissao: 5.0,
            custo_extra: 1.00,
            custo_total_gravado: 20.50,
            estoque_pronto: 4,
            itens_snapshot: [
                { item_id: 'item_demo_4', nome_snapshot: 'Vela de Massagem Beijável Morango 100g', custo_unitario_snapshot: 12.50, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_5', nome_snapshot: 'Gel Lubrificante Beijável Morango 60g', custo_unitario_snapshot: 4.20, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_1', nome_snapshot: 'Sacola Discreta Preta M', custo_unitario_snapshot: 1.80, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_2', nome_snapshot: 'Fita de Cetim Preta 50cm', custo_unitario_snapshot: 0.60, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_3', nome_snapshot: 'Tag Discreta de Cuidados', custo_unitario_snapshot: 0.40, quantidade: 1, unidade: 'un' }
            ]
        },
        {
            id: 'kit_demo_2',
            nome: 'Kit Prazer Premium (Bullet + Óleo + Gel)',
            categoria: 'Kits Temáticos',
            preco_venda: 94.00,
            tipo_comissao: 'percentual',
            valor_comissao: 5.0,
            custo_extra: 2.00,
            custo_total_gravado: 34.60,
            estoque_pronto: 0,
            itens_snapshot: [
                { item_id: 'item_demo_6', nome_snapshot: 'Vibrador Bullet Mini Soft', custo_unitario_snapshot: 14.00, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_7', nome_snapshot: 'Óleo Corporal Esquenta/Esfria 50ml', custo_unitario_snapshot: 9.80, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_5', nome_snapshot: 'Gel Lubrificante Beijável Morango 60g', custo_unitario_snapshot: 4.20, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_8', nome_snapshot: 'Cartão Manual de Cuidados (Brinde)', custo_unitario_snapshot: 0.90, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_1', nome_snapshot: 'Sacola Discreta Preta M', custo_unitario_snapshot: 1.80, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_2', nome_snapshot: 'Fita de Cetim Preta 50cm', custo_unitario_snapshot: 0.60, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_3', nome_snapshot: 'Tag Discreta de Cuidados', custo_unitario_snapshot: 0.40, quantidade: 1, unidade: 'un' }
            ]
        },
        {
            id: 'kit_demo_3',
            nome: 'Kit Duo Massagem & Gel',
            categoria: 'Kits Temáticos',
            preco_venda: 32.00,
            tipo_comissao: 'fixo',
            valor_comissao: 1.50,
            custo_extra: 0.50,
            custo_total_gravado: 14.90,
            estoque_pronto: 6,
            itens_snapshot: [
                { item_id: 'item_demo_5', nome_snapshot: 'Gel Lubrificante Beijável Morango 60g', custo_unitario_snapshot: 4.20, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_7', nome_snapshot: 'Óleo Corporal Esquenta/Esfria 50ml', custo_unitario_snapshot: 9.80, quantidade: 1, unidade: 'un' },
                { item_id: 'item_demo_3', nome_snapshot: 'Tag Discreta de Cuidados', custo_unitario_snapshot: 0.40, quantidade: 1, unidade: 'un' }
            ]
        }
    ],
    historico_compras: [
        {
            id: 'compra_demo_1',
            data: new Date(Date.now() - 86400000 * 2).toISOString(),
            fornecedor: 'INTT Distribuidora',
            valor_total: 195.00,
            itens: [
                { item_id: 'item_demo_4', nome: 'Vela de Massagem Beijável Morango 100g', quantidade: 10, custo_unitario: 12.50, subtotal: 125.00 },
                { item_id: 'item_demo_6', nome: 'Vibrador Bullet Mini Soft', quantidade: 5, custo_unitario: 14.00, subtotal: 70.00 }
            ]
        }
    ],
    historico_baixas: [
        {
            id: 'baixa_demo_1',
            data: new Date(Date.now() - 86400000 * 1).toISOString(),
            tipo: 'venda_kit',
            motivo: 'Venda Direta',
            descricao: 'Venda de 2x Kit Noite Romântica (Vela + Gel)',
            itens: [
                { item_id: 'kit_demo_1', nome: 'Kit Noite Romântica (Vela + Gel)', quantidade: 2, custo_unitario: 21.50, tipo: 'kit' }
            ],
            estornado: false
        }
    ],
    vendas: [
        {
            id: 'venda_demo_1',
            data_criacao: new Date(Date.now() - 86400000 * 1).toISOString(),
            cliente_id: 'cli_demo_1',
            cliente_nome: 'Mariana Souza',
            canal: 'Balcão 0%',
            tipo_comissao: 'percentual',
            valor_comissao: 0,
            aliquota_imposto: 6,
            desconto: 0,
            valor_bruto: 96.00,
            valor_total: 96.00,
            cmv_total: 33.00,
            imposto_total: 5.76,
            comissao_total: 0,
            lucro_liquido: 57.24,
            margem_real: 59.63,
            itens: [
                { tipo: 'kit', ref_id: 'kit_demo_1', nome: 'Kit Noite Romântica (Vela + Gel)', unidade: 'un', quantidade: 1, preco_unitario: 58.00, custo_unitario: 20.50, subtotal_venda: 58.00, subtotal_cmv: 20.50, origem_estoque: { prateleira_usada: 1, insumos_baixados: [] } },
                { tipo: 'avulso', ref_id: 'item_demo_4', nome: 'Vela de Massagem Beijável Morango 100g', unidade: 'un', quantidade: 1, preco_unitario: 38.00, custo_unitario: 12.50, subtotal_venda: 38.00, subtotal_cmv: 12.50, origem_estoque: { prateleira_usada: 0, insumos_baixados: [{ item_id: 'item_demo_4', quantidade: 1 }] } }
            ],
            pagamento: { status: 'pago', metodo: 'Pix', data_criacao: new Date(Date.now() - 86400000 * 1).toISOString(), data_pagamento: new Date(Date.now() - 86400000 * 1).toISOString() },
            observacoes: 'Embalagem discreta para presente',
            estornado: false
        },
        {
            id: 'venda_demo_2',
            data_criacao: new Date(Date.now() - 3600000 * 4).toISOString(),
            cliente_id: 'cli_demo_2',
            cliente_nome: 'Camila Ferreira',
            canal: 'Cartão 4%',
            tipo_comissao: 'percentual',
            valor_comissao: 4,
            aliquota_imposto: 6,
            desconto: 0,
            valor_bruto: 42.00,
            valor_total: 42.00,
            cmv_total: 14.00,
            imposto_total: 2.52,
            comissao_total: 1.68,
            lucro_liquido: 23.80,
            margem_real: 56.67,
            itens: [
                { tipo: 'avulso', ref_id: 'item_demo_6', nome: 'Vibrador Bullet Mini Soft', unidade: 'un', quantidade: 1, preco_unitario: 42.00, custo_unitario: 14.00, subtotal_venda: 42.00, subtotal_cmv: 14.00, origem_estoque: { prateleira_usada: 0, insumos_baixados: [{ item_id: 'item_demo_6', quantidade: 1 }] } }
            ],
            pagamento: { status: 'pendente', metodo: 'Cartão Crédito', data_criacao: new Date(Date.now() - 3600000 * 4).toISOString(), data_pagamento: null },
            observacoes: 'Aguardando confirmação do link',
            estornado: false
        },
        {
            id: 'venda_demo_3',
            data_criacao: new Date(Date.now() - 86400000 * 45).toISOString(),
            cliente_id: 'cli_demo_3',
            cliente_nome: 'Beatriz Lima',
            canal: 'Balcão 0%',
            tipo_comissao: 'percentual',
            valor_comissao: 0,
            aliquota_imposto: 6,
            desconto: 0,
            valor_bruto: 32.00,
            valor_total: 32.00,
            cmv_total: 14.90,
            imposto_total: 1.92,
            comissao_total: 0,
            lucro_liquido: 15.18,
            margem_real: 47.44,
            itens: [
                { tipo: 'kit', ref_id: 'kit_demo_3', nome: 'Kit Duo Massagem & Gel', unidade: 'un', quantidade: 1, preco_unitario: 32.00, custo_unitario: 14.90, subtotal_venda: 32.00, subtotal_cmv: 14.90, origem_estoque: { prateleira_usada: 1, insumos_baixados: [] } }
            ],
            pagamento: { status: 'pago', metodo: 'Dinheiro', data_criacao: new Date(Date.now() - 86400000 * 45).toISOString(), data_pagamento: new Date(Date.now() - 86400000 * 45).toISOString() },
            observacoes: 'Entrega discreta',
            estornado: false
        }
    ],
    clientes: [
        { id: 'cli_demo_1', nome: 'Mariana Souza', telefone: '(11) 99123-4567', instagram: '@mari.souza', cidade: 'São Paulo', origem: 'Instagram', tags: ['VIP', 'Recorrente'], notas: 'Gosta de cosméticos beijáveis e embalagem discreta', data_cadastro: new Date(Date.now() - 86400000 * 20).toISOString() },
        { id: 'cli_demo_2', nome: 'Camila Ferreira', telefone: '(11) 98765-4321', instagram: '@camila.f', cidade: 'Campinas', origem: 'WhatsApp', tags: ['Vibradores'], notas: '', data_cadastro: new Date(Date.now() - 86400000 * 10).toISOString() },
        { id: 'cli_demo_3', nome: 'Beatriz Lima', telefone: '(21) 99888-7766', instagram: '@bialima', cidade: 'Rio de Janeiro', origem: 'Loja / Feira', tags: ['Kits Temáticos'], notas: 'Comprou kit de massagem para casal', data_cadastro: new Date(Date.now() - 86400000 * 50).toISOString() }
    ]
};

/**
 * Carrega os dados do LocalStorage com migração defensiva
 */
function loadState() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            appState.config = {
                tema: parsed?.config?.tema || DEFAULT_CONFIG.tema,
                aliquota_imposto: Number(parsed?.config?.aliquota_imposto ?? DEFAULT_CONFIG.aliquota_imposto),
                faixas_margem: {
                    critica: Number(parsed?.config?.faixas_margem?.critica ?? DEFAULT_CONFIG.faixas_margem.critica),
                    atencao: Number(parsed?.config?.faixas_margem?.atencao ?? DEFAULT_CONFIG.faixas_margem.atencao),
                    ideal: Number(parsed?.config?.faixas_margem?.ideal ?? DEFAULT_CONFIG.faixas_margem.ideal)
                },
                canais_venda: Array.isArray(parsed?.config?.canais_venda) ? parsed.config.canais_venda : undefined,
                parcelamento_taxas: Array.isArray(parsed?.config?.parcelamento_taxas) ? parsed.config.parcelamento_taxas : undefined
            };
            appState.categorias = Array.isArray(parsed?.categorias) ? parsed.categorias : [];
            appState.itens = Array.isArray(parsed?.itens) ? parsed.itens.map(normalizeCatalogItem) : [];
            appState.kits = Array.isArray(parsed?.kits) ? parsed.kits.map(k => ({ ...k, estoque_pronto: Number(k.estoque_pronto || 0), foto_id: k.foto_id || null })) : [];
            appState.vendas = Array.isArray(parsed?.vendas) ? parsed.vendas : [];
            const normCli = typeof normalizeClientRecord === 'function' ? normalizeClientRecord : (c => c);
            appState.clientes = Array.isArray(parsed?.clientes) ? parsed.clientes.map(normCli) : [];
            if (parsed?.lote_atual && typeof parsed.lote_atual === 'object') {
                appState.lote_atual = {
                    quantidades_kits: parsed.lote_atual.quantidades_kits || parsed.lote_atual.quantidades || {},
                    quantidades_itens: parsed.lote_atual.quantidades_itens || {},
                    picking_checked: parsed.lote_atual.picking_checked || {},
                    ordem_titulo: parsed.lote_atual.ordem_titulo || 'Lote de Bancada',
                    abater_kits_prontos: Boolean(parsed.lote_atual.abater_kits_prontos)
                };
            }
            appState.lotes_salvos = Array.isArray(parsed?.lotes_salvos) ? parsed.lotes_salvos : [];
            appState.historico_compras = Array.isArray(parsed?.historico_compras) ? parsed.historico_compras : [];
            appState.historico_baixas = Array.isArray(parsed?.historico_baixas) ? parsed.historico_baixas : [];
            appState.last_backup_export = parsed?.last_backup_export || null;
            appState.last_updated = parsed?.last_updated || new Date().toISOString();
        } else {
            loadDemoData(false);
        }
    } catch (err) {
        console.error('Erro ao ler localStorage:', err);
        loadDemoData(false);
    }

    if (typeof ensureCategoriesInitialized === 'function') ensureCategoriesInitialized();
    if (typeof ensureChannelsInitialized === 'function') ensureChannelsInitialized();
    if (typeof initLotusTheme === 'function') {
        initLotusTheme();
    }
    if (typeof invalidateClientsMetricsCache === 'function') {
        invalidateClientsMetricsCache();
    }
    saveState(false);
}

/**
 * Salva o estado atual no LocalStorage
 */
function saveState(updateUI = true) {
    try {
        appState.last_updated = new Date().toISOString();
        if (typeof invalidateClientsMetricsCache === 'function') {
            invalidateClientsMetricsCache();
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
        if (updateUI && typeof refreshGlobalIndicators === 'function') {
            refreshGlobalIndicators();
        }
    } catch (err) {
        console.error('Falha ao salvar no localStorage:', err);
        if (typeof showToast === 'function') {
            showToast('Erro ao salvar dados localmente.', 'error');
        }
    }
}

/**
 * Carrega a base com dados de demonstração
 */
function loadDemoData(notify = true) {
    appState.categorias = [];
    if (typeof pendingStockAdjustments !== 'undefined') pendingStockAdjustments = {};
    appState.itens = JSON.parse(JSON.stringify(DEMO_DATA.itens)).map(normalizeCatalogItem);
    appState.kits = JSON.parse(JSON.stringify(DEMO_DATA.kits));
    appState.vendas = JSON.parse(JSON.stringify(DEMO_DATA.vendas || []));
    appState.clientes = JSON.parse(JSON.stringify(DEMO_DATA.clientes || []));
    appState.historico_compras = JSON.parse(JSON.stringify(DEMO_DATA.historico_compras || []));
    appState.historico_baixas = JSON.parse(JSON.stringify(DEMO_DATA.historico_baixas || []));
    if (typeof ensureCategoriesInitialized === 'function') ensureCategoriesInitialized();
    if (typeof ensureChannelsInitialized === 'function') ensureChannelsInitialized();
    saveState(true);
    if (typeof refreshAllViews === 'function') {
        refreshAllViews();
    }
    if (notify && typeof showToast === 'function') {
        showToast('Base de demonstração Lótus carregada!', 'info');
    }
}

// ==========================================
// Formatadores Puros & Utilitários de Semáforo
// ==========================================

function generateId(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function isFractionalUnit(unit) {
    return ['m', 'cm', 'g', 'kg', 'ml'].includes(unit);
}

function formatQty(val, unit = 'un') {
    const num = Number(val) || 0;
    if (Number.isInteger(num)) return String(num);
    return num.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

function formatCurrency(val) {
    const num = Number(val) || 0;
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function formatPercent(val) {
    const num = Number(val) || 0;
    return num.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function normalizeSearch(str) {
    return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

/**
 * Regra única de estoque baixo (Achado #6: mínimo <= 0 desativa alerta)
 */
function isLowStock(item, qtyOverride = null) {
    if (!item) return false;
    const min = Number(item.estoque_minimo ?? 5);
    if (!(min > 0)) return false;
    const qty = qtyOverride !== null && qtyOverride !== undefined
        ? Number(qtyOverride)
        : Number(item.estoque_atual ?? 0);
    return qty <= min;
}

/**
 * Retorna a chave de faixa semafórica ('critica' | 'atencao' | 'ideal' | 'excelente')
 */
function getSemaphoreClassKey(margem) {
    const f = appState.config.faixas_margem;
    const m = Number(margem) || 0;
    if (m < f.critica) return 'critica';
    if (m < f.atencao) return 'atencao';
    if (m < f.ideal) return 'ideal';
    return 'excelente';
}

/**
 * Retorna o selo (badge) de semáforo BLINDADO com whitespace-nowrap e shrink-0
 */
function getSemaphoreBadgeHTML(margem) {
    const f = appState.config.faixas_margem;
    const key = getSemaphoreClassKey(margem);

    if (key === 'critica') {
        return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap shrink-0 bg-rose-500/15 text-rose-500 dark:text-rose-400 border-rose-500/30">
            <span class="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse shrink-0"></span> Crítica (&lt;${f.critica}%)
        </span>`;
    } else if (key === 'atencao') {
        return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap shrink-0 bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30">
            <span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span> Atenção (&lt;${f.atencao}%)
        </span>`;
    } else if (key === 'ideal') {
        return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap shrink-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
            <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span> Ideal (${f.atencao}-${f.ideal}%)
        </span>`;
    } else {
        return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap shrink-0 bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30">
            <span class="w-1.5 h-1.5 rounded-full bg-cyan-500 shrink-0"></span> Excelente (&ge;${f.ideal}%)
        </span>`;
    }
}

/**
 * Retorna tag estilizada para a categoria de insumo (blindada contra quebra)
 */
function getCategoryBadge(cat) {
    if (typeof renderDynamicCategoryBadge === 'function') {
        return renderDynamicCategoryBadge(cat);
    }
    const styles = {
        Produto: 'bg-pink-500/10 text-pink-500 dark:text-pink-400 border-pink-500/25',
        Embalagem: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25',
        Brinde: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/25',
        Etiqueta: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
        Outro: 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-slate-500/25'
    };
    return `<span class="px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap shrink-0 ${styles[cat] || styles.Outro}">${escapeHtml(cat)}</span>`;
}
