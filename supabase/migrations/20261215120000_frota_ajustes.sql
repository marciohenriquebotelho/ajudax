-- ---------------------------------------------------------------------
-- Frota: ajustes para as telas de vistoria.
--  - um único trâmite inicial por veículo;
--  - remoção de fotos do bucket 'frota' pela equipe da empresa.
-- ---------------------------------------------------------------------

create unique index vistorias_inicial_unico
  on frotas.vistorias (empresa_id, veiculo_id)
  where tipo = 'inicial';

create policy frota_delete on storage.objects for delete to authenticated
  using (bucket_id = 'frota'
         and (storage.foldername(name))[1] = (select app.empresa_interno())::text);
