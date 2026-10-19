### Plataforma e empresas (super admin)

1. O sistema deve permitir ao super admin cadastrar empresas (tenants) com nome, slug, prefixo de protocolo e status ativo/inativo.
2. O sistema deve permitir ao super admin criar o primeiro administrador de cada empresa, enviando convite por e-mail.
3. O sistema deve bloquear o acesso de todos os usuários (internos e solicitantes) de uma empresa desativada.
4. O sistema deve isolar completamente os dados de cada empresa no banco (RLS), sem depender de filtros na aplicação.

### Autenticação e acesso

5. O sistema deve ter um único login (e-mail e senha) para equipe interna e solicitantes, direcionando cada um para sua área conforme o perfil.
6. O sistema deve permitir recuperação de senha por e-mail.
7. O sistema não deve permitir autocadastro: todo usuário entra por convite de um administrador da empresa (ou do super admin).
8. O sistema deve suportar os perfis internos atendente, supervisor e administrador, e os perfis externos solicitante e gerente do cliente.
9. O atendente deve ver apenas chamados dos setores aos quais está vinculado.
10. O supervisor deve ter as mesmas permissões do atendente, mais acesso aos relatórios dos seus setores.
11. O administrador da empresa deve ver todos os chamados da empresa e acessar todas as configurações.
12. O solicitante deve ver apenas os chamados que ele abriu.
13. O gerente do cliente deve ver todos os chamados do seu cliente.
14. Notas internas nunca devem ser visíveis para solicitantes ou gerentes do cliente, garantido por RLS.

### Cadastros

15. O sistema deve permitir cadastrar setores internos da empresa, com nome e status ativo/inativo.
16. O sistema deve permitir indicar um setor padrão de triagem por empresa.
17. O sistema deve permitir cadastrar usuários internos com nome, e-mail, perfil e um ou mais setores vinculados.
18. O sistema deve permitir cadastrar produtos (sistemas vendidos pela empresa), com setor responsável opcional.
19. O sistema deve permitir cadastrar clientes com nome, documento (CNPJ/CPF), contato e status ativo/inativo.
20. O sistema deve permitir registrar quais produtos cada cliente contratou.
21. O sistema deve permitir cadastrar solicitantes vinculados a um cliente, com indicação de gerente do cliente.
22. O sistema deve permitir vincular uma política de SLA específica a um cliente.
23. O detalhe do cliente deve ter tela própria com abas: dados, solicitantes, produtos contratados e política de SLA.

### Status e comportamentos

24. O sistema deve oferecer 7 comportamentos fixos: Novo, Em andamento, Aguardando solicitante, Aguardando terceiro, Resolvido, Fechado e Cancelado.
25. O sistema deve permitir à empresa criar, renomear, ordenar, colorir e desativar quantos status quiser.
26. Cada status deve obrigatoriamente estar ligado a um comportamento; a empresa não pode criar comportamentos novos.
27. Cada comportamento deve ter exatamente um status padrão, usado nas transições automáticas do sistema.
28. O sistema deve impedir desativar um status padrão ou um status em uso por chamados abertos.
29. O sistema deve criar automaticamente um status padrão para cada comportamento ao criar uma empresa.
30. O sistema deve permitir qualquer transição entre status, exceto sair de um status de comportamento Fechado ou Cancelado sem passar pela reabertura.

### Categorias e SLA

31. O sistema deve permitir cadastrar categorias de chamado com nome, setor responsável opcional e status ativo/inativo.
32. O sistema deve permitir cadastrar políticas de SLA com nome e base de tempo (horário comercial ou tempo corrido).
33. Cada política de SLA deve definir, por categoria, o prazo de 1ª resposta e o prazo de resolução, em minutos.
34. O sistema deve exigir exatamente uma política de SLA padrão por empresa.
35. O sistema deve aplicar a política do cliente quando existir; caso contrário, a política padrão.
36. Se a política do cliente não tiver prazo para a categoria do chamado, o sistema deve usar o prazo da política padrão.
37. O sistema deve permitir cadastrar o horário de atendimento da empresa por dia da semana (início e fim).
38. O sistema deve permitir cadastrar feriados da empresa (data e descrição).

### Parâmetros da empresa

39. O sistema deve permitir configurar a regra de distribuição: menor carga ou maior tempo sem receber chamado.
40. O sistema deve permitir configurar quantos dias um chamado fica em Resolvido antes do fechamento automático.
41. O sistema deve permitir configurar quantos dias após o fechamento o solicitante pode reabrir o chamado.
42. O sistema deve permitir configurar a antecedência do aviso de SLA, com valor e unidade (horas ou dias).
43. O sistema deve permitir configurar o prefixo do número de protocolo (ex.: HD) e cadastrar os canais de origem de chamados.

### Abertura de chamado

44. O solicitante deve poder abrir chamado pelo portal informando produto, categoria, assunto, descrição, prioridade e anexos.
45. O campo produto deve listar apenas os produtos contratados pelo cliente do solicitante.
46. O atendente deve poder abrir chamado em nome de um solicitante, informando o canal de origem entre os canais cadastrados pela empresa (ex.: telefone, e-mail, presencial); o canal Portal é fixo e usado nas aberturas pelo portal.
47. O sistema deve gerar número de protocolo sequencial por empresa (ex.: HD-10482) e exibi-lo ao solicitante.
48. O sistema deve definir o setor do chamado na abertura: setor da categoria; se não houver, setor do produto; se não houver, setor de triagem.
49. O sistema deve calcular e gravar os vencimentos de 1ª resposta e de resolução no momento da abertura.
50. O sistema deve permitir à empresa cadastrar suas prioridades (nome, cor, ordem e uma padrão); a prioridade só ordena a fila e não altera prazos.

### Distribuição automática

51. O sistema deve atribuir automaticamente o chamado novo a um atendente disponível, vinculado ao setor do chamado.
52. Na regra menor carga, o sistema deve escolher o atendente com menos chamados atribuídos em comportamentos não finais.
53. Na regra maior tempo sem receber, o sistema deve escolher o atendente cuja última atribuição é a mais antiga.
54. Em caso de empate, o sistema deve escolher pelo critério da outra regra e, persistindo, pelo nome.
55. Se não houver atendente disponível no setor, o chamado deve ficar na fila sem responsável.
56. O atendente deve poder se marcar como presente ou ausente por um botão no cabeçalho; ausentes não recebem chamados.
57. Ao um atendente ficar disponível, o sistema deve distribuir os chamados sem responsável do seu setor, por ordem de vencimento.

### Atendimento

58. O atendente deve poder responder publicamente ao solicitante e registrar notas internas.
59. A 1ª resposta deve ser registrada na primeira mensagem pública de um usuário interno.
60. Ao registrar a 1ª resposta em um chamado no comportamento Novo, o sistema deve mudar para o status padrão de Em andamento.
61. O atendente deve poder alterar status, prioridade e categoria do chamado.
62. O atendente deve poder anexar arquivos às mensagens; anexos de notas internas seguem a mesma restrição de visibilidade.
63. O solicitante deve poder responder ao chamado e anexar arquivos pelo portal.
64. Quando o solicitante responder um chamado em Aguardando solicitante, o sistema deve mudar para o status padrão de Em andamento.
65. O atendente ou o solicitante deve poder cancelar o chamado; o atendente informando motivo.

### Classificação e reclassificação

66. Ao alterar a categoria, o sistema deve recalcular os vencimentos sempre a partir da data de abertura, não da data da alteração.
67. Toda reclassificação deve registrar autor, data, categoria anterior, categoria nova e motivo obrigatório.
68. O sistema deve sinalizar reclassificações que aumentaram o prazo de resolução.

### Transferência e reatribuição

69. O atendente deve poder reatribuir seus chamados a outro atendente do mesmo setor.
70. O atendente deve poder transferir seus chamados para outro setor; o chamado entra na distribuição automática do novo setor.
71. O administrador deve poder reatribuir ou transferir qualquer chamado.
72. Toda transferência deve registrar origem, destino, autor, data e motivo opcional.

### SLA

73. O sistema deve calcular o SLA por uma única função no banco, usada por telas, relatórios e jobs.
74. Em políticas de horário comercial, o SLA deve contar apenas o horário de atendimento, excluindo feriados.
75. O SLA deve pausar enquanto o chamado estiver em status de comportamento Aguardando solicitante, Aguardando terceiro, Resolvido ou Fechado.
76. Ao sair de uma pausa, o sistema deve recalcular o vencimento somando o tempo pausado.
77. O sistema deve classificar cada chamado em: dentro do prazo, próximo do vencimento (conforme a antecedência configurada) ou vencido.
78. O sistema deve registrar o SLA vencido contra o atendente responsável no momento do vencimento.
79. Um job agendado no banco deve marcar chamados vencidos e próximos do vencimento a cada poucos minutos.

### Encerramento, avaliação e reabertura

80. Ao mudar para um status de comportamento Resolvido, o sistema deve enviar e-mail ao solicitante com link para avaliar.
81. O solicitante deve poder avaliar o atendimento com nota de 1 a 5 e comentário opcional.
82. Ao avaliar, o chamado deve ir para o status padrão de Fechado.
83. Um job agendado deve fechar automaticamente chamados em Resolvido há mais dias que o configurado.
84. O solicitante deve poder reabrir o chamado enquanto estiver em Resolvido, ou em até X dias após o fechamento (parâmetro).
85. Ao reabrir, o chamado deve voltar para o status padrão de Em andamento, com o mesmo responsável, se ainda disponível.
86. O atendente deve poder bloquear a reabertura de um chamado, com motivo obrigatório; o bloqueio prevalece sobre a janela.
87. Após o fim da janela ou com reabertura bloqueada, o portal deve oferecer abrir novo chamado vinculado ao anterior.
88. O sistema deve contar as reaberturas de cada chamado.

### Histórico e auditoria

89. O sistema deve registrar em histórico imutável todo evento do chamado: criação, mudança de status, categoria, prioridade, setor e responsável, mensagens, pausas, reabertura, bloqueio, avaliação e fechamento.
90. O histórico deve guardar autor, data e valores anterior e novo.
91. O detalhe do chamado deve exibir o histórico em linha do tempo.

### Tela inicial e listas (equipe interna)

92. A tela inicial do atendente deve mostrar, nesta ordem: meus chamados; próximos do vencimento e vencidos nos meus setores; fila sem responsável.
93. Meus chamados deve ser ordenado por prioridade e, dentro da prioridade, pelo vencimento mais próximo.
94. A tela inicial deve se atualizar automaticamente em tempo real, sem recarregar a página.
95. O sistema deve ter lista de chamados com filtros por status, comportamento, setor, cliente, produto, categoria, prioridade, responsável, situação de SLA e período.
96. O sistema deve permitir busca por texto no protocolo, assunto e descrição.
97. As listas devem destacar visualmente a situação de SLA (dentro do prazo, próximo, vencido).
98. O detalhe do chamado deve ter URL própria, compartilhável e acessível pelo link do e-mail.

### Portal do solicitante

99. O portal deve listar os chamados do solicitante (ou do cliente, para o gerente), com filtro por status.
100. O detalhe do chamado no portal deve mostrar conversa pública, status, anexos e ações de avaliar e reabrir.

### Notificações por e-mail (somente solicitante)

101. O sistema deve enviar e-mail ao solicitante em: chamado aberto (com protocolo), nova resposta pública, mudança para Aguardando solicitante, resolvido (com link de avaliação) e fechamento automático.
102. Todo e-mail deve ter botão que leva direto ao chamado no portal e orientação para responder pelo portal.
103. Os e-mails devem ser enviados por domínio da plataforma, com o nome da empresa no remetente.
104. O envio deve usar fila no banco com novas tentativas em caso de falha, independente da disponibilidade da VPS.
105. A equipe interna não recebe e-mails na Fase 1.

### Relatórios (supervisor e administrador)

106. O sistema deve exibir volume de chamados abertos, resolvidos e fechados por período.
107. O sistema deve exibir percentual de SLA cumprido e violado, separando 1ª resposta e resolução.
108. O sistema deve exibir tempo médio de 1ª resposta e de resolução.
109. O sistema deve exibir CSAT médio e taxa de avaliações respondidas.
110. O sistema deve exibir reaberturas, transferências e reclassificações que aumentaram o prazo, por atendente.
111. Os relatórios devem ser filtráveis por período, setor, cliente, produto, categoria e atendente.
112. O supervisor deve ver relatórios apenas dos seus setores; o administrador, de toda a empresa.
113. O sistema deve permitir exportar os dados dos relatórios em CSV.

### Interface

114. O sistema deve ser 100% web e responsivo, utilizável no celular.
115. Cadastros simples e ações rápidas (transferir, reclassificar, bloquear reabertura, avaliar) devem usar modal.
116. Chamado e cliente devem ter telas com URL própria.
