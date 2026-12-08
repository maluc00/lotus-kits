# Roadmap da Calculadora — Sistema Lótus

> **Status:** Frentes 1, 2 e 3 implementadas (pós-`v2.1.0` / alinhada ao UX v3)  
> **Data:** 2026-12-08  
> **Princípio Central:** **Complexa no fundo, leve na superfície.** A calculadora padrão deve resolver 90% das decisões em segundos sem parecer um "painel de avião", mantendo profundidade analítica sob demanda por meio da chave **`Simples | Avançado`**.  
> **Restrições (`AGENTS.md`):** 100% Vanilla JS, Tailwind CSS v3 local (`vendor/`), tokens semânticos `--lotus-*`, reatividade cirúrgica no DOM (sem perder foco), zero diálogos nativos e teto de 500 linhas por arquivo (gatilho em 450L).

---

## 1. Arquitetura em 2 Camadas

1. **Modo Simples *(Padrão ao abrir)*:**
   - **Topo limpo (1 linha):** seletor para simulação livre ou carga de qualquer **Produto Avulso / Kit** + chave **`Simples | Avançado`** (persistida em `lotus_ui_prefs`) + botão `Limpar`.
   - **Card de Entradas:** apenas os campos essenciais (CMV, Preço ou Meta, Imposto, Canal/Comissão) + custo extra/embalagem recolhível + 1 CTA primário contextual (*Aplicar preço no item/kit* ou *Criar Kit*).
   - **Card de Resultado:** KPI protagonista (Margem ou Preço Sugerido), Semáforo, Lucro Líquido, faixa comparativa **Atual → Simulado** (quando há item/kit carregado), barra visual de composição, **DRE Unitário enxuto**, **Ponto de Equilíbrio (Break-even)** e arredondamento psicológico.
2. **Modo Avançado *(Ativado pela chave)*:**
   - Exibe abaixo dos cards principais 1 painel unificado com abas `underline` (apenas uma ferramenta visível por vez) para análises estratégicas sem poluir a operação diária.

---

## 2. Frentes de Evolução

### Frente 1 — Modo Simples Renovado & Integração *(Implementada)*
- **Separação Modular:**
  - `js/calc.js`: Motor SSoT matemático puro (sem DOM) com `suggestPriceByTargetMargin`, `suggestPriceByTargetProfit`, `suggestPriceByMarkup`, `computeBreakEvenPrice` e `roundPsychologicalPrice`.
  - `js/calc-ui.js`: Controlador do Cockpit (carga de contexto, round-trip, custo extra expansível, 4 modos, DRE unitário e chave `Simples | Avançado`).
  - `js/calc-tools.js`: Simuladores avançados com atualização cirúrgica no DOM.
- **Integração Real com Portfólio (Round-Trip):**
  - Seletor unificado para carregar **Kits** e **Produtos Avulsos** direto no Cockpit + atalho *Simular na Calc* também para Kits no Portfólio.
  - Comparativo **Atual → Simulado** (`Δ Preço`, `Δ Lucro/un`, `Δ Margem`) e botão **Aplicar preço** com reversão via *Desfazer* no Toast.
- **4 Modos de Precificação:**
  - *Descobrir Margem* (a partir do preço praticado).
  - *Formar Preço* por **Margem Alvo (%)**, **Lucro Alvo (R$)** ou **Markup (x)**.
- **Custo Extra / Embalagem Expansível:**
  - Suporte nativo a `custoExtra` (sacola, fita, mão de obra) recolhido por padrão para manter a tela leve, abrindo automaticamente ao carregar Kits que possuem `custo_extra > 0`.
- **Clareza Financeira & Paridade `Ctrl+K`:**
  - DRE Unitário visual (Preço, CMV, Extra, Imposto, Comissão e Lucro) + Break-even visível + botões *Limpar*, *Copiar Preço* e *Copiar Resumo*.
  - Transferência da Calculadora Flutuante (`Ctrl+K`) para o Cockpit preservando o item/kit carregado.

---

### Frente 2 — Canais Reais & Modo Avançado *(Implementada)*
- **Canais & Taxas Configuráveis (`% + taxa fixa R$`):** (`js/calc-channels.js`)
  - Substituiu os presets engessados por canais editáveis em `appState.config.canais_venda` (com suporte a percentual/fixo + tarifa fixa adicional `R$` por pedido) e `parcelamento_taxas` (`1x–12x`).
  - Compartilhados entre **Calculadora**, **Construtor de Kits**, **Nova Venda** e gerenciáveis em **Configurações** ou direto na Calculadora.
- **4 Abas `underline` no Modo Avançado:** (`js/calc-tools.js` + `js/calc-advanced.js`)
  1. **`Canais & Parcelas`:** Matriz em dupla visão (*Mesmo Preço* vs. *Mesma Margem — Quanto cobrar em cada canal*) + Simulador de parcelamento `1x–12x` (*Lojista absorve* vs. *Repassar ao cliente*).
  2. **`Descontos & Combos`:** Simulador de desconto em `%` ou `R$` com régua visual de 3 zonas (`Saudável → Crítica → Break-even`) + tabela de **Atacado (1/3/5/10 un)** e **Combos (Leve X Pague Y)** com botão *Copiar oferta WhatsApp*.
  3. **`Meta & Estoque`:** Meta de lucro (`R$`) cruzada com o **estoque físico ou capacidade de montagem** do item/kit carregado, exibindo déficit e investimento necessário em CMV.
  4. **`Comparar (A vs. B)`:** Botão *Fixar Cenário A* para comparação lado a lado ao vivo com a simulação atual (`Δ Preço`, `Δ Lucro`, `Δ Margem p.p.`).

---

### Frente 3 — Estratégico & Ideias Futuras *(Implementada)*
- **Sandbox de Kit Rápido (`Montar Kit (Sandbox)`):** (`js/calc-strategy.js`)
  - Composição temporária de CMV diretamente na Calculadora somando insumos do estoque e atalho `+ Embalagem Padrão` (categorias operacionais), sincronizando o custo direto em tempo real com o Cockpit e convertendo em Kit Comercial preenchido no Construtor com 1 clique.
- **Auditoria & Reajuste em Massa do Portfólio (`Auditoria & Reajuste`):** (`js/calc-strategy.js`)
  - Listagem unificada de **Produtos Avulsos & Kits** ordenada por menor margem, com filtros rápidos (*Críticos / Atenção*, *Só Críticos*, *Defasados*, *Todos*) e busca NFD.
  - Simulação de reajuste em 3 estratégias (*Percentual %*, *Trazer p/ margem mínima %*, *Sincronizar kits defasados preservando margem*) + opção *Final ,90*, confirmação em modal assíncrono e **Desfazer em lote** pelo Toast.

---

## 3. Decisões Editoriais (O que foi cortado intencionalmente)
- **Sem histórico persistente de 20 simulações:** o comparador *A vs. B* somado ao carregamento direto de itens/kits reais resolve com menos ruído visual e menos estado.
- **Sem sliders numéricos redundantes:** inputs com atualização instantânea, presets rápidos e arredondamento `,90 / ,99 / ,00` oferecem mais precisão tanto no desktop quanto no mobile.
- **Zero burocracia fiscal/PDV (`AGENTS.md` §1.2):** manter foco estrito em precificação prática (sem simulações tributárias complexas de NF-e/SPED ou cálculo de frete por transportadora).
