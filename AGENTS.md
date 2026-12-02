# AGENTS.md — Diretrizes de Arquitetura, Governança & Engenharia (Sistema Lótus — Argon Runtime)

Este documento define as regras invioláveis de engenharia de software, identidade visual, arquitetura modular, separação de responsabilidades (SoC) e padrões de interface do sistema **Lótus**. Todo agente ou desenvolvedor que atuar neste repositório deve cumprir integralmente estas diretrizes antes de criar ou modificar qualquer arquivo.

---

## 1. Identidade & Escopo Oficial do Produto

1. **Identidade Oficial:** A aplicação chama-se oficial e exclusivamente **Lótus**, representada por um ícone vetorial minimalista de Flor de Lótus em camadas de tons de rosa (`icon.svg` + `getLotusLogoSVG()`), cujo clique no cabeçalho alterna diretamente o tema Claro/Escuro.
   - Proibido usar "GestorKits" ou "GestorPro" em qualquer arquivo, texto de UI, comentários ou manifests.
2. **Escopo Estrito de Bancada e Planejamento Interno:**
   - O **Lótus** é uma ferramenta voltada exclusivamente ao planejamento interno de bancada, formação de preços de venda (Cockpit + Calculadora Flutuante `Ctrl+K`), ficha técnica congelada (BOM Snapshot), controle físico de estoque de insumos, saldo físico de kits prontos em prateleira e Lista de Compras de insumos críticos/faltantes.
   - **Zero Negociação Externa ou Saídas Regulatórias:** Proibido adicionar emissão de notas fiscais (NF-e/NFC-e), obrigações contábeis, descontos de balcão de vendas externas, cálculo de frete para clientes finais ou botão de proposta comercial externa.
   - **Despacho Operacional Interno WhatsApp:** Geração de mensagem operacional limpa sem número fixo (`wa.me/?text=...`) contendo insumos faltantes/críticos para reposição.

---

## 2. Regras Técnicas e de Governança Invioláveis

1. **Hard Limit Modular (Teto de 500 Linhas / Gatilho em 450 Linhas):**
   - **Nenhum arquivo (`.js`, `.css`, `.html`) pode exceder 500 linhas.**
   - Módulos que atingirem **450 linhas** entram em estado de fatiamento obrigatório imediato por domínio funcional antes de receber novas implementações.
   - O empacotador (`build.js`) valida a contagem de linhas de todos os módulos antes de gerar o pacote final.

2. **Stack Pura (Zero Compilação Nativa):**
   - 100% Vanilla JavaScript nativo dos navegadores, estado único centralizado em memória (`state.js`), persistência local atômica em JSON (`localStorage` e IPC local no Electron).
   - Proibido introduzir bancos em C++ (SQLite nativo, node-gyp) ou bundlers pesados que quebrem portabilidade instantânea.

3. **Proibição Absoluta de Diálogos Nativos Bloqueantes:**
   - É **estritamente banido** o uso de `window.prompt()`, `window.alert()` e `window.confirm()`.
   - Toda entrada de dados, formulário ou confirmação deve utilizar exclusivamente os **Modais Assíncronos da própria interface (`modals.js` / `history-ui.js`)** baseados em `Promise`.

4. **Reatividade Cirúrgica no DOM (Preservação de Foco):**
   - Atualizações de campos numéricos e buscas via `oninput` devem alterar **apenas nós específicos de texto ou valores** via seletores diretos (`textContent`, `value`, classes CSS cirúrgicas).
   - **Jamais** recriar contêineres DOM nem destruir o `<input>` em foco durante a digitação.

5. **Higienização Tailwind CSS v3 & Tokens Semânticos:**
   - Proibido usar classes exclusivas do Tailwind v4 não suportadas pelo motor v3 (`backdrop-blur-xs`, `shadow-xs`) ou plugins ausentes (`animate-in`, `zoom-in-95`). Utilizar `backdrop-blur-sm`, `shadow-sm` e animações nativas em `css/styles.css`.
   - Todos os painéis, bordas, fundos e destaques devem consumir os **Tokens Semânticos CSS (`--lotus-*`)** gerenciados pelo motor de temas (`js/ui-theme.js`).

6. **Blindagem de Layout (Defensive UI):**
   - Selos semafóricos (`badge`) devem possuir obrigatoriamente `whitespace-nowrap shrink-0` para nunca quebrar linha.
   - Tabelas e listas largas devem estar contidas em wrappers com `overflow-x-auto`.
   - Flexboxes com títulos ou selects dinâmicos devem aplicar `min-w-0` para evitar estouro horizontal.

---

## 3. Motor de Temas Lótus (`js/ui-theme.js` < 200 Linhas)

O sistema de aparência do **Lótus** é persistido no `localStorage` sob a chave exclusiva `lotus_theme`:
1. **Modos de Base Suportados (`mode`):**
   - `dark` (**Escuro** — Padrão): Tons de ardósia noturna e ameixa suave (`#090d16` / `#111827`).
   - `light` (**Claro**): Tons off-white aquecidos e superfícies cinza-areia (`#f8fafc` / `#ffffff`).
   - **Restrição:** O "Modo Foco" está definitivamente descartado.
2. **Seletor de Acentos (`accent`):**
   - **Padrão Oficial:** **Rosa Lótus** (`#f472b6`).
   - **5 Presets Rápidos:** Rosa Lótus (`#f472b6`), Índigo Real (`#6366f1`), Esmeralda (`#10b981`), Âmbar Solar (`#f59e0b`) e Violeta Imperial (`#8b5cf6`).
   - **Seletor Livre:** `<input type="color">` com cálculo automático de variantes de contraste.

---

## 4. Separação de Preocupações (SoC) & Contrato Matemático

1. **Consolidação Matemática em `js/calc.js`:**
   - Single Source of Truth matemático (`computeKitItemsCMV`, `calculateKitMetrics`, `getSavedKitMetrics`, `suggestPriceByTargetMargin`, `computeBatchMRP`).
   - Elimina qualquer possibilidade de dupla soma de `custo_extra` entre Construtor de Kits, Galeria de Kits e Planejador de Lotes.

2. **Isolamento de Camadas e Domínios:**
   - **Estado (`state.js`):** Persistência `localStorage`, estrutura de dados atômica, histórico de compras/baixas e formatadores puros.
   - **Tema (`ui-theme.js`):** Tokens CSS (`--lotus-*`), modos (`dark`/`light`), 5 acentos + picker e SVG dinâmico.
   - **Interface Global (`ui.js`):** Navegação entre abas, badges de estoque e Toasts.
   - **Modais Assíncronos (`modals.js`):** Promise modals para confirmação, prompt e alertas.
   - **Catálogo de Insumos (`catalog-state.js` & `catalog-ui.js`):** CRUD, busca NFD, paginação, ordenação, cards mobile, baixas avulsas e Lista de Compras de faltantes.
   - **Construtor de Kits (`kits-core.js`, `kits-builder.js`, `kits-ui.js`):** BOM snapshot, duplo estoque (saldo pronto vs capacidade), montagem física com alerta de déficit e baixa de kits.
   - **Central Flutuante & Inteligência (`quick-menu.js`, `workbench-intel.js`):** Calculadora Flutuante `Ctrl+K`, Ações/Busca NFD, Faixa de Pulso, Presets de Comissão e Histórico de Custos.
   - **Histórico de Movimentações (`history-state.js`, `history-ui.js`, `history-modals.js`):** Entradas/Compras (custo médio/último), Saídas/Baixas, montagem com prévia de déficit e estorno seguro.
   - **Configurações, Backup & Auto-Update (`config.js`, `backup-io.js`, `updater-client.js`):** Tributação, régua semafórica, diagnóstico, Backup universal (`LOTUS1:` + `.json` v1/v2) e updates Windows/Android.
   - **Bootstrap (`app.js`):** Inicialização, atalhos de teclado e ciclo de vida.

---

## 5. Mapa de Decomposição Modular (< 500 Linhas por Arquivo)

```text
/
├── build.js                    # Validador de limites modulares (<500L), bundle standalone e sync Android/www
├── build-lotus.bat             # CLI rápida Windows (web, portable, exe, apk, all, run)
├── index.html                  # Shell Lótus, Calculadora Cockpit, Catálogo, Kits, Histórico, Ctrl+K e Config
├── css/
│   └── styles.css              # Tokens CSS (--lotus-*), animações, modais e @media print A4
├── js/
│   ├── state.js                # Estado global v1/v2 (itens, kits com saldo pronto, histórico compras/baixas)
│   ├── ui-theme.js             # Motor de Temas (Escuro/Claro), 5 acentos (#f472b6 padrão) e Flor de Lótus SVG
│   ├── ui.js                   # Navegação de abas (Calc, Insumos, Kits, Histórico, Config), badges e Toasts
│   ├── modals.js               # Modais assíncronos baseados em Promise
│   ├── calc.js                 # SSoT matemático de bancada + Calculadora Cockpit com barra de composição
│   ├── sensitivity.js          # Grafo de dependências e motor do Raio-X de Sensibilidade
│   ├── catalog-state.js        # CRUD de Insumos, busca NFD, paginação, ordenação e Lista de Compras WhatsApp
│   ├── catalog-ui.js           # Tabela 100% largura, cards mobile, ações rápidas de estoque e modal
│   ├── kits-core.js            # Snapshot BOM, capacidade produtiva, saldo físico e defasagem
│   ├── kits-builder.js         # Construtor de Fichas Técnicas (BOM) e precificação widescreen
│   ├── kits-ui.js              # Galeria de cards com duplo estoque (prontos vs montáveis) e montagem/baixa
│   ├── history-state.js        # Lógica de compras (entradas), baixas de insumos/kits e estorno seguro
│   ├── history-ui.js           # Interface de Histórico (Entradas vs Saídas)
│   ├── history-modals.js       # Modais operacionais (Nova Compra, Baixa, Montar Kit c/ déficit e Baixar Kit)
│   ├── backup-io.js            # Backup universal (LOTUS1: + JSON v1/v2), segurança e Safety Undo
│   ├── updater-client.js       # Cliente de auto-update via GitHub Releases (Desktop + Android)
│   ├── config.js               # Configurações (tributação, régua semafórica, diagnóstico e backup)
│   ├── quick-menu.js           # Central Flutuante Ctrl+K (Calculadora Flutuante + Ações/Busca NFD)
│   ├── workbench-intel.js      # Faixa de Pulso compacta, Presets de Comissão e Histórico de Custos
│   └── app.js                  # Bootstrap Lótus, atalhos de teclado (Ctrl+K, Ctrl+1..5) e ciclo de vida
├── scripts/
│   ├── create_icon.ps1         # Gerador do ícone Flor de Lótus em tons de rosa (.png / .ico)
│   └── generate_android_icons.ps1 # Gerador dos mipmaps do launcher Android
└── electron/
    ├── main.js                 # Processo principal Desktop Windows e janela nativa Lótus
    ├── preload.js              # Ponte IPC segura (backup e auto-update)
    └── updater.js              # Auto-Update via GitHub Releases (electron-updater)
```

---

## 6. Governança de Ciclo Git, Versionamento Semântico & Releases

1. **Gate Humano Obrigatório:**
   - Ao concluir um ciclo ou conjunto de interações de código (ex: correção de bugs, nova tela ou refatoração), o agente **nunca deve fazer push de forma silenciosa ou automática sem autorização**.
   - O agente deve apresentar um resumo claro das mudanças implementadas, propor a próxima versão SemVer (ex: `1.0.1` ou `1.1.0`) e **perguntar explicitamente ao usuário** se deseja versionar e publicar as alterações no GitHub.

2. **Convenção Semântica de Versão (SemVer):**
   - **PATCH (`1.0.0` $\rightarrow$ `1.0.1`):** Correções de bugs, pequenas melhorias de interface, ajustes cosméticos ou defensivos de CSS/JS.
   - **MINOR (`1.0.1` $\rightarrow$ `1.1.0`):** Novas funcionalidades completas, novas abas, novos relatórios ou expansões do fluxo sem quebrar compatibilidade de dados.
   - **MAJOR (`1.1.0` $\rightarrow$ `2.0.0`):** Reformulações estruturais profundas de arquitetura ou quebra intencional de esquemas de dados.

3. **Checklist Pré-Commit:**
   - Rodar o validador de teto modular: `node build.js`.
   - Atualizar a chave `"version"` no `package.json`.
   - Formatar a mensagem de commit seguindo o padrão convencional: `feat: ... (vX.Y.Z)` ou `fix: ... (vX.Y.Z)`.
   - Gerar a tag correspondente (`git tag -a vX.Y.Z -m "Release vX.Y.Z"`) ao enviar para o GitHub, alimentando a esteira de Releases do Velopack para atualizações automáticas dos clientes.
