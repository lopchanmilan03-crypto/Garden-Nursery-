-- Shared cafe ops board (orders, kitchen, stock, menu, …) for all staff devices.
create table if not exists ops_board (
  id text primary key,
  state jsonb not null,
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);
