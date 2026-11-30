-- Esquema de la base de datos (Postgres / Neon)
-- Puedes pegar este archivo en el SQL Editor de Neon o correr: npm run db:setup
-- Nota: no uses punto y coma dentro de textos ni comentarios, el script de setup separa por ";" al final de línea.

create table if not exists mesas (
  numero int primary key,
  activa boolean not null default true,
  estado_limpieza text not null default 'libre'
);

alter table mesas add column if not exists estado_limpieza text not null default 'libre';

create table if not exists productos (
  id serial primary key,
  nombre text not null,
  descripcion text,
  categoria text not null,
  precio numeric(10,2) not null check (precio >= 0),
  imagen_url text,
  disponible boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists pedidos (
  id serial primary key,
  codigo text not null,
  token uuid not null unique,
  mesa int not null references mesas(numero),
  estado text not null default 'pendiente_pago'
    check (estado in ('pendiente_pago','pagado','en_preparacion','listo','entregado','cancelado')),
  total numeric(10,2) not null check (total >= 0),
  metodo_pago text check (metodo_pago in ('efectivo','yape','tarjeta')),
  nota text,
  created_at timestamptz not null default now(),
  pagado_at timestamptz,
  preparacion_at timestamptz,
  listo_at timestamptz,
  entregado_at timestamptz,
  cancelado_at timestamptz,
  calificacion smallint check (calificacion between 1 and 5)
);

alter table pedidos add column if not exists calificacion smallint;

-- El código corto (ej. A-23) solo puede repetirse cuando el pedido anterior ya terminó
create unique index if not exists pedidos_codigo_activo_idx
  on pedidos (codigo)
  where estado in ('pendiente_pago','pagado','en_preparacion','listo');

create index if not exists pedidos_estado_idx on pedidos (estado, created_at);

create table if not exists pedido_items (
  id serial primary key,
  pedido_id int not null references pedidos(id) on delete cascade,
  producto_id int not null references productos(id),
  nombre text not null,
  precio_unitario numeric(10,2) not null,
  cantidad int not null check (cantidad > 0),
  sugerido boolean not null default false
);

create index if not exists pedido_items_pedido_idx on pedido_items (pedido_id);
create index if not exists pedido_items_producto_idx on pedido_items (producto_id);
