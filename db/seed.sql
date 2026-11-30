-- Datos de ejemplo. El catálogo se completa sin duplicar nombres.

insert into mesas (numero)
select g from generate_series(1, 10) g
on conflict (numero) do nothing;

insert into productos (nombre, descripcion, categoria, precio)
select v.nombre, v.descripcion, v.categoria, v.precio
from (values
  ('Papa a la huancaína', 'Papa sancochada con crema de ají amarillo, queso y galleta', 'Entradas', 14.00),
  ('Ceviche clásico', 'Pescado fresco, limón, ají limo, camote y cancha', 'Entradas', 32.00),
  ('Pollo a la brasa 1/4', 'Con papas fritas y ensalada', 'Platos de fondo', 18.00),
  ('Lomo saltado', 'Lomo fino salteado con cebolla, tomate y papas, con arroz', 'Platos de fondo', 28.00),
  ('Ají de gallina', 'Pollo deshilachado en crema de ají amarillo, con arroz y papa', 'Platos de fondo', 22.00),
  ('Gaseosa personal', 'Inca Kola o Coca-Cola, 500 ml', 'Bebidas', 5.00),
  ('Jarra de chicha morada', 'Chicha morada natural, 1 litro', 'Bebidas', 12.00),
  ('Limonada', 'Limonada fresca, vaso grande', 'Bebidas', 7.00),
  ('Suspiro a la limeña', 'Manjar blanco con merengue de oporto', 'Postres', 12.00)
) as v(nombre, descripcion, categoria, precio)
where not exists (
  select 1 from productos p where lower(p.nombre) = lower(v.nombre)
);

-- Completa el catálogo demo aunque la base ya tenga productos.
insert into productos (nombre, descripcion, categoria, precio)
select v.nombre, v.descripcion, v.categoria, v.precio
from (values
  ('Arroz chaufa de pollo', 'Arroz salteado al wok con pollo, huevo, cebollita china y sillao', 'Platos de fondo', 21.00),
  ('Tallarín saltado', 'Fideos salteados al wok con carne, tomate, cebolla y sillao', 'Platos de fondo', 24.00),
  ('Anticuchos con papa', 'Brochetas de corazón de res a la parrilla con papa dorada y ají', 'Entradas', 18.00),
  ('Arroz con pollo', 'Arroz verde con culantro, presa de pollo y salsa criolla', 'Platos de fondo', 20.00),
  ('Papa rellena', 'Papa dorada rellena de carne sazonada, acompañada de salsa criolla', 'Entradas', 13.00)
) as v(nombre, descripcion, categoria, precio)
where not exists (
  select 1 from productos p where lower(p.nombre) = lower(v.nombre)
);

insert into productos (nombre, descripcion, categoria, precio)
select v.nombre, v.descripcion, v.categoria, v.precio
from (values
  ('Chicha morada personal', 'Chicha morada natural de maíz morado, vaso de 500 ml', 'Bebidas', 6.00),
  ('Maracuyá frozen', 'Jugo natural de maracuyá frappé, vaso grande', 'Bebidas', 8.00),
  ('Emoliente', 'Bebida caliente tradicional con hierbas, limón y cebada', 'Bebidas', 6.00),
  ('Agua mineral', 'Agua mineral sin gas, botella personal de 600 ml', 'Bebidas', 3.00),
  ('Café pasado', 'Café peruano recién pasado, taza mediana', 'Bebidas', 5.00),
  ('Limonada frozen', 'Limonada natural helada y frappeada, vaso grande', 'Bebidas', 8.00)
) as v(nombre, descripcion, categoria, precio)
where not exists (
  select 1 from productos p where lower(p.nombre) = lower(v.nombre)
);

insert into productos (nombre, descripcion, categoria, precio)
select v.nombre, v.descripcion, v.categoria, v.precio
from (values
  ('Picarones', 'Aros de zapallo y camote fritos con miel de chancaca', 'Postres', 12.00),
  ('Mazamorra morada', 'Mazamorra casera de maíz morado con fruta y canela', 'Postres', 8.00),
  ('Torta tres leches', 'Bizcocho húmedo con tres leches y crema ligera', 'Postres', 14.00),
  ('Inca Kola 500 ml', 'Gaseosa helada sabor original, botella personal de 500 ml', 'Bebidas', 5.00),
  ('Coca-Cola 500 ml', 'Gaseosa helada, botella personal de 500 ml', 'Bebidas', 5.00),
  ('Sprite 500 ml', 'Gaseosa lima-limón, botella personal de 500 ml', 'Bebidas', 5.00)
) as v(nombre, descripcion, categoria, precio)
where not exists (
  select 1 from productos p where lower(p.nombre) = lower(v.nombre)
);

update productos p
set imagen_url = coalesce(p.imagen_url, v.imagen_url)
from (values
  ('Papa a la huancaína', '/platos/papa-huancaina.svg'),
  ('Ceviche clásico', '/platos/ceviche-clasico.svg'),
  ('Pollo a la brasa 1/4', '/platos/pollo-a-la-brasa.svg'),
  ('Lomo saltado', '/platos/lomo-saltado.svg'),
  ('Ají de gallina', '/platos/aji-de-gallina.svg'),
  ('Gaseosa personal', '/platos/gaseosa-personal.svg'),
  ('Jarra de chicha morada', '/platos/jarra-chicha-morada.svg'),
  ('Limonada', '/platos/limonada.svg'),
  ('Suspiro a la limeña', '/platos/suspiro-limena.svg'),
  ('Arroz chaufa de pollo', '/platos/arroz-chaufa-pollo.svg'),
  ('Tallarín saltado', '/platos/tallarin-saltado.svg'),
  ('Anticuchos con papa', '/platos/anticuchos-con-papa.svg'),
  ('Arroz con pollo', '/platos/arroz-con-pollo.svg'),
  ('Papa rellena', '/platos/papa-rellena.svg'),
  ('Chicha morada personal', '/platos/chicha-morada-personal.svg'),
  ('Maracuyá frozen', '/platos/maracuya-frozen.svg'),
  ('Emoliente', '/platos/emoliente.svg'),
  ('Agua mineral', '/platos/agua-mineral.svg'),
  ('Café pasado', '/platos/cafe-pasado.svg'),
  ('Limonada frozen', '/platos/limonada-frozen.svg'),
  ('Picarones', '/platos/picarones.svg'),
  ('Mazamorra morada', '/platos/mazamorra-morada.svg'),
  ('Torta tres leches', '/platos/torta-tres-leches.svg'),
  ('Inca Kola 500 ml', '/platos/inca-kola-500.svg'),
  ('Coca-Cola 500 ml', '/platos/coca-cola-500.svg'),
  ('Sprite 500 ml', '/platos/sprite-500.svg')
) as v(nombre, imagen_url)
where lower(p.nombre) = lower(v.nombre)
  and p.imagen_url is null;

insert into productos (nombre, descripcion, categoria, precio)
select v.nombre, v.descripcion, v.categoria, v.precio
from (values
  ('Causa limeña de pollo', 'Papa amarilla prensada con limón y ají, rellena de pollo', 'Entradas', 16.00),
  ('Seco de res con frejoles', 'Guiso de res al culantro con frejoles y arroz', 'Platos de fondo', 28.00),
  ('Tallarín verde con bistec', 'Pasta en salsa de albahaca y espinaca con bistec', 'Platos de fondo', 26.00),
  ('Pollo broaster con papas', 'Pollo crocante acompañado de papas fritas y ensalada', 'Platos de fondo', 21.00),
  ('Chicharrón de pescado', 'Pescado crocante con yuca, sarza criolla y limón', 'Entradas', 28.00),
  ('Arroz tapado', 'Arroz sazonado relleno de carne molida y huevo', 'Platos de fondo', 22.00),
  ('Kola Inglesa 500 ml', 'Gaseosa sabor fresa, botella personal de 500 ml', 'Bebidas', 5.00),
  ('Fanta Naranja 500 ml', 'Gaseosa sabor naranja, botella personal de 500 ml', 'Bebidas', 5.00),
  ('Fanta Uva 500 ml', 'Gaseosa sabor uva, botella personal de 500 ml', 'Bebidas', 5.00),
  ('Pepsi 500 ml', 'Gaseosa sabor cola, botella personal de 500 ml', 'Bebidas', 5.00),
  ('Guaraná 500 ml', 'Gaseosa sabor guaraná, botella personal de 500 ml', 'Bebidas', 5.00),
  ('Kola Real 500 ml', 'Gaseosa sabor cola, botella personal de 500 ml', 'Bebidas', 4.50)
) as v(nombre, descripcion, categoria, precio)
where not exists (
  select 1 from productos p where lower(p.nombre) = lower(v.nombre)
);
