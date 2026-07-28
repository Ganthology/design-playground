-- Run in Neon SQL Editor (or any psql client) once.
create table if not exists creations (
  id text primary key,
  title text not null default '',
  cell integer not null,
  code text not null,
  messages jsonb not null default '[]',
  config jsonb,
  status text not null check (status in ('draft', 'pr-open', 'merged')),
  pr_url text,
  branch text,
  file_path text,
  route_path text,
  created_at timestamptz not null,
  updated_at timestamptz not null
);
create index if not exists creations_cell_idx on creations (cell);
