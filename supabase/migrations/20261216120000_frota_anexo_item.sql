-- Frota: permitir amarrar uma foto a um item do checklist da vistoria.
-- Usado quando um item é marcado como "Alterado" e recebe uma imagem própria.
-- Nulo para as fotos gerais da vistoria (continua tudo como antes).
alter table frotas.anexos
  add column if not exists item_codigo text references frotas.itens_vistoria(codigo);
