SELECT 'characters' AS master, count(*) AS rows FROM public.characters
UNION ALL SELECT 'skills', count(*) FROM public.skills
UNION ALL SELECT 'character_skills', count(*) FROM public.character_skills
UNION ALL SELECT 'items', count(*) FROM public.items
UNION ALL SELECT 'enemies', count(*) FROM public.enemies
UNION ALL SELECT 'stages', count(*) FROM public.stages
UNION ALL SELECT 'stage_battles', count(*) FROM public.stage_battles
UNION ALL SELECT 'achievements', count(*) FROM public.achievements
UNION ALL SELECT 'gachas', count(*) FROM public.gachas
UNION ALL SELECT 'gacha_pools', count(*) FROM public.gacha_pools
UNION ALL SELECT 'event_banners', count(*) FROM public.event_banners
ORDER BY master;
