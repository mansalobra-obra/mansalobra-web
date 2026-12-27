-- Encàrrecs de vídeo des de l'app: no els fa la funció «rehacer» (només sap fer carrusels), sinó l'agent de xarxes
-- (que munta Reels i pot fer imatges d'IA). Queden en estat 'agente' fins que l'agent puja el Reel.
alter table public.encargos drop constraint if exists encargos_estado_check;
alter table public.encargos add constraint encargos_estado_check check (estado in ('nuevo', 'visto', 'agente', 'hecho', 'error'));
