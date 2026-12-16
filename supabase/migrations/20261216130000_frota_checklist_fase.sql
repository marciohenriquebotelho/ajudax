-- Frota: o checklist passa a ter duas fases independentes por vistoria de viagem:
--   'retirada' (saída) e 'devolucao' (volta). A devolução é reavaliada do zero,
--   sem herdar o que foi marcado na retirada.
alter table frotas.vistoria_avaliacoes
  add column if not exists fase text not null default 'retirada';

-- A chave passa a incluir a fase (um item pode ter avaliação de retirada e de devolução).
alter table frotas.vistoria_avaliacoes drop constraint if exists vistoria_avaliacoes_pkey;
alter table frotas.vistoria_avaliacoes add primary key (vistoria_id, item_codigo, fase);

-- As fotos de item também marcam a fase (avaria vista na retirada x na devolução).
alter table frotas.anexos
  add column if not exists fase text;
