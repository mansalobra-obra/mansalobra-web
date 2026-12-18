-- Els canvis demanats a l'app també es fan al moment en els Reels (abans només en els posts d'imatges).
create or replace function privado.trg_post_cambios()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.estado = 'cambios' and old.estado is distinct from 'cambios' and new.tipo in ('post', 'reel') then
    perform privado.llamar_rehacer('cambios', new.id::text);
  end if;
  return new;
end $$;
