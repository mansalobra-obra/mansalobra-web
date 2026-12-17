-- Contactar bé els clients nous (consells del manual de Cronoshare):
-- com prefereix que el contactin i d'on ve (Cronoshare, Habitissimo, IKEA…).
alter table public.oportunidades add column if not exists prefiere text;
alter table public.oportunidades drop constraint if exists oportunidades_prefiere_check;
alter table public.oportunidades add constraint oportunidades_prefiere_check check (prefiere is null or prefiere in ('whatsapp','telefono','email'));
alter table public.oportunidades drop constraint if exists oportunidades_origen_check;
alter table public.oportunidades add constraint oportunidades_origen_check
  check (origen in ('web','whatsapp','telefono','recomendacion','colaborador','redes','cronoshare','habitissimo','ikea','otro'));
