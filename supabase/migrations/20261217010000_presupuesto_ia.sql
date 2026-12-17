-- Pressupost amb IA: fotos de la visita + explicació (veu o text) -> esborrany de pressupost amb partides i dates.
alter table public.presupuestos add column if not exists ia jsonb;            -- {resumen, supuestos[], preguntas[], fases[], materiales[], fecha_inicio, fecha_fin, explicacion}
alter table public.presupuestos add column if not exists fotos text[] not null default '{}';  -- rutes al bucket «obras» (visitas/…)
