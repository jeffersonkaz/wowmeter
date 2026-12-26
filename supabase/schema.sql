-- WoW Meter · Mercado da casa de leilões (WoW Forever)
-- Rode no Supabase: SQL Editor → New query → cole tudo → Run.
-- Regra da Blizzard: nada com mais de 30 dias. O coletor apaga o que passar disso a cada execução.

-- Casas de leilões acompanhadas
create table if not exists ah_houses (
  house_id      int primary key,          -- 114 = US Normal Horda, 117 = US Normal Neutra (Blackwater)
  region        text not null default 'us',
  ruleset_id    int  not null default 2,  -- 1 PvP, 2 Normal, 3 RP, 15 RP PvP
  label         text not null,
  last_modified text,                     -- cabeçalho Last-Modified da última resposta (para If-Modified-Since)
  snapshot_at   timestamptz,              -- hora do último retrato
  items         int,
  auctions      int,
  updated_at    timestamptz default now()
);

insert into ah_houses (house_id, region, ruleset_id, label) values
  (114, 'us', 2, 'US · Normal · Horda'),
  (117, 'us', 2, 'US · Normal · Neutra (Blackwater)')
on conflict (house_id) do nothing;

-- O retrato mais recente de cada item (substituído a cada hora)
create table if not exists ah_latest (
  house_id   int  not null references ah_houses(house_id),
  item_id    int  not null,
  mkt        bigint not null,   -- preço de mercado: média das 15% unidades mais baratas, parando num salto de 1,5x
  min_price  bigint not null,   -- o anúncio mais barato
  qty        int  not null,     -- unidades anunciadas
  t          timestamptz not null,
  primary key (house_id, item_id)
);

-- Histórico em janelas de 6 horas (00h, 06h, 12h e 18h UTC): o último retrato de cada janela
create table if not exists ah_prices_6h (
  house_id   int  not null references ah_houses(house_id),
  item_id    int  not null,
  slot       timestamptz not null,
  mkt        bigint not null,
  min_price  bigint not null,
  qty        int  not null,
  primary key (house_id, item_id, slot)
);
create index if not exists ah_prices_6h_slot on ah_prices_6h (slot);

-- Nomes dos itens (preenchidos aos poucos pelo coletor; podem ficar vazios)
create table if not exists items (
  item_id  int primary key,
  name_en  text,
  name_pt  text,
  quality  text,
  updated_at timestamptz default now()
);

-- Índice do mercado (100 no primeiro retrato), um ponto por janela de 6 horas
create table if not exists ah_index (
  house_id int not null references ah_houses(house_id),
  slot     timestamptz not null,
  level    double precision not null,
  primary key (house_id, slot)
);

-- Leitura pública (o site lê com a chave anon); só o coletor (chave service_role) escreve
alter table ah_houses    enable row level security;
alter table ah_latest    enable row level security;
alter table ah_prices_6h enable row level security;
alter table items        enable row level security;
alter table ah_index     enable row level security;
do $$ begin
  create policy "leitura publica" on ah_houses    for select using (true);
  create policy "leitura publica" on ah_latest    for select using (true);
  create policy "leitura publica" on ah_prices_6h for select using (true);
  create policy "leitura publica" on items        for select using (true);
  create policy "leitura publica" on ah_index     for select using (true);
exception when duplicate_object then null; end $$;

-- De onde vieram os dados do item: blizzard (API oficial), wowhead (reserva para os itens novos do Forever
-- que a API ainda não publica) ou nenhuma. Os de wowhead/nenhuma voltam à Blizzard uma vez por semana.
alter table items add column if not exists fonte text;
create index if not exists items_fonte_idx on items (fonte, updated_at) where fonte in ('wowhead', 'nenhuma');
