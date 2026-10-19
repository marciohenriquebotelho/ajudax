Crie o protótipo navegável do **Ajudax**, um sistema web de chamados (helpdesk) para empresas de software. Todo o texto da interface em **português do Brasil**.

## Contexto

O Ajudax tem dois públicos com necessidades diferentes:

- **Equipe interna** da empresa de software (atendentes, supervisores, administradores). Usam o sistema o dia inteiro, em desktop. Nível técnico médio a alto. Precisam de informação densa, leitura rápida e poucas cliques: o que está atribuído a mim, o que vai vencer, o que está na fila.
- **Solicitantes**: funcionários dos clientes (clínicas, lojas, prefeituras) que abrem chamados sobre o sistema que usam. Nível técnico baixo, acesso esporádico, muitas vezes pelo celular. Precisam de uma interface simples, com poucos campos e status fáceis de entender.

Conceito central em todas as telas: **prazo de SLA**. Cada chamado mostra uma etiqueta de situação: **No prazo** (verde), **Próximo do vencimento** (âmbar), **Vencido** (vermelho), **Pausado** (cinza, quando aguarda o cliente ou um terceiro) e **Encerrado** (neutro).

Dados de exemplo para usar nas telas: protocolo "HD-10482"; empresa "Sua Software House"; clientes "Clínica Vida", "Prefeitura de Santa Rita", "Loja Ponto Certo"; produtos "Sistema Clínica", "Gestão Pública", "PDV Varejo"; categorias "Chamado simples (24h)", "Melhoria complexa (7 dias)", "Modificação de estrutura (30 dias)"; setores "Suporte", "Desenvolvimento", "Implantação"; status "Novo", "Em atendimento", "Aguardando cliente", "Aguardando terceiro", "Resolvido", "Fechado", "Cancelado".

## Telas a prototipar

### Acesso

**1. Login** (único para todos os perfis)
- Logo Ajudax, campos e-mail e senha, link "Esqueci minha senha", botão "Entrar".
- Painel lateral discreto com a marca (só no desktop).

**2. Recuperar senha**
- Campo e-mail e botão "Enviar link". Mensagem de confirmação após o envio.

### Portal do solicitante (mobile-first)

**3. Meus chamados**
- Cabeçalho com nome do cliente e menu do usuário; botão primário "Abrir chamado".
- Filtro por status em abas: Abertos / Resolvidos / Todos.
- Lista em cards: protocolo, assunto, produto, status (etiqueta colorida), data da última atualização, indicador "Nova resposta".
- Variação para o **gerente do cliente**: mesma lista com coluna "Aberto por" e filtro por solicitante.

**4. Abrir chamado**
- Formulário curto: Produto (só os contratados), Categoria, Prioridade (lista cadastrada pela empresa; exemplo: Urgente, Alta, Média, Baixa), Assunto, Descrição (texto longo), Anexos (arrastar e soltar, com lista de arquivos).
- Botão "Enviar chamado". Tela de sucesso mostrando o protocolo em destaque.

**5. Detalhe do chamado (portal)**
- Topo: protocolo, assunto, status, produto, categoria, data de abertura.
- Conversa em linha do tempo: mensagens do solicitante e da equipe (com nome do atendente), anexos inline.
- Caixa de resposta com anexo.
- Quando o status é **Resolvido**: faixa com "O problema foi resolvido?" e dois botões: "Avaliar atendimento" (abre modal com 5 estrelas + comentário) e "Reabrir chamado" (modal com motivo obrigatório).
- Quando **Fechado** com reabertura bloqueada: aviso e botão "Abrir novo chamado vinculado".
- Ação secundária "Cancelar chamado" no menu.

### Área interna (desktop-first, densa)

Layout comum: barra lateral recolhível (Início, Chamados, Relatórios, Administração) e cabeçalho com busca global por protocolo/assunto, botão "Novo chamado", **interruptor Presente/Ausente** e menu do usuário.

**6. Início (dashboard do atendente)**
- Linha de indicadores: Meus chamados abertos, Vencendo, Vencidos, Na fila.
- Bloco 1 "Meus chamados": tabela compacta ordenada por prioridade e vencimento (protocolo, assunto, cliente, prioridade, status, prazo restante com etiqueta de SLA).
- Bloco 2 "Próximos do vencimento nos meus setores": mesma tabela com coluna Responsável.
- Bloco 3 "Fila sem responsável": tabela com botão "Assumir" por linha.
- Indicador sutil de "atualizado em tempo real".

**7. Lista de chamados**
- Barra de filtros: status, setor, cliente, produto, categoria, prioridade, responsável, situação de SLA, período; chips dos filtros ativos com "Limpar".
- Tabela densa e ordenável, com seleção de colunas; etiqueta de SLA e de status em cada linha; paginação.

**8. Detalhe do chamado (interno)** — a tela mais importante
- Coluna principal: cabeçalho (protocolo, assunto, status em seletor, prioridade em seletor); abas "Conversa" e "Histórico".
- Conversa: mensagens públicas e **notas internas visualmente distintas** (fundo amarelo-claro, ícone de cadeado, rótulo "Visível só para a equipe").
- Editor com alternância "Resposta pública" / "Nota interna", anexos e botão "Enviar".
- Histórico: linha do tempo de eventos (mudança de status, categoria, setor, responsável, com autor, data e motivo).
- Coluna lateral: cartão de SLA (prazo de 1ª resposta e de resolução, contagem regressiva, situação, tempo pausado); dados do cliente e do solicitante; produto, categoria, setor, responsável; ações: "Reclassificar", "Transferir setor", "Reatribuir", "Bloquear reabertura", "Cancelar" (cada uma abre modal com motivo).

**9. Novo chamado (em nome do cliente)**
- Busca de cliente e solicitante, canal de origem (canais cadastrados pela empresa), depois os mesmos campos da abertura do portal.

**10. Relatórios** (supervisor e administrador)
- Filtros: período, setor, cliente, produto, categoria, atendente; botão "Exportar CSV".
- Cartões: chamados abertos, resolvidos, % SLA de 1ª resposta cumprido, % SLA de resolução cumprido, tempo médio de 1ª resposta, tempo médio de resolução, CSAT médio, taxa de avaliação.
- Gráfico de volume por dia (abertos x resolvidos).
- Tabela por atendente: atendidos, SLA violado, reaberturas, transferências, reclassificações com aumento de prazo, CSAT.

### Administração (só administrador)

**11. Clientes**: tabela com busca e botão "Novo cliente".
**12. Detalhe do cliente** (tela própria): abas Dados, Solicitantes (lista + "Convidar solicitante", marcação de gerente), Produtos contratados, Política de SLA.
**13. Produtos**: tabela + modal de cadastro (nome, descrição, setor responsável).
**14. Usuários da equipe**: tabela (nome, e-mail, perfil, setores, presente/ausente, ativo) + modal "Convidar usuário".
**15. Setores**: lista simples + modal; marcação do setor de triagem.
**16. Status**: lista ordenável por arrastar, com cor, nome, **comportamento** (seletor com os 7 comportamentos fixos e uma explicação curta de cada) e indicação de status padrão.
**17. Categorias e SLA**: tabela de categorias com setor e prazos de 1ª resposta e resolução da política padrão; modal de edição.
**18. Políticas de SLA**: lista de políticas (padrão + específicas de clientes), base de tempo (horário comercial ou corrido), grade de prazos por categoria.
**19. Horário e feriados**: grade semanal com intervalos por dia (ex.: 08:00–12:00 e 13:00–18:00) e lista de feriados.
**20. Prioridades**: lista ordenável por arrastar (ordem da fila), com cor, nome, marcação de padrão e ativo; modal de cadastro. Exemplo extra: "Sistema parado".
**21. Canais de origem**: lista simples (Portal, Telefone, E-mail, WhatsApp, Presencial, Interno) + modal; "Portal" aparece com cadeado e não pode ser editado.
**22. Parâmetros**: regra de distribuição (Menor carga / Maior tempo sem receber), dias para fechamento automático, dias para reabertura, aviso antes do vencimento (valor + horas/dias), prefixo do protocolo.

### Plataforma (super admin)

**23. Empresas**: tabela de empresas (nome, slug, ativa, nº de usuários) + modal "Nova empresa" com convite do primeiro administrador.

## Design System

**Paleta** (compatível com shadcn/ui)

| Papel | Hex |
|---|---|
| Primária (botões, links, item ativo) | `#2563EB` |
| Primária hover | `#1D4ED8` |
| Fundo da aplicação | `#F8FAFC` |
| Superfície (cards, tabelas, modais) | `#FFFFFF` |
| Borda | `#E2E8F0` |
| Texto principal | `#0F172A` |
| Texto secundário | `#64748B` |
| Destaque / ação secundária | `#0EA5E9` |
| SLA no prazo | `#16A34A` (fundo `#DCFCE7`) |
| SLA próximo do vencimento | `#D97706` (fundo `#FEF3C7`) |
| SLA vencido | `#DC2626` (fundo `#FEE2E2`) |
| SLA pausado | `#64748B` (fundo `#F1F5F9`) |
| Nota interna | fundo `#FEFCE8`, borda `#FDE68A` |

**Tipografia:** Inter.
- H1 24px semibold; H2 20px semibold; H3 16px semibold.
- Corpo 14px regular; corpo de tabela 13px; label 12px medium; protocolo em fonte monoespaçada.

**Tom visual**
- Área interna: limpa e densa, estilo ferramenta de trabalho. Tabelas compactas (linhas de 40px), bordas finas, sombras quase invisíveis, raio 8px.
- Portal: mais espaçado e amigável; cards com raio 12px, botões grandes, poucos elementos por tela.
- Etiquetas (badges) arredondadas para status, prioridade e SLA, sempre com texto, nunca só cor.
- Ícones lineares (estilo Lucide).
- Modais centralizados para ações rápidas; drawer lateral no celular.

## Instrução final

Gere todas as telas de forma navegável e coerente entre si, respeitando o design system definido. Os componentes devem ser consistentes entre telas. Use o design system como base para todos os elementos visuais.
