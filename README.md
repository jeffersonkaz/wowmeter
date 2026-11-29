# WoW Meter — relatório de combate do WoW Forever

Site: https://wowmeter.com.br

Página que lê o arquivo de log de combate do **World of Warcraft: Forever** e mostra, em duas abas:

**Dano** — para cada magia e para a arma:
- crítico, erro (miss), esquiva (dodge), aparo (parry), bloqueio, resistência e glancing;
- dano médio normal e crítico, dano total, DPS e a participação de cada habilidade;
- a defesa contra você: quanto os inimigos erraram, quanto você esquivou, aparou e bloqueou.

**Cura** — para cada magia de cura:
- crítico, média normal e crítica, cura total, cura efetiva e overheal;
- cura por segundo, quem você curou e de onde vem a sua mana (totens, bênçãos, talentos, poções).

Totens contam como do jogador que os invocou (o log registra a invocação).

O arquivo é lido **no navegador de quem usa** e não é enviado para nenhum servidor.

## Como usar

1. No jogo, digite `/combatlog`. O chat avisa "Combat being logged".
2. Jogue normalmente. 200 golpes ou mais já dão porcentagens confiáveis.
3. Digite `/combatlog` de novo e depois `/reload` (o Forever só grava o arquivo no reload ou ao sair do jogo).
4. Abra a página e arraste o arquivo mais recente de `World of Warcraft\_forever_\Logs` (`WoWCombatLog-*.txt`).

Se o log tiver vários jogadores (grupo, dungeon), escolha o personagem no seletor.

## Como funciona

- `index.html` (visual), `js/parser.js` (leitor do log, testável com node) e `js/app.js` (página). Sem dependências nem etapa de build.
- O leitor entende o formato do log do Forever (`COMBAT_LOG_VERSION 22`, cliente 1.60.1).
- Ícones e tooltips das habilidades vêm da base do Forever no Wowhead (`nether.wowhead.com`, dataEnv 16, e `wow.zamimg.com`); sem internet, a página usa ícones próprios por escola de magia.

## Publicar na Vercel

1. Suba esta pasta para um repositório no GitHub.
2. Na Vercel: **Add New → Project**, importe o repositório, framework **Other**, sem comando de build.
3. Para usar um domínio próprio: **Settings → Domains** no projeto e crie no registrador os registros DNS que a Vercel indicar.

Cada `git push` na branch principal publica a versão nova.

## Ideias futuras

- Supabase: link fixo para cada relatório, ranking da guilda e histórico por personagem (enviando só o resumo calculado, nunca o arquivo de log, e avisando na página).
