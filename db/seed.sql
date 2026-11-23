-- Datos de ejemplo. Solo se cargan si las tablas están vacías.

insert into mesas (numero)
select g from generate_series(1, 10) g
on conflict (numero) do nothing;

insert into productos (nombre, descripcion, categoria, precio)
select * from (values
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
where not exists (select 1 from productos)
