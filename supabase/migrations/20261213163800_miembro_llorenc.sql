-- Llorenç té accés a l'app
insert into public.miembros (email, nombre) values ('llorensventuraibayona@gmail.com', 'Llorenç')
on conflict (email) do update set activo = true, nombre = excluded.nombre;
