/**
 * ============================================================================
 * Sistema Lótus - Cliente de Atualizações Multiplataforma (GitHub Releases & Desktop)
 * Detecta automaticamente Android (.apk), Windows NSIS/Portátil (.exe) e Web
 * Arquivo: js/updater-client.js (< 250 linhas)
 * ============================================================================
 */

const LOTUS_CURRENT_VERSION = '2.3.4';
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

/**
 * Seleciona o artefato correto no Release do GitHub conforme a plataforma em execução
 */
function selectReleaseAssetForPlatform(release, platformOverride = null) {
    const platform = platformOverride || (typeof detectLotusPlatform === 'function' ? detectLotusPlatform() : 'web');
    const assets = Array.isArray(release?.assets) ? release.assets : [];
    const fallbackUrl = release?.html_url || 'https://github.com/maluc00/lotus-kits/releases/latest';

    if (platform === 'android') {
        const apk = assets.find(a => a.name && a.name.toLowerCase().endsWith('.apk'));
        return {
            platform,
            url: apk ? apk.browser_download_url : fallbackUrl,
            label: 'Baixar e Instalar APK',
            assetName: apk ? apk.name : null
        };
    }

    if (platform === 'desktop-portable') {
        const portable = assets.find(a => a.name && /portable/i.test(a.name) && a.name.toLowerCase().endsWith('.exe'))
            || assets.find(a => a.name && a.name.toLowerCase().endsWith('.exe'));
        return {
            platform,
            url: portable ? portable.browser_download_url : fallbackUrl,
            label: 'Baixar Lótus Portátil (.exe)',
            assetName: portable ? portable.name : null
        };
    }

    if (platform === 'desktop-nsis') {
        const setup = assets.find(a => a.name && /setup/i.test(a.name) && a.name.toLowerCase().endsWith('.exe'))
            || assets.find(a => a.name && a.name.toLowerCase().endsWith('.exe'));
        return {
            platform,
            url: setup ? setup.browser_download_url : fallbackUrl,
            label: 'Baixar Instalador Windows (.exe)',
            assetName: setup ? setup.name : null
        };
    }

    const webHtml = assets.find(a => a.name && /standalone.*\.html$/i.test(a.name))
        || assets.find(a => a.name && a.name.toLowerCase().endsWith('.html'));
    return {
        platform: 'web',
        url: webHtml ? webHtml.browser_download_url : fallbackUrl,
        label: 'Baixar Versão Web',
        assetName: webHtml ? webHtml.name : null
    };
}

function getPlatformHumanLabel(platform) {
    if (platform === 'desktop-nsis') return 'Desktop Windows';
    if (platform === 'desktop-portable') return 'Windows Portátil';
    if (platform === 'android') return 'App Android';
    return 'Navegador Web';
}

function syncCurrentVersionBadges() {
    const verEl = document.getElementById('app-current-version-label');
    if (verEl) verEl.textContent = `v${LOTUS_CURRENT_VERSION}`;

    const platEl = document.getElementById('app-platform-label');
    if (platEl && typeof detectLotusPlatform === 'function') {
        platEl.textContent = `(${getPlatformHumanLabel(detectLotusPlatform())})`;
    }
}

function setUpdateAvailableNavDot(hasUpdate) {
    const deskDot = document.getElementById('update-nav-dot');
    const mobDot = document.getElementById('update-mob-dot');
    [deskDot, mobDot].forEach(el => {
        if (!el) return;
        if (hasUpdate) el.classList.remove('hidden');
        else el.classList.add('hidden');
    });
}

function renderAvailableReleaseBanner({ version, notes, assetInfo, showInstallBtn = false }) {
    const badge = document.getElementById('app-update-status-badge');
    const banner = document.getElementById('app-update-alert-banner');
    const bannerTitle = document.getElementById('app-update-banner-title');
    const bannerNotes = document.getElementById('app-update-banner-notes');
    const downloadBtn = document.getElementById('app-update-download-btn');
    const installBtn = document.getElementById('app-update-install-btn');

    setUpdateAvailableNavDot(true);

    if (badge) {
        badge.className = 'ml-2 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-bold text-[11px] border border-emerald-500/30 whitespace-nowrap';
        badge.textContent = `${version} disponível!`;
    }

    if (banner) {
        banner.classList.remove('hidden');
        if (bannerTitle) bannerTitle.textContent = `Nova versão do Lótus disponível: ${version}`;
        if (bannerNotes) bannerNotes.textContent = notes ? String(notes).slice(0, 180) : 'Atualização pronta para instalação mantendo todos os seus dados salvos.';
    }

    if (downloadBtn && assetInfo) {
        downloadBtn.href = assetInfo.url;
        downloadBtn.innerHTML = `<i data-lucide="download" class="w-3.5 h-3.5"></i> ${escapeHtml(assetInfo.label)}`;
        downloadBtn.classList.remove('hidden');
    }

    if (installBtn) {
        if (showInstallBtn) installBtn.classList.remove('hidden');
        else installBtn.classList.add('hidden');
    }

    if (window.lucide) window.lucide.createIcons();
}

function triggerDesktopInstallUpdate() {
    if (typeof window !== 'undefined' && window.lotusDesktop && typeof window.lotusDesktop.installUpdate === 'function') {
        showToast('Reiniciando o Lótus para aplicar a atualização...', 'info');
        window.lotusDesktop.installUpdate();
    }
}

async function checkForAppUpdates(isManual = false) {
    syncCurrentVersionBadges();
    const btn = document.getElementById('btn-check-updates');
    const badge = document.getElementById('app-update-status-badge');

    if (btn && isManual) {
        btn.disabled = true;
        btn.innerHTML = `<i data-lucide="loader" class="w-4 h-4 animate-spin text-lotus-accent"></i> Verificando...`;
        if (window.lucide) window.lucide.createIcons();
    }

    try {
        // 1. Desktop instalado (NSIS): usa electron-updater nativo via IPC com fallback ao GitHub Releases
        if (typeof window !== 'undefined' && window.lotusDesktop?.isDesktop && !window.lotusDesktop.isPortable) {
            try {
                const nativeRes = await window.lotusDesktop.checkUpdates();
                if (nativeRes && nativeRes.status === 'DOWNLOADED') {
                    renderAvailableReleaseBanner({
                        version: `v${nativeRes.version || ''}`,
                        notes: 'Atualização baixada em segundo plano! Clique em "Reiniciar e Atualizar" para aplicar agora.',
                        assetInfo: null,
                        showInstallBtn: true
                    });
                    const dlBtn = document.getElementById('app-update-download-btn');
                    if (dlBtn) dlBtn.classList.add('hidden');
                    return;
                }
                if (nativeRes && nativeRes.status === 'AVAILABLE') {
                    if (badge) {
                        badge.className = 'ml-2 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 font-bold text-[11px] border border-emerald-500/30';
                        badge.textContent = `Baixando v${nativeRes.version || ''}...`;
                    }
                    setUpdateAvailableNavDot(true);
                    if (isManual) showToast(`Nova versão v${nativeRes.version} encontrada! Baixando em segundo plano...`, 'info');
                    return;
                }
                if (nativeRes && nativeRes.status === 'UP_TO_DATE') {
                    setUpdateAvailableNavDot(false);
                    if (badge) {
                        badge.className = 'ml-2 px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-500 text-[11px]';
                        badge.textContent = 'Versão mais recente';
                    }
                    if (isManual) showToast(`Você já está usando a versão mais recente do Lótus (v${LOTUS_CURRENT_VERSION}).`);
                    return;
                }
            } catch (ipcErr) {
                console.warn('[Lótus Updater] Fallback para consulta GitHub API:', ipcErr?.message || ipcErr);
            }
        }

        // 2. Android / Desktop Portátil / Web / Fallback: consulta GitHub Releases API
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
            const assetInfo = selectReleaseAssetForPlatform(release);
            renderAvailableReleaseBanner({
                version: remoteVersion,
                notes: release.body,
                assetInfo,
                showInstallBtn: false
            });
            showToast(`Nova versão do Lótus (${remoteVersion}) disponível em Configurações!`, 'info');
        } else {
            setUpdateAvailableNavDot(false);
            if (badge) {
                badge.className = 'ml-2 px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-500 text-[11px]';
                badge.textContent = 'Versão mais recente';
            }
            if (isManual) showToast(`Você já está usando a versão mais recente do Lótus (v${LOTUS_CURRENT_VERSION}).`);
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

if (typeof window !== 'undefined' && window.lotusDesktop && typeof window.lotusDesktop.onUpdateStatus === 'function') {
    window.lotusDesktop.onUpdateStatus((evt) => {
        if (!evt || !evt.status) return;
        const badge = document.getElementById('app-update-status-badge');
        if (evt.status === 'progress' && badge) {
            badge.className = 'ml-2 px-2 py-0.5 rounded-full bg-lotus-soft border text-lotus-accent font-bold text-[11px]';
            badge.textContent = `Baixando ${Math.round(evt.percent || 0)}%...`;
        } else if (evt.status === 'downloaded') {
            renderAvailableReleaseBanner({
                version: `v${evt.version || ''}`,
                notes: 'Atualização baixada! Clique abaixo para reiniciar o Lótus e aplicar com seus dados intactos.',
                assetInfo: null,
                showInstallBtn: true
            });
            const dlBtn = document.getElementById('app-update-download-btn');
            if (dlBtn) dlBtn.classList.add('hidden');
            showToast(`Atualização v${evt.version || ''} pronta! Acesse Configurações para reiniciar e instalar.`, 'info');
        }
    });
}
