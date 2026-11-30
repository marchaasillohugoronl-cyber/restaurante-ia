// Toda la lógica de base de datos. Recibe el cliente `sql` de Neon (inyectado en lib/db.js).
import { randomUUID } from 'node:crypto'

export class ErrorNegocio extends Error {
  constructor(mensaje, status = 400) {
    super(mensaje)
    this.status = status
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'

export const VISTAS = {
  caja: ['pendiente_pago', 'pagado'],
  cocina: ['pagado', 'en_preparacion'],
  mesero: ['en_preparacion', 'listo'],
}

// Cada acción: qué roles pueden hacerla, la sentencia y sus parámetros.
export const ACCIONES = {
  cobrar: {
    roles: ['caja'],
    sql: `update pedidos set estado = 'pagado', metodo_pago = $2, pagado_at = now()
          where id = $1 and estado = 'pendiente_pago'
            and exists (
              select 1 from mesas m
              where m.numero = pedidos.mesa and m.estado_limpieza <> 'limpieza_solicitada'
            )
          returning id, estado`,
    params: (id, metodo) => [id, metodo],
  },
  anular: {
    roles: ['caja'],
    sql: `update pedidos set estado = 'cancelado', cancelado_at = now()
          where id = $1 and estado in ('pendiente_pago', 'pagado') returning id, estado`,
    params: (id) => [id],
  },
  preparar: {
    roles: ['cocina'],
    sql: `update pedidos set estado = 'en_preparacion', preparacion_at = now()
          where id = $1 and estado = 'pagado' returning id, estado`,
    params: (id) => [id],
  },
  listo: {
    roles: ['cocina'],
    sql: `update pedidos set estado = 'listo', listo_at = now()
          where id = $1 and estado = 'en_preparacion' returning id, estado`,
    params: (id) => [id],
  },
  entregar: {
    roles: ['mesero'],
    sql: `update pedidos set estado = 'entregado', entregado_at = now()
          where id = $1 and estado = 'listo' returning id, estado`,
    params: (id) => [id],
  },
}

const COLUMNAS_PEDIDO = `p.id, p.codigo, p.mesa, p.estado, p.total::float8 as total, p.metodo_pago, p.nota,
  p.created_at, p.pagado_at, p.preparacion_at, p.listo_at, p.calificacion,
  coalesce(json_agg(json_build_object('producto_id', i.producto_id, 'nombre', i.nombre, 'cantidad', i.cantidad) order by i.id), '[]'::json) as items`

export function makeData(sql) {
  const MINUTOS_EXPIRA = Number(process.env.MINUTOS_EXPIRA_PAGO || 15)

  async function filas(texto, params = []) {
    return await sql.query(texto, params)
  }

  // Cancela los pedidos que llevan demasiado tiempo sin pagarse.
  async function expirarPendientes() {
    await filas(
      `update pedidos set estado = 'cancelado', cancelado_at = now()
       where estado = 'pendiente_pago' and created_at < now() - make_interval(mins => $1::int)`,
      [MINUTOS_EXPIRA]
    )
  }

  async function menu() {
    return await filas(
      `select id, nombre, descripcion, categoria, precio::float8 as precio, imagen_url
       from productos where disponible order by id`
    )
  }

  async function crearPedido({ mesa, items, nota }) {
    const numeroMesa = Number(mesa)
    if (!Number.isInteger(numeroMesa) || numeroMesa < 1) throw new ErrorNegocio('Mesa no válida')
    if (!Array.isArray(items) || items.length === 0) throw new ErrorNegocio('Agrega al menos un producto')
    if (items.length > 30) throw new ErrorNegocio('Demasiados productos en un solo pedido')

    // Junta líneas repetidas y valida cantidades.
    const lineas = new Map()
    for (const it of items) {
      const id = Number(it?.productoId)
      const cantidad = Number(it?.cantidad)
      if (!Number.isInteger(id) || !Number.isInteger(cantidad) || cantidad < 1 || cantidad > 20) {
        throw new ErrorNegocio('Producto o cantidad no válidos')
      }
      const previa = lineas.get(id)
      lineas.set(id, {
        cantidad: Math.min(20, (previa?.cantidad || 0) + cantidad),
        sugerido: Boolean(previa?.sugerido || it.sugerido),
      })
    }

    await expirarPendientes()

    const mesas = await filas(`select numero, estado_limpieza from mesas where numero = $1 and activa`, [numeroMesa])
    if (mesas.length === 0) throw new ErrorNegocio('Esa mesa no existe', 404)
    if (mesas[0].estado_limpieza === 'limpieza_solicitada') {
      throw new ErrorNegocio('Esta mesa está en limpieza y todavía no está disponible.', 409)
    }

    const pendientes = await filas(
      `select count(*)::int as n from pedidos where mesa = $1 and estado = 'pendiente_pago'`,
      [numeroMesa]
    )
    if (pendientes[0].n >= 3) {
      throw new ErrorNegocio('Esta mesa ya tiene pedidos esperando pago. Págalos en caja o cancélalos primero.', 429)
    }

    const ids = [...lineas.keys()]
    const productos = await filas(
      `select id, nombre, (precio * 100)::int as centavos from productos where id = any($1::int[]) and disponible`,
      [ids]
    )
    if (productos.length !== ids.length) {
      throw new ErrorNegocio('Alguno de los productos ya no está disponible. Revisa tu pedido.', 409)
    }

    let totalCentavos = 0
    const detalle = productos.map((p) => {
      const l = lineas.get(p.id)
      totalCentavos += p.centavos * l.cantidad
      return { id: p.id, nombre: p.nombre, precio: p.centavos / 100, cantidad: l.cantidad, sugerido: l.sugerido }
    })
    const total = totalCentavos / 100
    const notaLimpia = typeof nota === 'string' ? nota.trim().slice(0, 200) || null : null

    for (let intento = 0; intento < 10; intento++) {
      const codigo = `${LETRAS[Math.floor(Math.random() * LETRAS.length)]}-${Math.floor(10 + Math.random() * 90)}`
      const token = randomUUID()
      try {
        await sql.transaction((txn) => [
          txn.query(
            `update mesas set estado_limpieza = 'ocupada'
             where numero = $1 and activa and estado_limpieza <> 'limpieza_solicitada'`,
            [numeroMesa]
          ),
          txn.query(
            `insert into pedidos (codigo, token, mesa, total, nota)
             select $1, $2::uuid, $3, $4, $5
             where exists (
               select 1 from mesas where numero = $3 and activa and estado_limpieza = 'ocupada'
             )`,
            [codigo, token, numeroMesa, total, notaLimpia]
          ),
          ...detalle.map((d) =>
            txn.query(
              `insert into pedido_items (pedido_id, producto_id, nombre, precio_unitario, cantidad, sugerido)
               select id, $2, $3, $4, $5, $6 from pedidos where token = $1::uuid`,
              [token, d.id, d.nombre, d.precio, d.cantidad, d.sugerido]
            )
          ),
        ])
        const creado = await filas(`select id from pedidos where token = $1::uuid`, [token])
        if (creado.length === 0) {
          const estadoMesa = await filas(`select estado_limpieza from mesas where numero = $1 and activa`, [numeroMesa])
          if (estadoMesa[0]?.estado_limpieza === 'limpieza_solicitada') {
            throw new ErrorNegocio('Esta mesa está en limpieza y todavía no está disponible.', 409)
          }
          throw new ErrorNegocio('Esa mesa ya no está disponible. Elige otra mesa.', 409)
        }
        return { token, codigo, total }
      } catch (e) {
        if (e?.code === '23505') continue // código repetido entre pedidos activos: probar otro
        throw e
      }
    }
    throw new ErrorNegocio('No se pudo generar el código del pedido. Intenta de nuevo.', 503)
  }

  async function pedidoPorToken(token) {
    if (!UUID.test(token)) throw new ErrorNegocio('Pedido no encontrado', 404)
    await expirarPendientes()
    const r = await filas(
      `select ${COLUMNAS_PEDIDO},
         greatest(0, extract(epoch from (p.created_at + make_interval(mins => $2::int) - now())))::int as segundos_restantes
       from pedidos p join pedido_items i on i.pedido_id = p.id
       where p.token = $1::uuid group by p.id`,
      [token, MINUTOS_EXPIRA]
    )
    if (r.length === 0) throw new ErrorNegocio('Pedido no encontrado', 404)
    return r[0]
  }

  async function cancelarPorToken(token) {
    if (!UUID.test(token)) throw new ErrorNegocio('Pedido no encontrado', 404)
    const r = await filas(
      `update pedidos set estado = 'cancelado', cancelado_at = now()
      where token = $1::uuid and estado = 'pendiente_pago' returning id`,
      [token]
    )
    if (r.length === 0) {
      throw new ErrorNegocio('Este pedido ya no se puede cancelar desde aquí. Si ya pagaste, pide ayuda en caja.', 409)
    }
  }

  async function calificarPedido(token, estrellas) {
    if (!UUID.test(token)) throw new ErrorNegocio('Pedido no encontrado', 404)
    const valor = Number(estrellas)
    if (!Number.isInteger(valor) || valor < 1 || valor > 5) {
      throw new ErrorNegocio('Elige una calificación de 1 a 5 estrellas')
    }

    const r = await filas(
      `update pedidos set calificacion = $2
       where token = $1::uuid and estado = 'entregado' and calificacion is null
       returning calificacion`,
      [token, valor]
    )
    if (r.length > 0) return r[0]

    const pedido = await filas(
      `select estado, calificacion from pedidos where token = $1::uuid`,
      [token]
    )
    if (pedido.length === 0) throw new ErrorNegocio('Pedido no encontrado', 404)
    if (pedido[0].estado !== 'entregado') {
      throw new ErrorNegocio('Podrás calificar cuando el pedido llegue a tu mesa.', 409)
    }
    if (pedido[0].calificacion !== null) return { calificacion: pedido[0].calificacion }
    throw new ErrorNegocio('No se pudo guardar la calificación. Intenta de nuevo.', 409)
  }

  async function agregarProductoPedido(token, productoId) {
    if (!UUID.test(token)) throw new ErrorNegocio('Pedido no encontrado', 404)
    const id = Number(productoId)
    if (!Number.isInteger(id) || id < 1) throw new ErrorNegocio('Producto no válido')

    await expirarPendientes()

    // Bloquea el pedido mientras se agrega el producto. El total y la línea se
    // guardan juntos y la operación se ordena con el cambio de estado a pagado.
    const agregado = await filas(
      `with pedido_bloqueado as materialized (
         select id from pedidos where token = $1::uuid for update
       ), producto_disponible as materialized (
         select id, nombre, precio from productos where id = $2::int and disponible
       ), actualizado as (
         update pedidos p
         set total = p.total + (pd.precio * $3::int)
         from pedido_bloqueado pb cross join producto_disponible pd
         where p.id = pb.id and p.estado = 'pendiente_pago'
           and p.created_at >= now() - make_interval(mins => $4::int)
           and not exists (
             select 1 from pedido_items i
             where i.pedido_id = p.id and i.producto_id = pd.id
             group by i.pedido_id, i.producto_id having sum(i.cantidad) >= 20
           )
           and (
             exists (select 1 from pedido_items i where i.pedido_id = p.id and i.producto_id = pd.id)
             or (select count(distinct i.producto_id) from pedido_items i where i.pedido_id = p.id) < 30
           )
         returning p.id, p.total::float8 as total
       ), linea_actualizada as (
         update pedido_items i
         set cantidad = i.cantidad + $3::int, sugerido = true
         from actualizado a, producto_disponible pd
         where i.pedido_id = a.id and i.producto_id = pd.id and i.precio_unitario = pd.precio
         returning i.pedido_id
       ), linea_insertada as (
         insert into pedido_items (pedido_id, producto_id, nombre, precio_unitario, cantidad, sugerido)
         select a.id, pd.id, pd.nombre, pd.precio, $3::int, true
         from actualizado a cross join producto_disponible pd
         where not exists (
           select 1 from pedido_items i
           where i.pedido_id = a.id and i.producto_id = pd.id and i.precio_unitario = pd.precio
         )
         returning pedido_id
       )
       select a.total
       from actualizado a
       where exists (select 1 from linea_actualizada i where i.pedido_id = a.id)
          or exists (select 1 from linea_insertada i where i.pedido_id = a.id)`,
      [token, id, 1, MINUTOS_EXPIRA]
    )

    if (agregado.length > 0) return agregado[0]

    const pedidos = await filas(
      `select p.estado,
         (select coalesce(sum(i.cantidad), 0) from pedido_items i where i.pedido_id = p.id and i.producto_id = $2::int) >= 20 as limite_producto,
         (select count(distinct i.producto_id) from pedido_items i where i.pedido_id = p.id) >= 30 as limite_lineas
       from pedidos p where p.token = $1::uuid`,
      [token, id]
    )
    if (pedidos.length === 0) throw new ErrorNegocio('Pedido no encontrado', 404)
    if (pedidos[0].estado !== 'pendiente_pago') {
      throw new ErrorNegocio('Este pedido ya no está pendiente de pago y no admite productos nuevos.', 409)
    }
    if (pedidos[0].limite_producto) throw new ErrorNegocio('Ya agregaste el máximo de 20 unidades de este producto.', 409)
    if (pedidos[0].limite_lineas) throw new ErrorNegocio('Este pedido ya tiene el máximo de 30 productos distintos.', 409)

    const disponible = await filas(`select id from productos where id = $1::int and disponible`, [id])
    if (disponible.length === 0) throw new ErrorNegocio('Este producto ya no está disponible.', 409)
    throw new ErrorNegocio('No se pudo agregar el producto. Actualiza el pedido e intenta de nuevo.', 409)
  }

  async function listarStaff(vista) {
    const estados = VISTAS[vista]
    if (!estados) throw new ErrorNegocio('Vista no válida')
    await expirarPendientes()
    return await filas(
      `select ${COLUMNAS_PEDIDO}
       from pedidos p join pedido_items i on i.pedido_id = p.id
       where p.estado = any($1::text[])
       group by p.id
       order by coalesce(p.pagado_at, p.created_at), p.id`,
      [estados]
    )
  }

  async function transicion(id, accion, metodo) {
    const a = ACCIONES[accion]
    if (!a) throw new ErrorNegocio('Acción no válida')
    const pedidoId = Number(id)
    if (!Number.isInteger(pedidoId)) throw new ErrorNegocio('Pedido no válido')
    if (accion === 'cobrar' && !['efectivo', 'yape', 'tarjeta'].includes(metodo)) {
      throw new ErrorNegocio('Elige cómo pagó el cliente')
    }
    const r = await filas(a.sql, a.params(pedidoId, metodo))
    if (r.length === 0) {
      if (accion === 'cobrar') {
        const mesa = await filas(
          `select m.estado_limpieza from pedidos p join mesas m on m.numero = p.mesa
           where p.id = $1 and p.estado = 'pendiente_pago'`,
          [pedidoId]
        )
        if (mesa[0]?.estado_limpieza === 'limpieza_solicitada') {
          throw new ErrorNegocio('No se puede cobrar: la mesa está en proceso de limpieza.', 409)
        }
      }
      throw new ErrorNegocio('Otra persona ya cambió este pedido. Se actualizó la lista.', 409)
    }
    return r[0]
  }

  // Sugerencias: primero lo que otros clientes pidieron junto con estos productos.
  // Si todavía hay pocos datos y no hay bebida en el pedido, propone las bebidas más vendidas.
  async function sugerencias(ids) {
    const lista = [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 30)
    if (lista.length === 0) return []

    const juntos = await filas(
      `select p.id, p.nombre, p.categoria, p.precio::float8 as precio, p.imagen_url, count(*)::int as veces
       from pedido_items a
       join pedido_items b on b.pedido_id = a.pedido_id and b.producto_id <> a.producto_id
       join pedidos o on o.id = a.pedido_id and o.estado not in ('pendiente_pago', 'cancelado')
       join productos p on p.id = b.producto_id and p.disponible
       where a.producto_id = any($1::int[]) and b.producto_id <> all($1::int[])
       group by p.id
       order by veces desc, p.id
       limit 3`,
      [lista]
    )
    if (juntos.length > 0) return juntos.map((s) => ({ ...s, motivo: 'Lo piden junto con tu pedido' }))

    const conBebida = await filas(
      `select 1 from productos where id = any($1::int[]) and categoria ilike 'bebida%' limit 1`,
      [lista]
    )
    if (conBebida.length === 0) {
      const bebidas = await filas(
        `select p.id, p.nombre, p.categoria, p.precio::float8 as precio, p.imagen_url,
           coalesce((select sum(i.cantidad) from pedido_items i where i.producto_id = p.id), 0)::int as veces
         from productos p
         where p.disponible and p.categoria ilike 'bebida%'
         order by veces desc, p.precio, p.id
         limit 2`
      )
      if (bebidas.length > 0) return bebidas.map((s) => ({ ...s, motivo: 'Para acompañar' }))
    }

    const populares = await filas(
      `select p.id, p.nombre, p.categoria, p.precio::float8 as precio, p.imagen_url,
         coalesce(sum(i.cantidad) filter (where o.id is not null), 0)::int as veces
       from productos p
       left join pedido_items i on i.producto_id = p.id
       left join pedidos o on o.id = i.pedido_id and o.estado not in ('pendiente_pago', 'cancelado')
       where p.disponible and p.id <> all($1::int[])
       group by p.id
       order by veces desc, p.precio, p.id
       limit 3`,
      [lista]
    )
    return populares.map((s) => ({ ...s, motivo: 'Recomendado para tu pedido' }))
  }

  // ---- Administración ----
  async function productosAdmin() {
    return await filas(
      `select id, nombre, descripcion, categoria, precio::float8 as precio, imagen_url, disponible
       from productos order by id`
    )
  }

  function validarProducto(d, parcial = false) {
    const salida = {}
    if (!parcial || d.nombre !== undefined) {
      const v = String(d.nombre ?? '').trim()
      if (!v || v.length > 80) throw new ErrorNegocio('El nombre es obligatorio (máximo 80 letras)')
      salida.nombre = v
    }
    if (!parcial || d.categoria !== undefined) {
      const v = String(d.categoria ?? '').trim()
      if (!v || v.length > 40) throw new ErrorNegocio('La categoría es obligatoria (máximo 40 letras)')
      salida.categoria = v
    }
    if (!parcial || d.precio !== undefined) {
      const v = Number(d.precio)
      if (!Number.isFinite(v) || v < 0 || v > 9999) throw new ErrorNegocio('El precio no es válido')
      salida.precio = Math.round(v * 100) / 100
    }
    if (d.descripcion !== undefined) salida.descripcion = String(d.descripcion || '').trim().slice(0, 300) || null
    if (d.imagen_url !== undefined) {
      const v = String(d.imagen_url || '').trim()
      const imagenDemoLocal = /^\/platos\/[a-z0-9-]+\.svg$/.test(v)
      if (v && !/^https:\/\//.test(v) && !imagenDemoLocal) throw new ErrorNegocio('La imagen debe ser una URL https o una imagen local del menú demo')
      salida.imagen_url = v || null
    }
    if (d.disponible !== undefined) salida.disponible = Boolean(d.disponible)
    return salida
  }

  async function crearProducto(datos) {
    const d = validarProducto(datos)
    const r = await filas(
      `insert into productos (nombre, descripcion, categoria, precio, imagen_url, disponible)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [d.nombre, d.descripcion ?? null, d.categoria, d.precio, d.imagen_url ?? null, d.disponible ?? true]
    )
    return r[0]
  }

  async function actualizarProducto(id, datos) {
    const pid = Number(id)
    if (!Number.isInteger(pid)) throw new ErrorNegocio('Producto no válido')
    const d = validarProducto(datos, true)
    const columnas = Object.keys(d)
    if (columnas.length === 0) throw new ErrorNegocio('No hay nada que cambiar')
    const sets = columnas.map((c, i) => `${c} = $${i + 2}`).join(', ')
    const r = await filas(`update productos set ${sets} where id = $1 returning id`, [pid, ...columnas.map((c) => d[c])])
    if (r.length === 0) throw new ErrorNegocio('Producto no encontrado', 404)
  }

  async function eliminarProducto(id) {
    const pid = Number(id)
    if (!Number.isInteger(pid)) throw new ErrorNegocio('Producto no válido')
    try {
      const r = await filas(`delete from productos where id = $1 returning id`, [pid])
      if (r.length) return { eliminado: true }
    } catch (e) {
      // Los pedidos guardan una referencia al producto; en ese caso lo archivamos.
      if (e.code !== '23503') throw e
    }

    // Conserva los productos que aparecen en pedidos anteriores para mantener el historial.
    const archivado = await filas(`update productos set disponible = false where id = $1 returning id`, [pid])
    if (!archivado.length) throw new ErrorNegocio('Producto no encontrado', 404)
    return { eliminado: false, archivado: true }
  }

  async function mesas() {
    return await filas(`select numero, activa from mesas order by numero`)
  }

  async function mesasCaja() {
    // Recupera las mesas que ya tenían pedidos en curso antes de activar este estado.
    await filas(
      `update mesas m set estado_limpieza = 'ocupada'
       where m.activa and m.estado_limpieza = 'libre'
         and exists (
           select 1 from pedidos p
           where p.mesa = m.numero and p.estado in ('pendiente_pago', 'pagado', 'en_preparacion', 'listo')
         )`
    )
    return await filas(
      `select numero, estado_limpieza from mesas where activa order by numero`
    )
  }

  async function limpiezasMesero() {
    return await filas(
      `select numero from mesas
       where activa and estado_limpieza = 'limpieza_solicitada'
       order by numero`
    )
  }

  async function marcarMesaLimpia(numero) {
    return await actualizarMesaCaja(numero, 'liberar')
  }

  async function actualizarMesaCaja(numero, accion) {
    const n = Number(numero)
    if (!Number.isInteger(n) || n < 1) throw new ErrorNegocio('Mesa no válida')
    const cambios = {
      solicitar_limpieza: { desde: 'ocupada', hacia: 'limpieza_solicitada' },
      liberar: { desde: 'limpieza_solicitada', hacia: 'libre' },
    }
    const cambio = cambios[accion]
    if (!cambio) throw new ErrorNegocio('Acción de mesa no válida')

    if (accion === 'solicitar_limpieza') {
      const pedidosActivos = await filas(
        `select 1 from pedidos
         where mesa = $1 and estado in ('pendiente_pago', 'pagado', 'en_preparacion', 'listo')
         limit 1`,
        [n]
      )
      if (pedidosActivos.length > 0) {
        throw new ErrorNegocio('Resuelve los pedidos pendientes antes de solicitar la limpieza.', 409)
      }
    }

    if (accion === 'liberar') {
      const pedidosActivos = await filas(
        `select 1 from pedidos
         where mesa = $1 and estado in ('pendiente_pago', 'pagado', 'en_preparacion', 'listo')
         limit 1`,
        [n]
      )
      if (pedidosActivos.length > 0) {
        throw new ErrorNegocio('La mesa todavía tiene pedidos pendientes o en preparación.', 409)
      }
    }

    const r = await filas(
      `update mesas set estado_limpieza = $3
       where numero = $1 and activa and estado_limpieza = $2
       returning numero, estado_limpieza`,
      [n, cambio.desde, cambio.hacia]
    )
    if (r.length > 0) return r[0]

    const mesa = await filas(`select activa, estado_limpieza from mesas where numero = $1`, [n])
    if (mesa.length === 0 || !mesa[0].activa) throw new ErrorNegocio('Mesa no encontrada', 404)
    if (accion === 'solicitar_limpieza') {
      throw new ErrorNegocio('Solo puedes solicitar la limpieza de una mesa ocupada.', 409)
    }
    throw new ErrorNegocio('La mesa no tiene una limpieza pendiente.', 409)
  }

  async function definirMesas(cantidad) {
    const n = Number(cantidad)
    if (!Number.isInteger(n) || n < 1 || n > 200) throw new ErrorNegocio('Elige entre 1 y 200 mesas')
    await sql.transaction((txn) => [
      txn.query(`insert into mesas (numero) select g from generate_series(1, $1::int) g on conflict (numero) do nothing`, [n]),
      txn.query(`update mesas set activa = (numero <= $1::int)`, [n]),
    ])
  }

  return {
    menu, crearPedido, pedidoPorToken, cancelarPorToken, calificarPedido, agregarProductoPedido,
    listarStaff, transicion, sugerencias,
    productosAdmin, crearProducto, actualizarProducto, eliminarProducto, mesas, mesasCaja, limpiezasMesero, marcarMesaLimpia, actualizarMesaCaja,
    definirMesas, expirarPendientes,
  }
}
