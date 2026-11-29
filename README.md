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

Site em **Next.js** (App Router, JavaScript), publicado na Vercel.

- `app/layout.js`: estrutura comum (cabeçalho, fontes, Vercel Analytics); `app/page.js`: página inicial; `app/globals.css`: visual.
- `components/Medidor.js`: escolher ou arrastar o log, ler no navegador e mostrar as abas.
- `components/PainelDano.js` e `components/PainelCura.js`: as tabelas de cada aba; `Magia.js`, `Pecas.js` e `Tooltip.js`: ícones, peças comuns e tooltip.
- `lib/parser.js`: leitor do log, função pura (`feed(estado, linha)`), testável fora do navegador.
- `lib/wowhead.js`: ícones, tooltips e cor de cada magia, vindos da base do Forever no Wowhead (`nether.wowhead.com`, dataEnv 16, e `wow.zamimg.com`), guardados no navegador. Sem internet, a página usa ícones próprios por escola de magia.
- O leitor entende o formato do log do Forever (`COMBAT_LOG_VERSION 22`, cliente 1.60.1).

Para rodar no PC: `npm install` e `npm run dev`, depois abrir http://localhost:3000.

## Publicar

Cada `git push` na branch `main` publica a versão nova em wowmeter.com.br. Outras branches geram uma prévia na Vercel. O `vercel.json` diz à Vercel que o projeto é Next.js.

## Ideias futuras

- Supabase: link fixo para cada relatório, ranking da guilda e histórico por personagem (enviando só o resumo calculado, nunca o arquivo de log, e avisando na página).
