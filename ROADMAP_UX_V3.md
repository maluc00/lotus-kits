# Roadmap UX v3 — Escala, Clareza & Menos Cliques (Lótus)

> **Status:** Concluído na `v2.2.0` (Fases F0–F5 + Achado #1)  
> **Data:** 2026-12-08  
> **Decisões registradas:** 2026-12-08 (ver §5)  
> **Predecessor:** [`UX_REFACTORING_PLAN.md`](UX_REFACTORING_PLAN.md) (concluído na `v2.0.0` e refinado na `v2.1.0`)  
> **Restrições Invioláveis (`AGENTS.md`):** 100% Vanilla JavaScript + Tailwind CSS v3 + tokens semânticos `--lotus-*`, zero diálogos nativos (`alert`/`prompt`/`confirm`), reatividade cirúrgica no DOM (sem perda de foco) e **teto rígido de 500 linhas por arquivo** (gatilho obrigatório de fatiamento em **450 linhas**).

---

## 1. Diagnóstico (Estado Atual pós-`v2.1.0`)

A revisão do código-fonte revelou que a `v2.0.0` e a `v2.1.0` resolveram bem o ruído visual de botões e abas, mas deixaram gargalos estruturais de **densidade informacional**, **escala com centenas de registros** e **rastreabilidade**.

### 1.1. Dashboard (`js/views-shell.js`, `js/dashboard-charts.js`)
- **Congestionamento e falta de hierarquia:** Quando há vendas registradas, a tela empilha **9 blocos simultâneos** (4 cards KPI + Donut de Categorias + Avulsos vs. Kits + Radar de Pendências + Mix de Pagamentos + Top Clientes + Top Produtos + Movimentações Recentes) e **4 barras de filtros/toggles** (período `7d / 30d / Este mês / Tudo`, escopo `Geral / Avulsos / Kits`, métrica `Faturamento / Lucro / Unidades` e ações no cabeçalho). Não há separação clara entre *o que exige ação agora*, *como o negócio está* e *análises de aprofundamento*.
- **Escopo de período inconsistente:** O seletor de período filtra `Recebido (Pago)`, `Lucro Líquido Real`, gráficos e rankings, mas **A Receber (Pendentes)**, **Radar de Pendências** e **Estoque & Portfólio** ignoram o filtro de período sem nenhuma indicação explícita ao usuário.
- **Ausência de referência comparativa:** Os KPIs mostram valores absolutos sem comparação com o período anterior (ex.: `Δ%` vs. 30 dias anteriores).
- **Desperdício de espaço e link quebrado de intenção:** O bloco **Movimentações Recentes** ocupa um card inteiro para apenas 4 itens e o botão `Ver tudo` (`openDashboardSalesAll`) navega apenas para a sub-aba `Vendas`, apesar de misturar vendas, compras e baixas.
- **Radar misturado:** O `Radar de Pendências` agrupa cobranças pendentes, clientes para reativar, insumos em estoque baixo e kits defasados em uma lista única com cortes arbitrários (`slice(0, 3)` / `slice(0, 4)`), sem agrupamento nem botão contextual para ver a lista completa filtrada de cada tipo.

### 1.2. Clientes / CRM (`js/clients-ui.js`, `js/clients-profile.js`, `js/clients-state.js`)
- **Carteira sem escala:** `renderClientsListBody` renderiza **todos os clientes filtrados** de uma só vez em grade de cards, sem paginação, sem ordenação escolhível (LTV, recência, nome, pendência) e sem modo lista/tabela compacta. Com 300–500+ clientes, a rolagem e a leitura tornam-se inviáveis. `Reativação` e `Curva ABC` também renderizam listas ilimitadas.
- **Ficha do cliente limitada e frágil:** `openClientProfileModal` abre um modal único onde o histórico inteiro fica comprimido em uma caixa `max-h-52`, sem agrupamento por mês, sem busca por item/observação e sem paginação. Além disso, trocar o filtro `Todas | Pagas | Pendentes` chama `openClientProfileModal(..., { keepState: true })`, reconstruindo todo o modal — o que descarta a mensagem que o usuário estiver digitando na Central de Comunicação e volta a rolagem ao topo.
- **Custo computacional O(clientes × vendas):** `computeClientsABC` chama `computeClientMetrics` para cada cliente varrendo todas as vendas (`getClientSales`), além de `_resolveClientFavoriteCategory` fazer buscas lineares (`Array.find`) dentro de loops. Essa rotina roda a cada tecla digitada na busca e duas vezes no `getDashboardData` do Dashboard.

### 1.3. Estoque & Insumos (`js/catalog-ui.js`, `js/catalog-state.js`, `js/workbench-intel.js`)
- **Tabela com lacunas operacionais:** Já possui paginação (10 / 25 / 50), o que é uma boa base, mas a ordenação depende apenas de um `<select>` (sem clique direto nos cabeçalhos de coluna) e faltam colunas essenciais para gestão de centenas de itens: **Estoque Mínimo**, **Valor em Estoque** (`custo × saldo`) e **Marca / Fornecedor**.
- **Ausência de "Ficha do Insumo":** O histórico de um item fica fragmentado — o `Histórico de Custo` abre em modal isolado, enquanto entradas de compra e baixas aparecem apenas na aba `Vendas & Fluxo`, sem filtro por insumo.
- **Falta de trilha de auditoria no saldo:** Confirmar ajustes em lote `+/-` (`confirmPendingStockAdjustments` em `catalog-state.js`) ou editar diretamente o campo `Estoque Físico Atual` em `openInsumoModal` altera o saldo sem gerar registro no histórico de movimentações.

### 1.4. Vendas & Fluxo e Produtos & Kits (`js/sales-ui.js`, `js/history-ui.js`, `js/kits-ui.js`)
- **Listas sem paginação nem filtro de período:** `renderVendasHistory`, entradas/saídas e a grade/lista de `Produtos & Kits` renderizam todos os registros de uma vez e não oferecem filtro de período.
- **Ordenação implícita em vendas:** `renderVendasHistory` exibe `appState.vendas` na ordem do array (inserção) sem ordenação explícita por `data_criacao` decrescente.

---

## 2. Princípios de Design UX v3

1. **Escala Primeiro:** Toda lista operacional deve suportar 500+ registros com fluidez: paginação ou carregamento incremental ("carregar mais"), ordenação previsível, filtros combináveis e contagem explícita (`x–y de N`).
2. **Padrão Mestre-Detalhe (Drawer Lateral):** Trocar modais empilhados e superlotados por lista enxuta à esquerda + **painel lateral deslizante (drawer)** à direita no desktop (`~480–560px`) e tela cheia no mobile, com navegação `Anterior / Próximo` respeitando os filtros ativos.
3. **Hierarquia em 3 Camadas nas Telas Analíticas:** **Ação** (*o que precisa de mim agora*) → **Desempenho** (*como estou no período*) → **Análise** (*por quê*, em seção recolhível).
4. **Escopo Explícito em Todo Número:** Todo indicador deve deixar claro se responde ao **período selecionado** ou se representa o **total em aberto / posição atual**.
5. **Menos Cliques e Memória de Contexto:** Ações frequentes executáveis inline sem abrir modais, busca global `Ctrl+K` saltando direto para a ficha/drawer do registro e persistência das preferências de visualização/filtros.
6. **Preservação das Regras v2:** Manter **1 CTA primário** por tela (`.lotus-btn-primary`), **abas `underline`** para troca de contexto vs. **pílulas** para filtros rápidos, e no máximo **2 ações diretas + menu `⋯`** por card ou linha.

---

## 3. Roadmap Faseado de Implementação

```mermaid
flowchart LR
    F0["F0: Fundações de Escala"] --> F1["F1: Dashboard Desafogado"]
    F0 --> F2["F2: Clientes em Escala"]
    F0 --> F3["F3: Estoque & Insumos"]
    F2 --> F4["F4: Vendas & Portfólio"]
    F3 --> F4
    F4 --> F5["F5: Navegação Global & Atalhos"]
```

### Fase 0 — Fundações de Escala & Higiene Modular
- **Versão sugerida:** `v2.1.1` (PATCH) ou integrada à abertura da `v2.2.0`
- **Objetivo:** Preparar a arquitetura para listas grandes, drawers e auditoria antes de adicionar novas telas, mantendo todos os módulos com folga abaixo do gatilho de 450 linhas.
- **Entregáveis:**
  1. **Fatiamento preventivo de módulos próximos a 450 linhas:**
     - `js/catalog-ui.js` (428L) → extrair `openInsumoModal`, `openNewProdutoAvulsoModal` e `confirmDeleteItem` para `js/catalog-modals.js`.
     - Avaliar e fatiar preventivamente conforme demanda das fases: `js/backup-io.js` (445L), `js/kits-builder.js` (434L), `js/state.js` (427L), `js/catalog-state.js` (418L), `js/quick-menu.js` (412L), `js/clients-state.js` (410L) e `js/history-modals.js` (405L), atualizando `build.js`, a ordem de `<script>` em `index.html` e o mapa do `AGENTS.md` §5.
  2. **Novo módulo `js/ui-list.js` (< 250 linhas):**
     - `buildLotusPager(...)`: componente único de paginação reutilizável.
     - Helpers de cabeçalho de tabela ordenável (ícone de direção + estado).
     - Casca de **Drawer Lateral** (`openLotusDrawer` / `closeLotusDrawer`) com fechamento via `Esc`, trap de foco básico e rolagem independente do fundo.
     - Helper `debounce(fn, 150)` para buscas responsivas.
  3. **Índice de métricas de clientes em passada única:** `buildClientsMetricsIndex(vendasList)` com cache invalidado automaticamente em `saveState()`, consumido por `Clientes` e `Dashboard`.
  4. **Regra única de estoque baixo:** Centralizar `isLowStock(item)` (substituindo as 12 ocorrências duplicadas em `catalog-state.js`, `catalog-ui.js`, `kits-ui.js`, `kits-views.js`, `ui.js`, `views-shell.js` e `workbench-intel.js`).
  5. **Preferências de UI persistidas (`lotus_ui_prefs` no `localStorage`):** Salvar sub-aba ativa, filtros, `pageSize`, modo de visão e coluna/direção de ordenação.
- **Arquivos prováveis:** `js/ui-list.js` (novo), `js/catalog-modals.js` (novo), `js/catalog-ui.js`, `js/catalog-state.js`, `js/clients-state.js`, `js/state.js`, `css/styles.css`, `index.html`, `build.js`, `AGENTS.md`.
- **Critérios de aceite:** `node build.js` aprovado com todos os arquivos ≤ 450 linhas; suíte de testes passando sem regressão de comportamento.

---

### Fase 1 — Dashboard Desafogado
- **Versão sugerida:** `v2.2.0` (MINOR)
- **Objetivo:** Reduzir a densidade visual acima da dobra, explicitar o escopo temporal de cada número e organizar pendências em ações de 1 clique.
- **Entregáveis:**
  1. **Cabeçalho claro:** Seletor de período (`7d | 30d | Este mês | Tudo`) acompanhado do rótulo de referência (`comparado a: período anterior`), mantendo `Nova Venda` como único CTA primário + ações secundárias neutras.
  2. **4 KPIs alinhados e com escopo explícito:**
     - **Faturado** no período *(decidido)*: valor faturado com `Δ%` vs. período anterior e subtítulo `Recebido: R$ X` + contagem de vendas.
     - **Lucro Líquido Real** no período (margem média e `Δ%`).
     - **Ticket Médio** e quantidade de pedidos no período.
     - **A Receber** com selo explícito **`Total em aberto`** (sinalizando que independe do período).
     - *Nota:* Mover o indicador `Capital em Estoque` para o rodapé de `Estoque & Insumos` e/ou para o grupo de Estoque dentro do Radar.
  3. **Ordem de blocos e Bloco 1 — "Precisa de você" (Radar agrupado em largura total):**
     - Hierarquia na tela: **Radar** → **Desempenho** (`Top Produtos | Top Clientes`) → **Atividade Recente** → **Análises** (recolhível).
     - Separado em **4 grupos com contador**: `Cobranças`, `Reativar`, `Estoque baixo` e `Kits defasados`.
     - Cada grupo exibe até 3 itens prioritários + botão `Ver todos (N)` com deep-link já filtrado na aba de destino. Grupos com `0` pendências ficam ocultos.
  4. **Bloco 2 — Desempenho:** `Top Produtos & Kits` | `Top Clientes` do período lado a lado, ambos ordenados pelo critério padrão global **Lucro Real**.
  5. **Bloco 3 — "Atividade Recente (compacta)":**
     - Manter fora do acordeão de Análises (sempre visível), posicionado ao lado de ou abaixo de **Desempenho** (no mobile: após os Tops e antes de Análises).
     - Exibir as **últimas 10 movimentações** (vendas, compras, baixas/montagens) em formato compacto de **1 linha por item** (ícone/tipo, descrição truncada, data curta e valor), dentro de card com altura limitada e rolagem interna.
     - O link `Ver tudo` deve abrir `Vendas & Fluxo` na sub-aba correspondente ao tipo selecionado (ou em `Vendas` com indicação clara).
  6. **Bloco 4 — "Análises" recolhível:** Acordeão fechado por padrão (estado persistido em `lotus_ui_prefs`) contendo `Categorias Mais Compradas`, `Avulsos vs. Kits` e `Mix por Método de Pagamento`.
  7. **Mobile & Empty State:** KPIs em grade `2×2` compacta → Radar → Tops → Atividade Recente → Análises recolhidas; estado sem vendas preserva o painel guiado `Primeiros Passos`.
- **Arquivos prováveis:** `js/views-shell.js`, `js/dashboard-charts.js`, `js/sales-state.js`, `css/styles.css`.
- **Critérios de aceite:** Máximo de **5 blocos visíveis** acima da dobra em `1366×768`; todo número declara período ou "total em aberto"; `Atividade Recente` com 10 itens cabe em **≤ ~320px de altura**; clique em `Ver todos` de cada grupo do Radar abre a aba de destino já filtrada.

---

### Fase 2 — Clientes (CRM) em Escala
- **Versão sugerida:** `v2.3.0` (MINOR)
- **Objetivo:** Tornar a carteira rápida e navegável com 500+ clientes e transformar a ficha em uma ferramenta de atendimento contínuo.
- **Entregáveis:**
  1. **Alternador `Lista (tabela) | Cards`:** Modo `Lista` torna-se o padrão automaticamente quando houver **> 24 clientes** (respeitando preferência manual em `lotus_ui_prefs`).
  2. **Tabela da Carteira:** Colunas `Nome (+ tags)`, `Classe ABC`, `Saúde`, `Última Compra (dias)`, `Pedidos`, `LTV Bruto`, `Lucro`, `A Receber` e `Ações` (`Vender`, `WhatsApp`, `⋯`). Cabeçalhos ordenáveis e paginação `25 / 50 / 100` (padrão `25`).
  3. **Toolbar única de filtros:** Busca com debounce (`150ms`) + chips de `Classe (A/B/C)` e `Saúde (Ativo/Atenção/Reativar/Novo)` + `A Receber` + selects de `Origem`, `Tag` e `Cidade`, botão `Limpar filtros` e contador `N clientes`.
  4. **Ficha do Cliente em Drawer Lateral** *(recomendação provisória; validar protótipo com o usuário antes de replicar na Fase 3)*:
     - Cabeçalho fixo com navegação `← Anterior | Próximo →` percorrendo a lista filtrada atual (ideal para trabalhar a fila de reativação sem fechar o painel).
     - Abas internas: `Resumo` (KPIs, notas, itens favoritos) | `Pedidos` | `Mensagens` (roteiros WhatsApp/Instagram preservando rascunho) | `Dados` (edição inline).
     - Aba `Pedidos`: linha do tempo agrupada por mês (subtotal e lucro do mês), filtros `Todos | Pagos | Pendentes` + período (`12 meses | Tudo`), busca por item, `carregar mais (+20)` e ação `Marcar Pago` atualizando cirurgicamente apenas a linha afetada (sem perder texto digitado na aba `Mensagens`).
  5. **Reativação como fila de trabalho & Curva ABC padronizada:**
     - Fila de reativação paginada (`25 / 50 / 100`), ordenada por classe e dias sem comprar, com botão `Contatado` (`recordClientContact`) e toggle para ocultar clientes contatados nos últimos *N* dias.
     - `Curva ABC`: critério padrão **Lucro Real** unificado em todas as telas (`Dashboard`, `Carteira`, `Ficha`, `Curva ABC`), mantendo o toggle `Faturamento` apenas dentro da sub-aba `Curva ABC` sem alterar o selo de classe exibido nas demais telas; exibir Top 20 + busca + `Ver todos`.
- **Arquivos prováveis:** `js/clients-ui.js`, `js/clients-profile.js`, `js/clients-state.js`, `js/ui-list.js`, `css/styles.css`.
- **Critérios de aceite:** Digitar na busca com **500 clientes e 5.000 vendas** não causa travamento perceptível; filtros na aba `Pedidos` da ficha não recriam o drawer nem apagam rascunho de mensagem.

---

### Fase 3 — Estoque & Insumos em Escala & Auditoria
- **Versão sugerida:** `v2.4.0` (MINOR)
- **Objetivo:** Suportar 1.000+ insumos com leitura tabular densa, ficha completa com kardex e rastreabilidade total de saldo.
- **Entregáveis:**
  1. **Tabela evoluída:** Cabeçalho fixo (`sticky`), ordenação direta nas colunas (substituindo o `<select>` de ordenação), novas colunas `Mín.`, `Valor em Estoque` e `Fornecedor`, densidade compacta, paginação `25 / 50 / 100` (padrão `25`, substituindo os atuais `10 / 25 / 50`), botões primeira/última página e salto de página (`pageSize` persistido).
  2. **Filtros ampliados:** `Categoria`, `Avulsos`, `Crítico`, `Sem uso em kits` e `Fornecedor`.
  3. **Ficha do Insumo em Drawer (clique no nome):**
     - `Resumo`: saldo atual, mínimo, custo atual e médio, valor em estoque, kits que utilizam este insumo (com atalhos para o portfólio) e última compra/fornecedor.
     - `Movimentações (Kardex)`: linha do tempo unificada de compras, baixas, vendas avulsas, consumo em montagens e ajustes manuais, exibindo saldo corrente, filtro por período e `carregar mais (+20)`.
     - `Histórico de Custo`: incorpora o modal atual de histórico de custos com minigráfico SVG de evolução e `carregar mais (+20)`.
     - Ações rápidas no topo/rodapé do drawer: `Nova Compra deste item`, `Baixa Manual`, `Adicionar à Lista de Compras`.
  4. **Trilha de auditoria de estoque:** Ajustes `+/-` confirmados em lote passam a gravar registros do tipo `ajuste` no histórico; no modal de edição do insumo, o campo `Estoque Físico Atual` torna-se somente leitura com ação explícita `Ajustar saldo` (motivo obrigatório).
  5. **Ações em lote (checkboxes):** Selecionar múltiplos itens para alterar categoria em massa, enviar à Lista de Compras ou exportar CSV da seleção.
- **Arquivos prováveis:** `js/catalog-ui.js`, `js/catalog-modals.js`, `js/catalog-state.js`, `js/history-state.js`, `js/workbench-intel.js`, `js/ui-list.js`.
- **Critérios de aceite:** Navegação fluida com **1.000 insumos**; todo saldo atual de um item pode ser reconciliado item a item no seu Kardex.

---

### Fase 4 — Vendas & Fluxo e Produtos & Kits em Escala
- **Versão sugerida:** `v2.5.0` (MINOR)
- **Objetivo:** Levar o mesmo padrão de período, paginação e ordenação para `Vendas & Fluxo` e `Produtos & Kits`.
- **Entregáveis:**
  1. **Vendas & Fluxo:** Filtro de período (mesmas pílulas do Dashboard + intervalo personalizado), ordenação explícita por `data_criacao` decrescente, agrupamento por dia com subtotal diário, modo linha compacta e **`carregar mais (+20)`** nas linhas do tempo de `Vendas`, `Compras & Entradas` e `Baixas & Montagens`.
  2. **Deep-links contextualizados:** Links vindos do Dashboard (`Recebido`, `A Receber`, `Ver todos`) preservam o período selecionado ao abrir `Vendas & Fluxo`.
  3. **Produtos & Kits:** Paginação `25 / 50 / 100` (padrão `25`) nos modos `Cards`, `Vitrine Visual` e `Lista` (com colunas ordenáveis no modo Lista).
- **Arquivos prováveis:** `js/sales-ui.js`, `js/history-ui.js`, `js/kits-ui.js`, `js/kits-views.js`, `js/views-shell.js`.
- **Critérios de aceite:** Linhas do tempo de vendas, compras e baixas operam com `carregar mais (+20)`, Portfólio pagina em `25 / 50 / 100` e ambos respeitam deep-links de período vindos do Dashboard.

---

### Fase 5 — Navegação Global, Mobile & Menos Cliques
- **Versão sugerida:** `v2.6.0` (MINOR)
- **Objetivo:** Encurtar caminhos frequentes via teclado, busca global e ergonomia mobile alinhada ao `AGENTS.md`.
- **Entregáveis:**
  1. **Central `Ctrl+K` com deep-link para Drawers:** Busca global unificada em `Clientes`, `Insumos`, `Produtos & Kits` e `Vendas` abrindo diretamente o drawer de detalhe correspondente em 1 clique/Enter.
  2. **FAB Mobile de Ação Rápida (`+`):** Transformar o FAB atual (que abre apenas a calculadora) em um *action sheet* rápido com `Nova Venda`, `Nova Compra`, `Novo Cliente` e `Calculadora`, conforme previsto no `AGENTS.md` §7.
  3. **Alinhamento da Sidebar Desktop e atalhos `Ctrl+1..7`:** Reordenar a sidebar para o alvo oficial do `AGENTS.md` §7 (`Dashboard`, `Vendas & Fluxo`, `Produtos & Kits`, `Estoque & Insumos`, `Clientes`, `Calculadora` + `Configurações` no rodapé) e atualizar os atalhos `Ctrl+1..7`.
- **Arquivos prováveis:** `index.html`, `js/quick-menu.js`, `js/app.js`, `js/ui.js`.
- **Critérios de aceite:** `Ctrl+K` abre diretamente a ficha de um cliente/insumo em no máximo 2 interações; menu mobile e sidebar desktop refletem a ordem oficial do `AGENTS.md` §7.

---

## 4. Achados da Revisão (Backlog de Bugs, Riscos & Melhorias)

> *Nota:* A inspeção visual automatizada via navegador não pôde ser executada nesta sessão por indisponibilidade do Chrome DevTools MCP (`DevToolsActivePort` ausente); todos os achados abaixo foram verificados diretamente no código-fonte.

| # | Tipo | Severidade | Onde | Descrição | Sugestão |
| :---: | :--- | :---: | :--- | :--- | :--- |
| 1 | Risco | **Alta** | `index.html`, `build.js`, `vendor/` | **[RESOLVIDO na `v2.2.0`]** `vendor/tailwindcss-3.4.17.js` e `vendor/lucide-0.511.0.min.js` vendorizados localmente, Google Fonts removido e ambos os bundles embutidos no `dist/index_standalone.html` e copiados para `www/` e `android/`. | Fixar versões exatas e vendorizar/embutir CSS compilado + bundle local do Lucide no `dist/` e `www/`. |
| 2 | Bug | **Média** | `js/clients-profile.js` L122–125, L214 | Trocar o filtro do histórico (`Todas \| Pagas \| Pendentes`) chama `openClientProfileModal(..., { keepState: true })`, reconstruindo o DOM inteiro do modal: o texto digitado no `<textarea id="client-comm-message">` é perdido e a rolagem volta ao topo. | Atualizar apenas a lista `#client-history-list` e os botões de filtro no DOM (reatividade cirúrgica). |
| 3 | Bug | **Média** | `js/views-shell.js` L117–123 | O botão `WhatsApp` no Radar de clientes inativos do Dashboard não chama `recordClientContact(id, 'WhatsApp')`, ao contrário da aba Clientes (`clients-ui.js`). O contato não é registrado e o cliente continua no topo da fila de reativação. | Adicionar `onclick="recordClientContact('${r.client.id}', 'WhatsApp')"` no link do Radar (e atualizar a view). |
| 4 | UX | **Média** | `js/views-shell.js` L54–55, `js/clients-ui.js` L11, `js/clients-profile.js` L135 | A classe ABC exibida diverge entre telas: o Dashboard calcula por `'lucro'`, enquanto Clientes e Ficha usam a variável `clientsAbcCriterio` (padrão `'faturamento'`). Um mesmo cliente pode ser `Classe A` no Dashboard e `Classe B` na Carteira. | **Decidido:** padrão global **Lucro Real** (Fase 2). |
| 5 | Risco | **Média** | `js/catalog-state.js` L214–230, `js/catalog-ui.js` L281, L333 | Ajustes `+/-` confirmados em lote e edições diretas de `Estoque Físico Atual` no modal alteram o saldo sem registrar movimentação no histórico, impedindo auditoria de divergências. | Gravar entradas tipo `ajuste` (com delta, saldo anterior/posterior e motivo) em `historico_baixas` ou log unificado. |
| 6 | Bug | **Baixa** | 12 locais (`catalog-state.js`, `catalog-ui.js`, `kits-ui.js`, `kits-views.js`, `ui.js`, `views-shell.js`, `workbench-intel.js`) | A verificação duplicada `estoque_atual <= (estoque_minimo ?? 5)` marca itens com `estoque_minimo = 0` e `estoque_atual = 0` como "estoque baixo/crítico". | Centralizar `isLowStock(item)` (Fase 0) e tratar `estoque_minimo <= 0` como alerta desativado (ou regra explícita). |
| 7 | Perf | **Média** | `js/clients-state.js` L133–171, L286–293; `js/views-shell.js` L54–55 | `computeClientsABC` executa `computeClientMetrics` para cada cliente em `O(clientes × vendas)`, com `Array.find` interno em `_resolveClientFavoriteCategory`, rodando a cada tecla na busca e duas vezes no Dashboard. | Pré-indexar vendas por cliente em passada única (`buildClientsMetricsIndex`) com cache invalidado em `saveState()`. |
| 8 | UX | **Média** | `js/views-shell.js` L43–52, L155–160, L234 | No Dashboard, `A Receber`, `Radar` e `Estoque & Portfólio` ignoram o filtro de período sem aviso; além disso, `Movimentações Recentes` mistura vendas, compras e baixas, mas `Ver tudo` abre apenas `Vendas`. | Declarar escopo em cada card; manter Movimentações compacta com 10 itens e corrigir o destino do `Ver tudo` (Fase 1). |
| 9 | UX | **Baixa** | `js/clients-profile.js` L216, L235 | A Ficha do Cliente exibe dois botões `.lotus-btn-primary` simultaneamente (`Enviar WhatsApp` e `+ Nova Venda`), quebrando a regra de 1 CTA primário. | Manter apenas 1 CTA primário por contexto/aba do drawer (ex.: `+ Nova Venda` no rodapé/Resumo e `Enviar WhatsApp` na aba Mensagens). |
| 10 | UX | **Baixa** | `js/clients-profile.js` L200 | O botão de fechar (`×`) da Ficha do Cliente usa `hover:text-white`, perdendo contraste/sumindo ao passar o mouse no **Tema Claro**. | Substituir por `hover:text-slate-900 dark:hover:text-white`. |
| 11 | Perf/UX | **Média** | `js/sales-ui.js` L53, `js/history-ui.js`, `js/kits-ui.js`, `js/clients-ui.js` | Vendas, Compras/Baixas, Kits, Carteira, Reativação e Curva ABC não possuem paginação; além disso, `renderVendasHistory` não ordena vendas explicitamente por data. | Ordenar vendas por `data_criacao` desc e aplicar paginação/carregamento incremental (Fases 2 e 4). |
| 12 | Gov | **Média** | `js/backup-io.js` (445L), `kits-builder.js` (434L), `catalog-ui.js` (428L), `state.js` (427L), `catalog-state.js` (418L), `quick-menu.js` (412L), `clients-state.js` (410L), `history-modals.js` (405L) | 8 arquivos operam entre 405 e 445 linhas (`backup-io.js` a apenas 5 linhas do gatilho obrigatório de 450L do `AGENTS.md`). | Executar fatiamento preventivo na Fase 0 antes de novas features. |
| 13 | Doc | **Baixa** | `UX_REFACTORING_PLAN.md` L3 | Cabeçalho ainda indica status anterior à `v2.0.0` ("não comitadas / `origin/main` em `v1.2.0`"), embora já tenha sido concluído e sucedido. | Atualizar status no `UX_REFACTORING_PLAN.md` apontando para este roadmap. |
| 14 | UX | **Baixa** | `index.html` L33–38, L269; `js/app.js` L47–54 | No mobile, o FAB abre apenas a Calculadora (o `AGENTS.md` §7 prevê `+` de ação rápida); no desktop, a ordem da sidebar (`Dashboard, Calculadora, Vendas...`) diverge do alvo em `AGENTS.md` §7 (`Dashboard, Vendas, Produtos, Estoque, Clientes, Calculadora`). | Alinhar FAB e ordem da sidebar + atalhos `Ctrl+1..7` na Fase 5. |
| 15 | UX | **Baixa** | `js/ui.js` L24–27, `js/catalog-state.js` | Ajustes pendentes `+/-` no estoque emitem toast ao trocar de aba, mas fechar ou recarregar o aplicativo descarta essas alterações silenciosamente. | Persistir rascunho em `sessionStorage`/`localStorage` ou alertar antes de descarregar. |

---

## 5. Decisões Registradas (2026-12-08)

Alinhamento definido com o usuário para orientar a execução das Fases 0 a 5:

1. **KPI Principal do Dashboard (Fase 1):** ✅ **Faturado no período** (com `Δ%` vs. período anterior e `Recebido: R$ X` no subtítulo).
2. **Formato das Fichas — Drawer vs. Página Dedicada (Fases 2 e 3):** 🟡 **Recomendação provisória: Drawer Lateral** à direita no desktop (`~480–560px`) + tela cheia no mobile *(usuário sem preferência; validar protótipo na Fase 2 antes de replicar na Fase 3)*. Mantém a lista filtrada visível e permite navegar `Anterior / Próximo` sem perder o contexto.
3. **Padrão de Listas Longas (Fases 2, 3 e 4):** ✅ **Paginação `25 / 50 / 100`** (padrão `25`) nas tabelas/portfólio e **`carregar mais (+20)`** nas linhas do tempo (pedidos do cliente, kardex, histórico de custo e Vendas & Fluxo).
4. **Bloco "Movimentações Recentes" no Dashboard (Fase 1):** ✅ **Manter**, em formato compacto exibindo as **últimas 10** movimentações para conferência rápida.
5. **Critério Único para Curva ABC (Fase 2 / Achado #4):** ✅ **Lucro Real** como padrão global em todas as telas (`Dashboard`, `Carteira`, `Ficha` e `Curva ABC`).

---

## 6. Checklist de Validação por Fase

Ao concluir cada fase (`F0` a `F5`), validar obrigatoriamente antes de versionar:

- [ ] **Governança Modular:** `node build.js` sem erros, com todos os arquivos respeitando o teto de 500 linhas (e gatilho de fatiamento em 450 linhas).
- [ ] **Build & Testes Automatizados:** Executar `build-lotus.bat web` (inclui `node build.js`, bundle `dist/index_standalone.html` e suíte `scratch/test-suite.js`).
- [ ] **Conferência Visual Multi-Tema & Responsiva:** Validar **Tema Escuro**, **Tema Claro** e **Viewport Mobile (`375px` / `390px`)** nas telas alteradas e nos drawers/menus `⋯`.
- [ ] **Teste de Carga Sintética (Fases 0, 2, 3 e 4):** Validar fluidez de busca, ordenação e renderização com massa sintética de **500 clientes**, **5.000 vendas** e **1.000 insumos**.
- [ ] **Gate Humano (`AGENTS.md` §6):** Apresentar resumo, propor bump SemVer e aguardar autorização explícita antes de commitar ou publicar tag no GitHub.

---

## 7. Extensão Paralela — Calculadora Renovada

A evolução dedicada da **Calculadora de Bancada** (arquitetura em 2 camadas `Simples | Avançado` dividida nas Frentes 1, 2 e 3) está documentada em [`ROADMAP_CALCULADORA.md`](ROADMAP_CALCULADORA.md).
