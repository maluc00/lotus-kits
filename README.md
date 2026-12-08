# Lótus — Precificação, Estoque, Vendas & CRM (v2.1.0)

Plataforma **offline-first** em Vanilla JavaScript voltada para boutique íntima / sexshop e comércio artesanal: precificação profissional, fichas técnicas com custo congelado (BOM Snapshot), controle físico de estoque, fotos locais offline, registro de vendas multi-item, inteligência comercial no Dashboard e mini-CRM completo com comunicação rápida via WhatsApp e Instagram.

> **Linha de corte do produto:** foco total em margem, estoque, vendas e relacionamento — sem burocracia fiscal (NF-e/NFC-e/SPED) nem frente de caixa/PDV pesado.

---

## ✨ Principais Capacidades (`v2.1.0`)

- **Dashboard Acionável & Inteligência de Vendas:** KPIs de faturamento recebido vs. a receber, lucro líquido real, mix por método de pagamento, gráfico Donut SVG de **Categorias Mais Compradas** (explodindo os kits em suas categorias comerciais), comparativo **Avulsos vs. Kits** (*"De onde vem o dinheiro?"*) e radar de pendências.
- **Precificação Cockpit + Central `Ctrl+K`:** Calculadora de bancada com barra de composição, comparador simultâneo de canais, simulador de desconto máximo, meta de lucro por quantidade e calculadora flutuante instantânea (`Ctrl+K`) com busca NFD global.
- **Portfólio Unificado (Produtos Avulsos & Kits):** Visualização em **Cards**, **Lista** e **Vitrine Visual**, filtro por categoria, ficha técnica congelada (BOM Snapshot), duplo estoque (saldo pronto em prateleira vs. capacidade montável), colagem automática de fotos nos kits e detecção de defasagem de custo.
- **Fotos Offline com Compressão Local (`IndexedDB`):** Armazenamento de fotos de produtos e kits comprimidas localmente via `<canvas>` (WebP/JPEG), lightbox de visualização rápida e inclusão opcional das fotos no arquivo de backup JSON.
- **Estoque, Insumos & Base Sexshop:** Categorias dinâmicas personalizáveis (comerciais e operacionais), autocomplete de distribuidores e catálogo-base opt-in de sexshop, ajuste rápido `+`/`-` com **confirmação em lote** (evitando cliques acidentais), histórico de compras/saídas com estorno seguro e Lista de Compras para WhatsApp.
- **Vendas Multi-Item & Desconto Protegido:** Pedidos misturando Kits e Avulsos sobre o mesmo estoque físico, desconto em **`R$` ou `%`** com presets rápidos e **alerta semafórico em tempo real** contra prejuízo, pagamento simples (`Pago` / `Pendente`, método e datas) e estorno automático.
- **CRM de Clientes & Central de Comunicação:** Classificação **Curva ABC** dupla (Clientes e Produtos por faturamento ou lucro real), LTV bruto e líquido, margem média, categoria favorita, badge de saúde (`Ativo`, `Atenção`, `Reativar`, `Novo`), filtro `A Receber`, **4 roteiros prontos** (*Cobrança*, *Reativação*, *Pós-venda*, *Novidade VIP*) e registro de último contato via WhatsApp, Instagram ou cópia rápida.
- **Backup Universal & Temas:** Exportação/importação via código compacto `LOTUS1:` ou `.json` v1/v2 (com opção de mesclar e incluir fotos), mais alternância de tema **Escuro / Claro** (clique no ícone da Flor de Lótus) e 5 acentos de cor + seletor livre.

---

## 📁 Arquitetura Modular & Governança (`< 500` linhas por arquivo)

Todo o código-fonte segue **100% Vanilla JavaScript**, estado único em memória (`localStorage` + `IndexedDB` para imagens), CSS Tailwind v3 + tokens semânticos `--lotus-*`, **teto estrito de 500 linhas por arquivo** (gatilho de fatiamento em 450 linhas) e zero diálogos nativos (`alert`/`prompt`/`confirm`).

```text
/
├── index.html                      # Shell responsivo Lótus, abas, Cockpit, Ctrl+K e modais
├── manifest.json                   # Manifesto PWA
├── icon.svg / icon.png / icon.ico  # Identidade visual Flor de Lótus
├── build.js                        # Auditor de limite (<500L), sync SemVer, bundle dist/ e sync www/
├── build-lotus.bat                 # Atalhos CLI Windows (web, portable, exe, apk, all, run)
├── css/
│   └── styles.css                  # Tokens semânticos (--lotus-*), animações, modais e @media print A4
├── js/
│   ├── state.js                    # Estado global atômico v1/v2, DEMO_DATA e normalização
│   ├── categories-data.js          # Categorias dinâmicas, fornecedores e biblioteca-base Sexshop
│   ├── categories-ui.js            # Badges dinâmicas, gerenciador de categorias e modal da biblioteca
│   ├── media-store.js              # Banco offline IndexedDB, compressão <canvas> e backup de mídia
│   ├── media-ui.js                 # Thumbnails, Lightbox, colagem de kits e botões de upload/remoção
│   ├── ui-theme.js                 # Motor de temas (Escuro/Claro), 5 acentos (#f472b6) e logo SVG
│   ├── ui.js                       # Navegação Desktop/Mobile, badges globais e Toasts com Undo
│   ├── modals.js                   # Modais assíncronos baseados em Promise (confirmação/formulário)
│   ├── calc.js                     # Single Source of Truth matemático e Calculadora Cockpit
│   ├── calc-tools.js               # Comparador de canais, simulador de desconto e meta de lucro
│   ├── sensitivity.js              # Raio-X de Sensibilidade e cascata de custo em BOMs
│   ├── catalog-state.js            # CRUD de Insumos, busca NFD, lote +/- pendente e Lista WhatsApp
│   ├── catalog-ui.js               # Tabela widescreen, barra de pendências +/-, cards e venda avulsa
│   ├── kits-core.js                # Snapshot BOM, duplo estoque, capacidade produtiva e defasagem
│   ├── kits-builder.js             # Construtor de Fichas Técnicas (BOM) e precificação widescreen
│   ├── kits-ui.js                  # Portfólio unificado (Avulsos & Kits) e alternador de modos
│   ├── kits-views.js               # Visualizações em Lista, Vitrine Visual e Preview Rápido
│   ├── history-state.js            # Compras (custo último/médio), baixas e estorno seguro
│   ├── history-ui.js               # Abas de histórico (Entradas vs Saídas) e resumo filtrado
│   ├── history-modals.js           # Modais operacionais (Compra, Baixa, Montar/Baixar Kit)
│   ├── sales-state.js              # Motor de vendas multi-item, desconto %/R$ e estorno seguro
│   ├── sales-ui.js                 # Listagem de vendas, filtros de pagamento e ações rápidas
│   ├── sales-modal.js              # Modal de pedido multi-item com alerta semafórico de margem
│   ├── clients-state.js            # Motor CRM: métricas, saúde, categoria favorita, ABC e roteiros
│   ├── clients-ui.js               # Carteira CRM, Curva ABC dupla, A Receber e radar Reativação
│   ├── clients-profile.js          # Ficha avançada do cliente, histórico filtrado e Central de Comunicação
│   ├── backup-io.js                # Backup universal (LOTUS1: + JSON v1/v2 + mídia) e mesclagem segura
│   ├── updater-client.js           # Cliente multiplataforma de atualização via GitHub Releases
│   ├── config.js                   # Parâmetros fiscais, régua semafórica, diagnóstico e Zerar Base
│   ├── quick-menu.js               # Central Flutuante Ctrl+K (Calculadora Flutuante + Busca NFD)
│   ├── workbench-intel.js          # Faixa de Pulso, presets de comissão e histórico de custos
│   ├── dashboard-charts.js         # Gráficos SVG (Donut Categorias + Barras Avulsos vs Kits)
│   ├── views-shell.js              # Dashboard acionável inicial e shell de Clientes
│   └── app.js                      # Bootstrap, atalhos (Ctrl+K, Ctrl+1..7, Ctrl+F) e ciclo de vida
├── electron/
│   ├── main.js                     # Processo principal Windows (Electron) e janela nativa
│   ├── preload.js                  # Ponte IPC segura (backup em arquivo e auto-update)
│   └── updater.js                  # Auto-Update Desktop via electron-updater + GitHub Releases
├── scripts/                        # Geradores de ícones PNG/ICO (Windows) e mipmaps (Android)
├── android/                        # Projeto nativo Android (Capacitor)
├── .github/workflows/release.yml   # Esteira CI/CD para gerar .exe e .apk a cada tag v*.*.*
└── AGENTS.md                       # Regras invioláveis de arquitetura e governança do repositório
```

---

## 🚀 Como Executar, Testar e Compilar

### 1. Navegador Web (Uso Direto)
Abra [index.html](index.html) em qualquer navegador moderno (ou use o arquivo único portátil `dist/index_standalone.html` gerado pelo build). Não requer backend nem instalação de banco de dados.

### 2. Auditoria Modular, Build & Suíte de Testes
```bash
node build.js                 # Valida o teto de <500 linhas, sincroniza versão e gera dist/ e www/
node scratch/test-suite.js    # Executa a suíte automatizada (27 blocos funcionais em VM)
```

### 3. Aplicativo Desktop Windows (Electron)
```bash
npm start                     # Inicia o aplicativo Electron localmente
npm run build:exe             # Gera instalador (Lotus_Setup.exe) e portátil (Lotus_Portable.exe) em dist/
```

### 4. Aplicativo Mobile Android (Capacitor)
```bash
npm run sync:android          # Roda build.js e sincroniza www/ com o projeto Android
npm run build:apk             # Compila o APK Android em dist/Lotus.apk
```

---

## 🔄 Atualizações Automáticas & Releases (GitHub Releases)

A cada tag `v*.*.*` enviada ao repositório `maluc00/lotus-kits`, o workflow [release.yml](.github/workflows/release.yml) compila e publica os artefatos de Desktop e Android:

1. **Windows Desktop (`electron-updater`):** [electron/updater.js](electron/updater.js) verifica silenciosamente novas releases no GitHub em segundo plano, baixa a atualização sem travar o uso e aplica ao fechar o app — preservando integralmente os dados locais em `%APPDATA%` (`localStorage` e `IndexedDB`).
2. **Android & Web ([js/updater-client.js](js/updater-client.js)):** consulta a última release em **Configurações → Atualizações**, identifica o artefato adequado da plataforma (`Lotus.apk` no Android, `.exe` no Windows ou release no navegador) e orienta o download direto.
