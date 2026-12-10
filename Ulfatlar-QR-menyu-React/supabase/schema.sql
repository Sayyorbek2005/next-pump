-- Supabase → SQL Editor ga qo'yib ishga tushiring (avval menyu.sql, keyin schema.sql, keyin seed.sql)
-- Menyu (mahsulot/kategoriya) `menyu` jadvalida saqlanadi — u menyu.sql da.

create table if not exists config (
  id             int primary key default 1 check (id = 1),   -- bitta qator
  settings       jsonb  not null,
  banners        jsonb  not null default '[]',
  admin_username text   not null,
  admin_password text   not null,                             -- scrypt hash
  order_seq      int    not null default 1000
);

create table if not exists orders (
  id         text primary key,
  number     int    not null,
  table_no   text   not null,
  items      jsonb  not null,
  note       text   not null default '',
  guest      text   not null default '',
  total      int    not null,
  status     text   not null default 'new',
  created_at bigint not null,
  updated_at bigint not null
);
create index if not exists orders_created_idx on orders(created_at desc);

create table if not exists calls (
  id         text primary key,
  table_no   text   not null,
  type       text   not null default 'waiter',
  status     text   not null default 'open',
  created_at bigint not null,
  done_at    bigint
);
create index if not exists calls_created_idx on calls(created_at desc);

-- Buyurtma raqamini xavfsiz (bir vaqtda ham) oshirish
create or replace function next_order_number() returns int
language sql as $$
  update config set order_seq = order_seq + 1 where id = 1 returning order_seq;
$$;

-- Jadvallarga to'g'ridan-to'g'ri kirishni yopamiz: faqat serverdagi SERVICE KEY ishlaydi
alter table config     enable row level security;
alter table orders     enable row level security;
alter table calls      enable row level security;
