'use client'
import { useState } from 'react'
import BarraPersonal from '@/components/BarraPersonal'
import { accionPedido, usePolling } from '@/lib/usePolling'
import { soles } from '@/lib/format'

const METODOS = [
  { id: 'efectivo', nombre: 'Efectivo' },
  { id: 'yape', nombre: 'Yape' },
  { id: 'tarjeta', nombre: 'Tarjeta' },
]

function Items({ items }) {
  return (
    <ul>
      {items.map((it, i) => (
        <li key={i}><b>{it.cantidad}×</b> <span>{it.nombre}</span></li>
      ))}
    </ul>
  )
}

export default function CajaClient() {
  const { data, error, recargar } = usePolling('/api/staff/pedidos?vista=caja', 3000)
  const { data: mesas, error: errorMesas, recargar: recargarMesas } = usePolling('/api/caja/mesas', 5000)
  const [busqueda, setBusqueda] = useState('')
  const [ocupado, setOcupado] = useState(null)
  const [mesaOcupada, setMesaOcupada] = useState(null)
  const [errorMesa, setErrorMesa] = useState('')

  const q = busqueda.trim().toLowerCase()
  const coincide = (p) => !q || p.codigo.toLowerCase().includes(q) || String(p.mesa) === q
  const porCobrar = (data || []).filter((p) => p.estado === 'pendiente_pago' && coincide(p))
  const cobrados = (data || []).filter((p) => p.estado === 'pagado' && coincide(p)).reverse()

  async function ejecutar(p, accion, extra, pregunta) {
    if (!confirm(pregunta)) return
    setOcupado(p.id)
    await accionPedido(p.id, accion, extra)
    await recargar()
    setOcupado(null)
  }

  async function cambiarEstadoMesa(mesa, accion) {
    const pregunta = accion === 'solicitar_limpieza'
      ? `¿El cliente ya se retiró de la mesa ${mesa.numero}? Se solicitará su limpieza.`
      : `¿El personal confirmó que terminó de limpiar la mesa ${mesa.numero}?`
    if (!confirm(pregunta)) return
    setMesaOcupada(mesa.numero)
    setErrorMesa('')
    try {
      const r = await fetch('/api/caja/mesas', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ numero: mesa.numero, accion }),
      })
      const cuerpo = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(cuerpo.error || 'No se pudo actualizar la mesa.')
      await recargarMesas()
    } catch (e) {
      setErrorMesa(e instanceof Error ? e.message : 'No se pudo actualizar la mesa.')
    } finally {
      setMesaOcupada(null)
    }
  }

  const estadoMesaTexto = {
    libre: 'Libre',
    ocupada: 'Ocupada',
    limpieza_solicitada: 'Limpieza solicitada',
  }

  const panelMesas = (
    <>
      <div className="seccion-titulo">
        <h2>Mesas y códigos QR</h2>
        {mesas && <span className="etiqueta">{mesas.length}</span>}
      </div>
      {errorMesa && <p className="aviso" role="alert" style={{ marginBottom: 12 }}>{errorMesa}</p>}
      {mesas && mesas.length === 0 && <p className="vacio">No hay mesas activas.</p>}
      {!mesas && <p className="muted small">Cargando mesas…</p>}
      <div className="rejilla mesas-caja">
        {(mesas || []).map((mesa) => (
          <article className="mesa-caja" key={mesa.numero}>
            <img
              src={`/api/qr/${mesa.numero}`}
              alt={`Código QR de la mesa ${mesa.numero}`}
              width={144}
              height={144}
              loading="lazy"
            />
            <div className="mesa-caja-info">
              <strong>Mesa {mesa.numero}</strong>
              <span className={`etiqueta ${mesa.estado_limpieza === 'limpieza_solicitada' ? 'espera' : mesa.estado_limpieza === 'libre' ? 'pago' : ''}`}>
                {estadoMesaTexto[mesa.estado_limpieza] || 'Estado desconocido'}
              </span>
              {mesa.estado_limpieza === 'ocupada' && (
                <button
                  className="btn peligro chico"
                  disabled={mesaOcupada === mesa.numero}
                  onClick={() => cambiarEstadoMesa(mesa, 'solicitar_limpieza')}
                >
                  {mesaOcupada === mesa.numero ? 'Solicitando…' : 'Solicitar limpieza'}
                </button>
              )}
              {mesa.estado_limpieza === 'limpieza_solicitada' && (
                <button
                  className="btn ok chico"
                  disabled={mesaOcupada === mesa.numero}
                  onClick={() => cambiarEstadoMesa(mesa, 'liberar')}
                >
                  {mesaOcupada === mesa.numero ? 'Liberando…' : 'Liberar mesa'}
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  )

  return (
    <main className="personal">
      <BarraPersonal titulo="Caja" subtitulo="Cobra pedidos y administra las mesas." error={errorMesa || error || errorMesas} />

      <div className="campo" style={{ maxWidth: 360 }}>
        <label htmlFor="buscar">Buscar por código o mesa</label>
        <input
          id="buscar"
          className="input"
          placeholder="Ej. A-23 o 4"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          autoComplete="off"
        />
      </div>

      <div className="seccion-titulo">
        <h2>Por cobrar</h2>
        <span className="etiqueta espera">{porCobrar.length}</span>
      </div>
      {data && porCobrar.length === 0 && (
        <p className="vacio">{q ? 'Ningún pedido coincide con tu búsqueda.' : 'No hay pedidos esperando pago.'}</p>
      )}
      <div className="rejilla">
        {porCobrar.map((p) => (
          <article className="comanda atencion" key={p.id}>
            <div className="cabeza">
              <span className="cod">{p.codigo}</span>
              <span className="muted">Mesa {p.mesa}</span>
            </div>
            <Items items={p.items} />
            {p.nota && <p className="nota-cliente">{p.nota}</p>}
            <div className="row between">
              <strong style={{ fontSize: '1.5rem' }}>{soles(p.total)}</strong>
            </div>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              {METODOS.map((m) => (
                <button
                  key={m.id}
                  className="btn ok chico grow"
                  disabled={ocupado === p.id}
                  onClick={() => ejecutar(p, 'cobrar', { metodo: m.id }, `¿Cobraste ${soles(p.total)} con ${m.nombre}?`)}
                >
                  Cobrado: {m.nombre}
                </button>
              ))}
            </div>
            <button
              className="btn peligro chico"
              disabled={ocupado === p.id}
              onClick={() => ejecutar(p, 'anular', {}, `¿Cancelar el pedido ${p.codigo}?`)}
            >
              Cancelar pedido
            </button>
          </article>
        ))}
      </div>

      <div className="seccion-titulo">
        <h2>Cobrados, aún sin empezar en cocina</h2>
        <span className="etiqueta pago">{cobrados.length}</span>
      </div>
      {data && cobrados.length === 0 && <p className="vacio">Ningún pedido cobrado espera en cocina.</p>}
      <div className="rejilla">
        {cobrados.map((p) => (
          <article className="comanda" key={p.id}>
            <div className="cabeza">
              <span className="cod">{p.codigo}</span>
              <span className="muted">Mesa {p.mesa}</span>
            </div>
            <Items items={p.items} />
            <div className="row between">
              <strong>{soles(p.total)}</strong>
              <span className="etiqueta pago">{p.metodo_pago}</span>
            </div>
            <button
              className="btn peligro chico"
              disabled={ocupado === p.id}
              onClick={() => ejecutar(p, 'anular', {}, `¿Anular el pedido ${p.codigo}? Tendrás que devolver ${soles(p.total)}.`)}
            >
              Anular y devolver
            </button>
          </article>
        ))}
      </div>
      {panelMesas}
    </main>
  )
}
