/**
 * ============================================================================
 * Sistema Lótus - Motor de Categorias Dinâmicas, Fornecedores & Base Sexshop
 * Arquivo: js/categories-data.js (< 280 linhas)
 * ============================================================================
 */

const DEFAULT_CATEGORIES = [
    { id: 'cat_geis', nome: 'Géis & Lubrificantes', cor: '#ec4899', operacional: false },
    { id: 'cat_cremes', nome: 'Cremes & Óleos', cor: '#f97316', operacional: false },
    { id: 'cat_vibradores', nome: 'Vibradores', cor: '#8b5cf6', operacional: false },
    { id: 'cat_proteses', nome: 'Próteses', cor: '#ef4444', operacional: false },
    { id: 'cat_acessorios', nome: 'Acessórios & BDSM', cor: '#6366f1', operacional: false },
    { id: 'cat_lingerie', nome: 'Lingerie & Fantasias', cor: '#f43f5e', operacional: false },
    { id: 'cat_cosmeticos', nome: 'Cosméticos Sensuais', cor: '#14b8a6', operacional: false },
    { id: 'cat_kits', nome: 'Kits Temáticos', cor: '#d946ef', operacional: false },
    { id: 'cat_embalagem', nome: 'Embalagem', cor: '#f59e0b', operacional: true },
    { id: 'cat_brinde', nome: 'Brinde', cor: '#a855f7', operacional: true },
    { id: 'cat_etiqueta', nome: 'Etiqueta', cor: '#10b981', operacional: true },
    { id: 'cat_outro', nome: 'Outro', cor: '#64748b', operacional: true }
];

const SEXSHOP_SUPPLIERS_PRESETS = [
    'INTT',
    'Hot Flowers',
    'Sexy Fantasy',
    'La Pimienta',
    'Feitiços Aromáticos',
    'Pepper Blend',
    'Soul Cosméticos',
    'A Sós',
    'Pjur',
    'K-Med / Prudence',
    'Dona Coelha',
    'Garota Veneno'
];

const SEXSHOP_CATALOG_TEMPLATES = [
    { id: 'tpl_gel_beijavel', nome: 'Gel Beijável Morango 60g', categoria: 'Géis & Lubrificantes', unidade: 'un', marca: 'Hot Flowers', vendavel_avulso: true, custo_ref: 6.50, preco_ref: 24.90 },
    { id: 'tpl_gel_dessens', nome: 'Gel Dessensibilizante Extra Forte 15g', categoria: 'Géis & Lubrificantes', unidade: 'un', marca: 'INTT', vendavel_avulso: true, custo_ref: 11.90, preco_ref: 39.90 },
    { id: 'tpl_lub_neutro', nome: 'Lubrificante Base Água Neutro 100ml', categoria: 'Géis & Lubrificantes', unidade: 'un', marca: 'K-Med / Prudence', vendavel_avulso: true, custo_ref: 13.50, preco_ref: 38.00 },
    { id: 'tpl_gel_excitante', nome: 'Gel Excitante Feminino Vibra & Pulsa 15ml', categoria: 'Géis & Lubrificantes', unidade: 'un', marca: 'INTT', vendavel_avulso: true, custo_ref: 16.00, preco_ref: 49.90 },
    { id: 'tpl_gel_maca', nome: 'Gel Retardante Masculino 25g', categoria: 'Géis & Lubrificantes', unidade: 'un', marca: 'La Pimienta', vendavel_avulso: true, custo_ref: 12.00, preco_ref: 36.90 },
    { id: 'tpl_vela_massagem', nome: 'Vela de Massagem Beijável Aromática 80g', categoria: 'Cremes & Óleos', unidade: 'un', marca: 'INTT', vendavel_avulso: true, custo_ref: 14.50, preco_ref: 44.90 },
    { id: 'tpl_oleo_esquenta', nome: 'Óleo Corporal Hot & Ice 50ml', categoria: 'Cremes & Óleos', unidade: 'un', marca: 'La Pimienta', vendavel_avulso: true, custo_ref: 11.00, preco_ref: 34.90 },
    { id: 'tpl_creme_beijavel', nome: 'Creme Hidratante Corporal Sensorial 120ml', categoria: 'Cremes & Óleos', unidade: 'un', marca: 'Feitiços Aromáticos', vendavel_avulso: true, custo_ref: 15.00, preco_ref: 46.00 },
    { id: 'tpl_bolinha_funcional', nome: 'Kit Bolinhas Funcionais (3 un)', categoria: 'Cremes & Óleos', unidade: 'un', marca: 'Hot Flowers', vendavel_avulso: true, custo_ref: 5.50, preco_ref: 19.90 },
    { id: 'tpl_bullet_usb', nome: 'Vibrador Bullet Recarregável USB 10 Modos', categoria: 'Vibradores', unidade: 'un', marca: 'Sexy Fantasy', vendavel_avulso: true, custo_ref: 28.00, preco_ref: 79.90 },
    { id: 'tpl_sugador_rosa', nome: 'Sugador de Clitóris Formato Rosa USB', categoria: 'Vibradores', unidade: 'un', marca: 'A Sós', vendavel_avulso: true, custo_ref: 59.00, preco_ref: 169.90 },
    { id: 'tpl_vibro_rabbit', nome: 'Vibrador Rabbit Dupla Estimulação Silicone', categoria: 'Vibradores', unidade: 'un', marca: 'Sexy Fantasy', vendavel_avulso: true, custo_ref: 78.00, preco_ref: 219.90 },
    { id: 'tpl_varinha_magic', nome: 'Massageador Varinha Compacta USB', categoria: 'Vibradores', unidade: 'un', marca: 'Dona Coelha', vendavel_avulso: true, custo_ref: 64.00, preco_ref: 179.90 },
    { id: 'tpl_egg_vibro', nome: 'Capsula / Egg Vibratório Controle Remoto', categoria: 'Vibradores', unidade: 'un', marca: 'Pepper Blend', vendavel_avulso: true, custo_ref: 42.00, preco_ref: 119.90 },
    { id: 'tpl_protese_15', nome: 'Prótese Realística Silicone Macio 15cm c/ Ventosa', categoria: 'Próteses', unidade: 'un', marca: 'Sexy Fantasy', vendavel_avulso: true, custo_ref: 35.00, preco_ref: 99.90 },
    { id: 'tpl_protese_18', nome: 'Prótese Cyberskin Texturizada 18cm', categoria: 'Próteses', unidade: 'un', marca: 'Sexy Fantasy', vendavel_avulso: true, custo_ref: 48.00, preco_ref: 134.90 },
    { id: 'tpl_capa_peniana', nome: 'Capa Peniana Silicone Extensora Texturizada', categoria: 'Próteses', unidade: 'un', marca: 'Hot Flowers', vendavel_avulso: true, custo_ref: 22.00, preco_ref: 64.90 },
    { id: 'tpl_plug_anal_p', nome: 'Plug Anal Silicone Base Pedra Cristal P', categoria: 'Acessórios & BDSM', unidade: 'un', marca: 'Pepper Blend', vendavel_avulso: true, custo_ref: 18.00, preco_ref: 54.90 },
    { id: 'tpl_algema_pelucia', nome: 'Algema com Pelúcia e Trava de Segurança', categoria: 'Acessórios & BDSM', unidade: 'un', marca: 'Garota Veneno', vendavel_avulso: true, custo_ref: 19.50, preco_ref: 59.90 },
    { id: 'tpl_vendinha_olhos', nome: 'Venda de Cetim Dupla Face para Olhos', categoria: 'Acessórios & BDSM', unidade: 'un', marca: 'A Sós', vendavel_avulso: true, custo_ref: 8.00, preco_ref: 26.90 },
    { id: 'tpl_anel_peniano', nome: 'Anel Peniano Vibratório Silicone', categoria: 'Acessórios & BDSM', unidade: 'un', marca: 'INTT', vendavel_avulso: true, custo_ref: 14.00, preco_ref: 42.00 },
    { id: 'tpl_lingerie_renda', nome: 'Conjunto Lingerie Renda Sensual', categoria: 'Lingerie & Fantasias', unidade: 'un', marca: 'Garota Veneno', vendavel_avulso: true, custo_ref: 34.00, preco_ref: 94.90 },
    { id: 'tpl_fantasia_tem', nome: 'Fantasia Temática com Acessórios', categoria: 'Lingerie & Fantasias', unidade: 'un', marca: 'Garota Veneno', vendavel_avulso: true, custo_ref: 39.00, preco_ref: 109.90 },
    { id: 'tpl_perfume_calcinha', nome: 'Perfume para Lingerie / Calcinha 40ml', categoria: 'Cosméticos Sensuais', unidade: 'un', marca: 'Soul Cosméticos', vendavel_avulso: true, custo_ref: 13.00, preco_ref: 39.90 },
    { id: 'tpl_sabonete_intimo', nome: 'Sabonete Íntimo Refrescante 150ml', categoria: 'Cosméticos Sensuais', unidade: 'un', marca: 'Soul Cosméticos', vendavel_avulso: true, custo_ref: 11.50, preco_ref: 34.90 },
    { id: 'tpl_espuma_banho', nome: 'Espuma de Banho Sensorial 200ml', categoria: 'Cosméticos Sensuais', unidade: 'un', marca: 'Feitiços Aromáticos', vendavel_avulso: true, custo_ref: 16.50, preco_ref: 49.90 },
    { id: 'tpl_caixa_discreta', nome: 'Caixa Kraft Discreta para Envio (M)', categoria: 'Embalagem', unidade: 'un', marca: 'Embalagens Próprias', vendavel_avulso: false, custo_ref: 2.20, preco_ref: 0 },
    { id: 'tpl_saquinho_cetim', nome: 'Saquinho Porta-Toy de Cetim / Veludo', categoria: 'Embalagem', unidade: 'un', marca: 'Embalagens Próprias', vendavel_avulso: false, custo_ref: 2.90, preco_ref: 0 }
];

function _normCatKey(nome) {
    const fn = typeof normalizeSearch === 'function' ? normalizeSearch : (s => String(s || '').toLowerCase().trim());
    return fn(nome);
}

function ensureCategoriesInitialized() {
    const isFreshSeed = !Array.isArray(appState.categorias) || appState.categorias.length === 0;
    if (isFreshSeed) {
        appState.categorias = DEFAULT_CATEGORIES.map(c => ({ ...c }));
    }

    const byKey = new Map();
    appState.categorias.forEach(c => {
        if (!c || !c.nome) return;
        byKey.set(_normCatKey(c.nome), {
            id: c.id || generateId('cat'),
            nome: String(c.nome).trim(),
            cor: c.cor || '#64748b',
            operacional: Boolean(c.operacional)
        });
    });

    if (isFreshSeed) {
        DEFAULT_CATEGORIES.forEach(def => {
            const key = _normCatKey(def.nome);
            if (!byKey.has(key)) byKey.set(key, { ...def });
        });
    } else if (!byKey.has('outro')) {
        const outroDef = DEFAULT_CATEGORIES.find(d => _normCatKey(d.nome) === 'outro')
            || { id: 'cat_outro', nome: 'Outro', cor: '#64748b', operacional: true };
        byKey.set('outro', { ...outroDef });
    }

    const scanName = (rawName, defaultOp = false) => {
        const nome = String(rawName || '').trim();
        if (!nome) return;
        const key = _normCatKey(nome);
        if (!byKey.has(key)) {
            byKey.set(key, {
                id: generateId('cat'),
                nome,
                cor: key === 'produto' ? '#ec4899' : '#64748b',
                operacional: defaultOp
            });
        }
    };

    (appState.itens || []).forEach(i => scanName(i?.categoria, false));
    (appState.kits || []).forEach(k => { if (k?.categoria) scanName(k.categoria, false); });

    appState.categorias = Array.from(byKey.values());
    return appState.categorias;
}

function getAllCategories() {
    ensureCategoriesInitialized();
    const com = appState.categorias.filter(c => !c.operacional);
    const op = appState.categorias.filter(c => c.operacional);
    return [...com, ...op];
}

function getCommercialCategories() {
    return getAllCategories().filter(c => !c.operacional);
}

function getCategoryMeta(nome) {
    ensureCategoriesInitialized();
    const key = _normCatKey(nome);
    const found = appState.categorias.find(c => _normCatKey(c.nome) === key);
    if (found) return found;
    return appState.categorias.find(c => _normCatKey(c.nome) === 'outro') || { id: 'cat_outro', nome: String(nome || 'Outro'), cor: '#64748b', operacional: true };
}

function isOperationalCategory(nome) {
    return Boolean(getCategoryMeta(nome).operacional);
}

function getCategorySelectOptions(onlyCommercial = false) {
    const list = onlyCommercial ? getCommercialCategories() : getAllCategories();
    return list.map(c => ({
        value: c.nome,
        label: c.operacional ? `${c.nome} (Insumo / Apoio)` : c.nome
    }));
}

function addCustomCategory({ nome, cor = '#ec4899', operacional = false } = {}) {
    ensureCategoriesInitialized();
    const clean = String(nome || '').trim();
    if (!clean) throw new Error('Informe o nome da categoria.');
    const key = _normCatKey(clean);
    if (appState.categorias.some(c => _normCatKey(c.nome) === key)) {
        throw new Error(`A categoria "${clean}" já existe.`);
    }
    const created = {
        id: generateId('cat'),
        nome: clean,
        cor: /^#[0-9a-f]{6}$/i.test(String(cor || '')) ? cor : '#ec4899',
        operacional: Boolean(operacional)
    };
    appState.categorias.push(created);
    saveState(false);
    syncCategoryFilterDropdowns();
    return created;
}

function renameCategory(catId, { nome, cor, operacional } = {}) {
    ensureCategoriesInitialized();
    const cat = appState.categorias.find(c => c.id === catId);
    if (!cat) throw new Error('Categoria não encontrada.');
    const clean = String(nome || cat.nome).trim();
    if (!clean) throw new Error('Informe um nome válido.');
    const oldName = cat.nome;
    const newKey = _normCatKey(clean);
    const dup = appState.categorias.find(c => c.id !== catId && _normCatKey(c.nome) === newKey);
    if (dup) throw new Error(`Já existe outra categoria chamada "${dup.nome}".`);

    cat.nome = clean;
    if (/^#[0-9a-f]{6}$/i.test(String(cor || ''))) cat.cor = cor;
    if (operacional !== undefined && _normCatKey(oldName) !== 'outro') cat.operacional = Boolean(operacional);

    if (_normCatKey(oldName) !== newKey) {
        const oldKey = _normCatKey(oldName);
        (appState.itens || []).forEach(i => { if (i && _normCatKey(i.categoria) === oldKey) i.categoria = clean; });
        (appState.kits || []).forEach(k => { if (k && k.categoria && _normCatKey(k.categoria) === oldKey) k.categoria = clean; });
    }

    saveState(true);
    syncCategoryFilterDropdowns();
    return cat;
}

function deleteCategory(catId, fallbackName = 'Outro') {
    ensureCategoriesInitialized();
    const idx = appState.categorias.findIndex(c => c.id === catId);
    if (idx < 0) throw new Error('Categoria não encontrada.');
    const target = appState.categorias[idx];
    if (_normCatKey(target.nome) === 'outro') {
        throw new Error('A categoria padrão "Outro" não pode ser excluída.');
    }
    const oldKey = _normCatKey(target.nome);
    const fb = getCategoryMeta(fallbackName).nome;
    (appState.itens || []).forEach(i => { if (i && _normCatKey(i.categoria) === oldKey) i.categoria = fb; });
    (appState.kits || []).forEach(k => { if (k && k.categoria && _normCatKey(k.categoria) === oldKey) k.categoria = fb; });
    appState.categorias.splice(idx, 1);
    saveState(true);
    syncCategoryFilterDropdowns();
    return { removed: target.nome, fallback: fb };
}

function getSupplierSuggestions() {
    const map = new Map();
    const pushVal = (v) => {
        const clean = String(v || '').trim();
        if (!clean) return;
        const k = _normCatKey(clean);
        if (!map.has(k)) map.set(k, clean);
    };
    SEXSHOP_SUPPLIERS_PRESETS.forEach(pushVal);
    (appState.historico_compras || []).forEach(c => pushVal(c?.fornecedor));
    (appState.itens || []).forEach(i => pushVal(i?.marca));
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

function syncCategoryFilterDropdowns() {
    if (typeof document === 'undefined') return;
    const esc = typeof escapeHtml === 'function' ? escapeHtml : (s => String(s || ''));
    const cats = getAllCategories();

    const catSelect = document.getElementById('catalog-category-filter');
    if (catSelect) {
        const prev = catSelect.value || (typeof catalogFilterState !== 'undefined' ? catalogFilterState.category : 'Todas') || 'Todas';
        const baseOpts = [
            `<option value="Todas">Todas as Categorias</option>`,
            `<option value="VENDAVEL_AVULSO">Apenas Venda Avulsa</option>`,
            `<option value="SEM_USO_KITS">Sem uso em kits</option>`,
            prev === 'ESTOQUE_BAIXO' ? `<option value="ESTOQUE_BAIXO">Estoque Crítico</option>` : ''
        ];
        const catOpts = cats.map(c => `<option value="${esc(c.nome)}">${esc(c.nome)}${c.operacional ? ' (Apoio)' : ''}</option>`);
        catSelect.innerHTML = [...baseOpts, ...catOpts].join('');
        catSelect.value = prev;
    }

    const supSelect = document.getElementById('catalog-supplier-filter');
    if (supSelect) {
        const prevSup = supSelect.value || (typeof catalogFilterState !== 'undefined' ? catalogFilterState.supplier : 'Todos') || 'Todos';
        const marcas = Array.from(new Set((appState.itens || []).map(i => String(i?.marca || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        supSelect.innerHTML = [`<option value="Todos">Todos Fornecedores</option>`, ...marcas.map(m => `<option value="${esc(m)}">${esc(m)}</option>`)].join('');
        supSelect.value = marcas.includes(prevSup) ? prevSup : 'Todos';
    }

    const kitCatSelect = document.getElementById('kit-categoria');
    if (kitCatSelect) {
        const prevKit = kitCatSelect.value || 'Kits Temáticos';
        const comCats = getCommercialCategories();
        kitCatSelect.innerHTML = comCats.map(c => `<option value="${esc(c.nome)}">${esc(c.nome)}</option>`).join('');
        if (comCats.some(c => c.nome === prevKit)) kitCatSelect.value = prevKit;
    }

    const filterKitCat = document.getElementById('filter-kit-category');
    if (filterKitCat) {
        const prevF = filterKitCat.value || (typeof portfolioCategoryFilter !== 'undefined' ? portfolioCategoryFilter : 'Todas') || 'Todas';
        const comCats = getCommercialCategories();
        filterKitCat.innerHTML = [`<option value="Todas">Todas as Categorias</option>`, ...comCats.map(c => `<option value="${esc(c.nome)}">${esc(c.nome)}</option>`)].join('');
        filterKitCat.value = comCats.some(c => c.nome === prevF) ? prevF : 'Todas';
    }

    const dl = document.getElementById('lotus-suppliers-datalist');
    if (dl) {
        dl.innerHTML = getSupplierSuggestions().map(s => `<option value="${esc(s)}"></option>`).join('');
    }
}

function importSexshopTemplates(templateIds = []) {
    ensureCategoriesInitialized();
    const ids = new Set(Array.isArray(templateIds) ? templateIds : []);
    if (ids.size === 0) return { added: 0, skipped: 0 };
    const existingNames = new Set((appState.itens || []).map(i => _normCatKey(i?.nome)));
    let added = 0;
    let skipped = 0;

    SEXSHOP_CATALOG_TEMPLATES.forEach(tpl => {
        if (!ids.has(tpl.id)) return;
        const key = _normCatKey(tpl.nome);
        if (existingNames.has(key)) {
            skipped++;
            return;
        }
        const item = typeof normalizeCatalogItem === 'function' ? normalizeCatalogItem({
            id: generateId('item'),
            nome: tpl.nome,
            categoria: tpl.categoria,
            marca: tpl.marca,
            unidade: tpl.unidade || 'un',
            custo: Number(tpl.custo_ref) || 0,
            estoque_atual: 0,
            estoque_minimo: 3,
            vendavel_avulso: Boolean(tpl.vendavel_avulso),
            preco_venda: tpl.vendavel_avulso ? (Number(tpl.preco_ref) || 0) : 0,
            tipo_comissao: 'percentual',
            valor_comissao: tpl.vendavel_avulso ? 5 : 0
        }) : tpl;
        appState.itens.unshift(item);
        existingNames.add(key);
        added++;
    });

    if (added > 0) {
        saveState(true);
        if (typeof refreshAllViews === 'function') refreshAllViews();
    }
    return { added, skipped };
}
