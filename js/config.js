/**
 * ============================================================================
 * Sistema Lótus - Aba 6: Parâmetros Fiscais, Régua & Diagnóstico do Banco
 * Arquivo: js/config.js (< 200 linhas)
 * ============================================================================
 */

function loadConfigForm() {
    const elImp = document.getElementById('cfg-imposto') || document.getElementById('config-tax-input');
    const elCrit = document.getElementById('cfg-faixa-critica') || document.getElementById('config-margin-crit-input');
    const elAten = document.getElementById('cfg-faixa-atencao');
    const elIdeal = document.getElementById('cfg-faixa-ideal') || document.getElementById('config-margin-ideal-input');

    if (elImp) elImp.value = appState.config.aliquota_imposto;
    if (elCrit) elCrit.value = appState.config.faixas_margem.critica;
    if (elAten) elAten.value = appState.config.faixas_margem.atencao;
    if (elIdeal) elIdeal.value = appState.config.faixas_margem.ideal;

    renderDatabaseDiagnostics();
    if (typeof renderCategoriesConfigCard === 'function') renderCategoriesConfigCard();
    if (typeof renderChannelsConfigCard === 'function') renderChannelsConfigCard();
    if (typeof syncLotusThemeControlsUI === 'function') syncLotusThemeControlsUI();
    if (typeof syncCurrentVersionBadges === 'function') syncCurrentVersionBadges();
}

function renderDatabaseDiagnostics() {
    const diagEl = document.getElementById('config-db-diagnostics') || document.getElementById('config-counters-container');
    if (!diagEl) return;

    const totalItens = appState.itens.length;
    const totalKits = appState.kits.length;
    const totalVendas = (appState.vendas || []).filter(v => !v.estornado).length;
    const totalClientes = (appState.clientes || []).length;
    const totalCompras = (appState.historico_compras || []).length;
    const totalBaixas = (appState.historico_baixas || []).length;
    const capitalEstoque = typeof computeInventoryCapitalBreakdown === 'function'
        ? computeInventoryCapitalBreakdown().total
        : appState.itens.reduce((acc, i) => acc + ((Number(i.custo) || 0) * (Number(i.estoque_atual) || 0)), 0);

    // Auditoria de Status do Backup (> 7 dias alerta)
    let backupStatusHtml = '';
    const alertBanner = document.getElementById('config-backup-alert-banner');
    let showAlertBanner = false;

    if (appState.last_backup_export) {
        const lastExportDate = new Date(appState.last_backup_export);
        const diffDays = Math.floor((Date.now() - lastExportDate.getTime()) / (1000 * 60 * 60 * 24));
        const dateFormatted = lastExportDate.toLocaleDateString('pt-BR');

        if (diffDays >= 7) {
            showAlertBanner = true;
            backupStatusHtml = `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 whitespace-nowrap shrink-0 animate-pulse">⚠️ Backup há ${diffDays} dias (${dateFormatted})</span>`;
        } else {
            backupStatusHtml = `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-500 whitespace-nowrap shrink-0">✅ Backup em dia (${dateFormatted})</span>`;
        }
    } else {
        backupStatusHtml = `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/15 text-rose-500 border border-rose-500/30 whitespace-nowrap shrink-0">⚠️ Nenhum backup exportado ainda</span>`;
    }

    if (alertBanner) {
        if (showAlertBanner) alertBanner.classList.remove('hidden');
        else alertBanner.classList.add('hidden');
    }

    const undoBtn = document.getElementById('btn-undo-last-import');
    if (undoBtn) {
        if (typeof hasSafetyBackup === 'function' && hasSafetyBackup()) undoBtn.classList.remove('hidden');
        else undoBtn.classList.add('hidden');
    }

    const photoStats = typeof getStoredPhotosStats === 'function' ? getStoredPhotosStats() : { count: 0, approxKB: 0 };
    const photoStatHtml = photoStats.count > 0
        ? `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-lotus-soft border text-lotus-accent whitespace-nowrap shrink-0">Fotos offline: ${photoStats.count} (~${photoStats.approxKB} KB)</span>`
        : '';

    diagEl.innerHTML = `
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-center w-full">
            <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <span class="text-[10px] uppercase text-slate-400 block font-semibold">Vendas</span>
                <strong class="text-base font-bold text-lotus-accent">${totalVendas}</strong>
            </div>
            <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <span class="text-[10px] uppercase text-slate-400 block font-semibold">Clientes</span>
                <strong class="text-base font-bold text-slate-800 dark:text-slate-100">${totalClientes}</strong>
            </div>
            <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <span class="text-[10px] uppercase text-slate-400 block font-semibold">Insumos</span>
                <strong class="text-base font-bold text-slate-800 dark:text-slate-100">${totalItens}</strong>
            </div>
            <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <span class="text-[10px] uppercase text-slate-400 block font-semibold">Kits BOM</span>
                <strong class="text-base font-bold text-slate-800 dark:text-slate-100">${totalKits}</strong>
            </div>
            <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <span class="text-[10px] uppercase text-slate-400 block font-semibold">Compras</span>
                <strong class="text-base font-bold text-emerald-500">${totalCompras}</strong>
            </div>
            <div class="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <span class="text-[10px] uppercase text-slate-400 block font-semibold">Saídas</span>
                <strong class="text-base font-bold text-rose-500">${totalBaixas}</strong>
            </div>
        </div>

        <div class="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-200/70 dark:border-slate-800 text-xs w-full">
            <div class="flex items-center gap-2">
                <i data-lucide="vault" class="w-4 h-4 text-lotus-accent shrink-0"></i>
                <span class="text-slate-400">Capital Imobilizado em Estoque:</span>
                <strong class="text-lotus-accent font-bold ml-1">${formatCurrency(capitalEstoque)}</strong>
            </div>
            <div class="flex flex-wrap items-center gap-2">${photoStatHtml}${backupStatusHtml}</div>
        </div>
    `;
}

function saveConfigParams(e) {
    if (e && e.preventDefault) e.preventDefault();

    const imp = Math.max(0, Number(document.getElementById('cfg-imposto')?.value || document.getElementById('config-tax-input')?.value) || 0);
    const critica = Math.max(0, Number(document.getElementById('cfg-faixa-critica')?.value || document.getElementById('config-margin-crit-input')?.value) || 0);
    const atencaoEl = document.getElementById('cfg-faixa-atencao');
    const ideal = Math.max(0, Number(document.getElementById('cfg-faixa-ideal')?.value || document.getElementById('config-margin-ideal-input')?.value) || 0);
    const atencao = atencaoEl ? Math.max(0, Number(atencaoEl.value) || 0) : Number(((critica + ideal) / 2).toFixed(1));

    if (atencaoEl ? !(critica < atencao && atencao < ideal) : !(critica < ideal)) {
        showToast('A margem Crítica deve ser menor que a margem Ideal.', 'error');
        return;
    }

    appState.config.aliquota_imposto = imp;
    appState.config.faixas_margem = { critica, atencao, ideal };

    const calcImpEl = document.getElementById('calc-imposto');
    if (calcImpEl) calcImpEl.value = imp;
    const popImpEl = document.getElementById('pop-calc-imposto');
    if (popImpEl) {
        popImpEl.value = String(imp);
        popImpEl.dataset.syncedTax = String(imp);
    }

    saveState(true);
    if (typeof runQuickCalc === 'function') runQuickCalc();
    refreshAllViews();
    showToast('Parâmetros e régua de semáforo salvos com sucesso!');
}

function openClearAllModal() {
    openCustomModal(
        'Limpar Todos os Dados do Lótus?',
        'Esta ação apagará permanentemente todas as vendas, clientes, insumos, kits e históricos deste dispositivo. Exporte um backup antes de prosseguir.',
        () => {
            const confirmInput = document.getElementById('modal-confirm-input');
            const confirmText = (confirmInput ? confirmInput.value : '').trim().toUpperCase();

            if (confirmText !== 'ZERAR') {
                showToast('Digite a palavra ZERAR para confirmar.', 'error');
                return false;
            }

            appState.itens = [];
            appState.kits = [];
            appState.vendas = [];
            appState.clientes = [];
            appState.lote_atual = {
                quantidades_kits: {},
                quantidades_itens: {},
                picking_checked: {},
                ordem_titulo: 'Lote de Bancada',
                abater_kits_prontos: false
            };
            appState.lotes_salvos = [];
            appState.historico_compras = [];
            appState.historico_baixas = [];
            draftKitItems = [];
            if (typeof clearAllStoredPhotos === 'function') clearAllStoredPhotos();
            if (typeof ensureCategoriesInitialized === 'function') ensureCategoriesInitialized();

            saveState(true);
            refreshAllViews();
            showToast('Todos os dados foram resetados.', 'info');
            return true;
        },
        true
    );
}

function loadSampleDataPrompt() {
    openCustomModal(
        'Carregar Base de Exemplo Lótus?',
        'Isso substituirá os dados atuais pela base demonstrativa completa de kits, insumos e histórico. Deseja continuar?',
        () => {
            loadDemoData(true);
            return true;
        }
    );
}

function saveConfigParameters(e) { return saveConfigParams(e); }
function resetDatabaseToDemo() { return loadSampleDataPrompt(); }
