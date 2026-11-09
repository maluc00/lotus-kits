/**
 * ============================================================================
 * Sistema Lótus - Aba 5: Parâmetros Fiscais, Régua, Auditoria & Backup Seguro
 * Arquivo: js/config.js (< 450 linhas)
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
    if (typeof syncLotusThemeControlsUI === 'function') {
        syncLotusThemeControlsUI();
    }
}

function renderDatabaseDiagnostics() {
    const diagEl = document.getElementById('config-db-diagnostics') || document.getElementById('config-counters-container');
    if (!diagEl) return;

    const totalItens = appState.itens.length;
    const totalKits = appState.kits.length;
    const totalCompras = (appState.historico_compras || []).length;
    const totalBaixas = (appState.historico_baixas || []).length;
    const capitalEstoque = appState.itens.reduce((acc, i) => acc + ((Number(i.custo) || 0) * (Number(i.estoque_atual) || 0)), 0);

    // Auditoria de Status do Backup (> 7 dias alerta)
    let backupStatusHtml = '';
    if (appState.last_backup_export) {
        const lastExportDate = new Date(appState.last_backup_export);
        const diffDays = Math.floor((Date.now() - lastExportDate.getTime()) / (1000 * 60 * 60 * 24));
        const dateFormatted = lastExportDate.toLocaleDateString('pt-BR');

        if (diffDays >= 7) {
            backupStatusHtml = `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 whitespace-nowrap shrink-0 animate-pulse">⚠️ Backup há ${diffDays} dias (${dateFormatted})</span>`;
        } else {
            backupStatusHtml = `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-500 whitespace-nowrap shrink-0">✅ Backup em dia (${dateFormatted})</span>`;
        }
    } else {
        backupStatusHtml = `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/15 text-rose-500 border border-rose-500/30 whitespace-nowrap shrink-0">⚠️ Nenhum backup exportado ainda</span>`;
    }

    diagEl.innerHTML = `
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center w-full">
            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <span class="text-[10px] uppercase text-slate-400 block font-semibold">Insumos</span>
                <strong class="text-base font-bold text-slate-800 dark:text-slate-100">${totalItens}</strong>
            </div>
            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <span class="text-[10px] uppercase text-slate-400 block font-semibold">Kits Ficha BOM</span>
                <strong class="text-base font-bold text-slate-800 dark:text-slate-100">${totalKits}</strong>
            </div>
            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <span class="text-[10px] uppercase text-slate-400 block font-semibold">Compras (Entradas)</span>
                <strong class="text-base font-bold text-emerald-500">${totalCompras}</strong>
            </div>
            <div class="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800">
                <span class="text-[10px] uppercase text-slate-400 block font-semibold">Saídas & Baixas</span>
                <strong class="text-base font-bold text-rose-500">${totalBaixas}</strong>
            </div>
        </div>

        <div class="flex flex-col sm:flex-row items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/30 border border-slate-200/70 dark:border-slate-800 text-xs w-full">
            <div class="flex items-center gap-2">
                <i data-lucide="vault" class="w-4 h-4 text-lotus-accent shrink-0"></i>
                <span class="text-slate-400">Capital Imobilizado em Estoque:</span>
                <strong class="text-lotus-accent font-bold ml-1">${formatCurrency(capitalEstoque)}</strong>
            </div>
            <div>${backupStatusHtml}</div>
        </div>
    `;
}

function saveConfigParams(e) {
    if (e && e.preventDefault) e.preventDefault();

    const imp = Math.max(0, Number(document.getElementById('cfg-imposto')?.value || document.getElementById('config-tax-input')?.value) || 0);
    const critica = Math.max(0, Number(document.getElementById('cfg-faixa-critica')?.value || document.getElementById('config-margin-crit-input')?.value) || 0);
    const atencaoEl = document.getElementById('cfg-faixa-atencao');
    const ideal = Math.max(0, Number(document.getElementById('cfg-faixa-ideal')?.value || document.getElementById('config-margin-ideal-input')?.value) || 0);
    const atencao = atencaoEl ? Math.max(0, Number(atencaoEl.value) || 0) : Math.round((critica + ideal) / 2);

    if (!(critica < atencao && atencao < ideal)) {
        showToast('As faixas de margem devem ser crescentes: Crítica < Meta Ideal < Excelente.', 'error');
        return;
    }

    appState.config.aliquota_imposto = imp;
    appState.config.faixas_margem = { critica, atencao, ideal };

    saveState(true);
    refreshAllViews();
    showToast('Parâmetros e régua de semáforo salvos com sucesso!');
}

function exportBackupJson() {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;

    appState.last_backup_export = now.toISOString();

    const payload = {
        ...appState,
        lotus_theme: typeof lotusThemeState !== 'undefined' ? lotusThemeState : undefined
    };
    const dataStr = JSON.stringify(payload, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lotus_backup_${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    saveState(false);
    renderDatabaseDiagnostics();
    showToast(`Backup salvo como lotus_backup_${stamp}.json!`);
}

function importBackupJson(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(evt) {
        try {
            const parsed = JSON.parse(evt.target.result);
            if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.itens) && !Array.isArray(parsed.kits))) {
                throw new Error('Arquivo JSON inválido ou incompatível com o Lótus.');
            }

            openCustomModal(
                'Como deseja importar este backup?',
                'Escolha "Substituir Tudo" para restaurar exatamente o arquivo ou "Mesclar Registros" para combinar com seus dados atuais.',
                () => {
                    aplicarImportacao(parsed, 'substituir');
                    return true;
                },
                false,
                'Substituir Tudo',
                'Cancelar'
            );

        } catch (err) {
            showToast('Arquivo JSON inválido ou corrompido.', 'error');
        }
        event.target.value = '';
    };
    reader.readAsText(file);
}

function aplicarImportacao(parsed, modo = 'substituir') {
    if (modo === 'substituir') {
        appState.config = {
            tema: parsed.config?.tema || appState.config.tema,
            aliquota_imposto: Number(parsed.config?.aliquota_imposto ?? DEFAULT_CONFIG.aliquota_imposto),
            faixas_margem: {
                critica: Number(parsed.config?.faixas_margem?.critica ?? DEFAULT_CONFIG.faixas_margem.critica),
                atencao: Number(parsed.config?.faixas_margem?.atencao ?? DEFAULT_CONFIG.faixas_margem.atencao),
                ideal: Number(parsed.config?.faixas_margem?.ideal ?? DEFAULT_CONFIG.faixas_margem.ideal)
            }
        };
        appState.itens = Array.isArray(parsed.itens) ? parsed.itens : [];
        appState.kits = Array.isArray(parsed.kits) ? parsed.kits.map(k => ({ ...k, estoque_pronto: Number(k.estoque_pronto || 0) })) : [];
        if (parsed.lote_atual) appState.lote_atual = parsed.lote_atual;
        appState.historico_compras = Array.isArray(parsed.historico_compras) ? parsed.historico_compras : [];
        appState.historico_baixas = Array.isArray(parsed.historico_baixas) ? parsed.historico_baixas : [];
        appState.last_backup_export = parsed.last_backup_export || new Date().toISOString();

        if (parsed.lotus_theme && typeof lotusThemeState !== 'undefined') {
            lotusThemeState = { ...lotusThemeState, ...parsed.lotus_theme };
            applyLotusTheme();
        }

        saveState(true);
        loadConfigForm();
        refreshAllViews();
        showToast('Backup Lótus restaurado com sucesso!');
    }
}

function openClearAllModal() {
    openCustomModal(
        'Limpar Todos os Dados do Lótus?',
        'Esta ação apagará permanentemente todos os insumos, kits, lotes e históricos deste dispositivo. Exporte um backup antes de prosseguir.',
        () => {
            const confirmInput = document.getElementById('modal-confirm-input');
            const confirmText = (confirmInput ? confirmInput.value : '').trim().toUpperCase();

            if (confirmText !== 'ZERAR') {
                showToast('Digite a palavra ZERAR para confirmar.', 'error');
                return false;
            }

            appState.itens = [];
            appState.kits = [];
            appState.lote_atual = {
                quantidades_kits: {},
                quantidades_itens: {},
                picking_checked: {},
                ordem_titulo: 'Lote de Bancada'
            };
            appState.historico_compras = [];
            appState.historico_baixas = [];
            draftKitItems = [];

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

/**
 * ============================================================================
 * Verificador In-App de Atualizações (Mobile Android & Web)
 * Consulta os Releases do GitHub (maluc00/lotus-kits) e oferece download do APK
 * ============================================================================
 */
const LOTUS_CURRENT_VERSION = '1.1.0';
const GITHUB_RELEASES_API = 'https://api.github.com/repos/maluc00/lotus-kits/releases/latest';

function parseSemVer(v) {
    if (!v) return [0, 0, 0];
    const clean = String(v).replace(/^[^0-9]*/, '').trim();
    return clean.split('.').map(part => parseInt(part, 10) || 0);
}

function compareSemVer(v1, v2) {
    const a = parseSemVer(v1);
    const b = parseSemVer(v2);
    for (let i = 0; i < 3; i++) {
        const numA = a[i] || 0;
        const numB = b[i] || 0;
        if (numA > numB) return 1;
        if (numA < numB) return -1;
    }
    return 0;
}

async function checkForAppUpdates(isManual = false) {
    const btn = document.getElementById('btn-check-updates');
    const badge = document.getElementById('app-update-status-badge');
    const banner = document.getElementById('app-update-alert-banner');
    const bannerTitle = document.getElementById('app-update-banner-title');
    const bannerNotes = document.getElementById('app-update-banner-notes');
    const downloadBtn = document.getElementById('app-update-download-btn');

    if (btn && isManual) {
        btn.disabled = true;
        btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin text-lotus-accent"></i> Verificando...`;
    }

    try {
        const resp = await fetch(GITHUB_RELEASES_API, {
            headers: { 'Accept': 'application/vnd.github.v3+json' },
            cache: 'no-store'
        });

        if (!resp.ok) {
            if (isManual) showToast('Não foi possível verificar atualizações no momento.', 'error');
            return;
        }

        const release = await resp.json();
        const remoteVersion = release.tag_name || release.name || '';
        const isNewer = compareSemVer(remoteVersion, LOTUS_CURRENT_VERSION) > 0;

        if (isNewer) {
            const apkAsset = (release.assets || []).find(a => a.name && a.name.toLowerCase().endsWith('.apk'));
            const downloadUrl = apkAsset ? apkAsset.browser_download_url : (release.html_url || 'https://github.com/maluc00/lotus-kits/releases/latest');

            if (badge) {
                badge.className = 'ml-2 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-bold text-[11px] border border-emerald-500/30';
                badge.textContent = `${remoteVersion} disponível!`;
            }

            if (banner && downloadBtn) {
                banner.classList.remove('hidden');
                if (bannerTitle) bannerTitle.textContent = `🌸 Nova versão do Lótus disponível: ${remoteVersion}`;
                if (bannerNotes) bannerNotes.textContent = release.body ? release.body.slice(0, 160) : 'Toque abaixo para baixar e atualizar seu aplicativo com facilidade.';
                downloadBtn.href = downloadUrl;
            }

            showToast(`Nova versão Lótus (${remoteVersion}) disponível! Acesse Ajustes para baixar o APK.`, 'info');
        } else {
            if (badge) {
                badge.className = 'ml-2 px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-500 text-[11px]';
                badge.textContent = 'Versão mais recente';
            }
            if (isManual) {
                showToast(`Você já está usando a versão mais recente do Lótus (v${LOTUS_CURRENT_VERSION}).`);
            }
        }
    } catch (err) {
        if (isManual) showToast('Sem conexão com a internet para checar atualizações.', 'error');
    } finally {
        if (btn && isManual) {
            btn.disabled = false;
            btn.innerHTML = `<i data-lucide="refresh-cw" class="w-4 h-4 text-lotus-accent"></i> Verificar Atualizações`;
            if (window.lucide) window.lucide.createIcons();
        }
    }
}

function exportLotusBackupJSON() { return exportBackupJson(); }
function saveConfigParameters(e) { return saveConfigParams(e); }
function importLotusBackupJSON(e) { return importBackupJson(e); }
function resetDatabaseToDemo() { return loadSampleDataPrompt(); }
