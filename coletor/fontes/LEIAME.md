# Fontes dos itens (onde dropa, quem vende, onde coleta)

`coletor/dados/fontes-itens.json.gz` é gerado por estes scripts, à mão, quando as fontes mudam:

1. `questie.py <QuestieDB_Forever.toc>`: lê o banco do addon QuestieDB (Forever) — NPCs com zona e nível,
   objetos com zona, missões e as listas de drop/vendedor que o Questie conhece no Forever. Grava `/tmp/cm/questie.json`.
2. `cmangos.py <ClassicDB_1_12_1_*.sql>`: lê o banco do CMaNGOS Classic (github.com/cmangos/classic-db, GPL) —
   tabelas de loot com as chances, vendedores, criaturas e objetos. Grava `/tmp/cm/cmangos.json`.
3. `gerar.py coletor/dados/fontes-itens.json.gz`: junta os dois (chance de drop do CMaNGOS, zonas do Questie).

Depois, Actions → "Fontes dos itens" → Run workflow grava no Supabase (tabela `item_sources`).
As chances são do jogo clássico; no WoW Forever podem ser diferentes.
