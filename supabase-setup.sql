-- Ejecutar en Supabase SQL Editor

create table if not exists transactions (
  id bigint primary key,
  type text not null,
  desc text not null,
  amount numeric not null,
  date text not null,
  cat text,
  account text,
  note text,
  created_at timestamptz default now()
);

create table if not exists debts (
  id text primary key,
  balance numeric not null default 0,
  updated_at timestamptz default now()
);

create table if not exists accounts (
  id text primary key,
  name text not null,
  balance numeric not null default 0,
  updated_at timestamptz default now()
);

-- Habilitar acceso público (RLS desactivado para uso personal)
alter table transactions disable row level security;
alter table debts disable row level security;
alter table accounts disable row level security;
