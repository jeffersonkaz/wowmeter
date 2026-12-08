# Mercado no wowmeter.com.br — passo a passo

O que esta pasta faz: um robô no GitHub Actions pega, de hora em hora, os anúncios da casa de leilões do
WoW Forever na API oficial da Blizzard, resume por item e grava no Supabase. Depois o site lê de lá
(páginas de mercado em português) e, mais adiante, o WoW Meter Trader recebe um arquivo diário de preços.

Casas acompanhadas: **114 = US · Normal · Horda** e **117 = US · Normal · Neutra (Blackwater)**.
(Aliança Normal é 111; PvP: 110 Aliança, 113 Horda, 116 Neutra.)

Arquivos:
- `coletor/coletar.mjs` — o coletor (Node 20+, sem dependências).
- `.github/workflows/mercado.yml` — roda o coletor de hora em hora (no repositório: 
  `.github/workflows/mercado.yml` (o Windows/Claude não deixa criar a pasta `.github` daqui).
- `supabase/schema.sql` — as tabelas no Supabase.

---

## 1. Cliente da API da Blizzard (você, ~5 min)

1. Entre em **https://develop.battle.net/access/clients** com a sua conta Battle.net.
2. **Create Client**:
   - Client Name: `WoW Meter`
   - Redirect URLs: deixe vazio (não é usado)
   - Service URL: `https://wowmeter.com.br`
   - Intended Use: "Free auction house price pages and a free addon data file for World of Warcraft: Forever players."
3. Guarde o **Client ID** e o **Client Secret**. **Não cole o segredo no chat, em arquivos ou no Discord.**
   Se vazar, gere outro na mesma página.

## 2. Supabase (você, ~5 min)

**Já feito:** o projeto **wowmeter** (São Paulo, `ktddejfeyevkfzeicstc`) foi criado e as tabelas do
`supabase/schema.sql` já estão nele (com as casas 114 e 117 cadastradas).

1. No painel do Supabase, projeto **wowmeter** → **Project Settings → API Keys**, copie a **secret key**
   (`sb_secret_...`; ou a antiga **service_role**). Ela vai como `SUPABASE_SERVICE_KEY`. É a chave que escreve:
   nunca vai para o site nem para o chat.
2. `SUPABASE_URL` = `https://ktddejfeyevkfzeicstc.supabase.co`
3. A **publishable key** (ou a antiga **anon**) é a que o site usa para ler: pública.

## 3. GitHub (você, ~5 min)

1. Copie para o repositório **jeffersonkaz/wowmeter**, mantendo as pastas:
   `coletor/coletar.mjs`, `supabase/schema.sql` e o `mercado.yml` dentro de `.github/workflows/`.
   (Ou me dê acesso ao repositório na conversa, que eu faço o commit.)
2. No repositório: **Settings → Secrets and variables → Actions → New repository secret**, crie os 4:
   `BLIZZARD_CLIENT_ID`, `BLIZZARD_CLIENT_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`.
3. **Actions → Mercado do AH → Run workflow**, marque **"Só testar"** e rode. No log devem aparecer as duas
   casas com o número de anúncios e itens. Depois rode de novo **sem** marcar: no Supabase, a tabela
   `ah_latest` deve encher (uns 7 mil itens por casa).
4. Pronto: daí em diante roda sozinho de hora em hora.

## 4. Páginas do site (eu faço, quando os dados estiverem chegando)

- `/mercado` — índice do mercado (100 no início), ouro anunciado, maiores altas e quedas de 24 h e 7 dias,
  busca, filtros por categoria, Horda e Neutra lado a lado (diferença entre os dois AHs).
- `/mercado/item/[id]` — gráfico de 30 dias (janelas de 6 h), preço agora, mais barato, quantidade, link do Wowhead.
- Em todas as páginas com preços: **"Auction data from Blizzard Entertainment's Game Data API"** e
  **"Not affiliated with or endorsed by Blizzard Entertainment."**
- Leitura no Supabase com a chave **anon** (pública, só leitura pelas regras do `schema.sql`).

## 5. Arquivo diário para o Trader (depois)

Um passo do workflow gera, uma vez por dia, o addon **WoW Meter Data** (um `Data.lua` com o preço do dia de
cada item, só do seu mercado), publicado como release no GitHub para baixar ou distribuir no Discord. O Trader
usa esses preços onde forem mais novos que os seus scans e para de usar o que tiver mais de 28 dias.

---

## Regras da API da Blizzard (resumo)

- **Nada guardado por mais de 30 dias** — o coletor apaga sozinho o que passar disso.
- **Gratuito**: as páginas de preços e o arquivo de dados não podem ter cobrança, anúncio ou doação atrelados.
- **Crédito** à Blizzard onde os preços aparecem; **sem nome ou logo da Blizzard** no nome, endereço ou logo do projeto.
- Os dados não têm nomes de itens nem vendas: só preço e quantidade anunciados. "Vendas por dia" continua vindo
  dos scans do Trader.
- Uso bem abaixo do limite (36.000 pedidos por hora): são ~4 pedidos por hora, mais até 150 de nomes.

## Testar no seu PC (opcional)

Com Node 20+ instalado:

```
set BLIZZARD_CLIENT_ID=...
set BLIZZARD_CLIENT_SECRET=...
set DRY_RUN=1
node coletor/coletar.mjs
```

Mostra os 10 itens com mais ouro anunciado de cada casa, sem gravar nada.
