'use client'
import { useEffect, useRef, useState } from 'react'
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

function IconoMesa() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6" y="6" width="20" height="14" rx="3" />
      <path d="M9 20v6m14-6v6M6 13h20" />
    </svg>
  )
}

export default function CajaClient() {
  const { data, error, recargar } = usePolling('/api/staff/pedidos?vista=caja', 3000)
  const { data: mesas, error: errorMesas, recargar: recargarMesas } = usePolling('/api/caja/mesas', 5000)
  const [busqueda, setBusqueda] = useState('')
  const [ocupado, setOcupado] = useState(null)
  const [mesaOcupada, setMesaOcupada] = useState(null)
  const [mesaSeleccionada, setMesaSeleccionada] = useState(null)
  const [errorMesa, setErrorMesa] = useState('')
  const botonCerrarMesa = useRef(null)
  const botonOrigenMesa = useRef(null)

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
      setMesaSeleccionada(cuerpo)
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
  const mesaModal = mesaSeleccionada
    ? mesas?.find((mesa) => mesa.numero === mesaSeleccionada.numero) || mesaSeleccionada
    : null
  const numeroMesaModal = mesaModal?.numero ?? null

  useEffect(() => {
    if (numeroMesaModal === null) {
      botonOrigenMesa.current?.focus()
      return
    }
    const alPresionarTecla = (evento) => {
      if (evento.key === 'Escape') setMesaSeleccionada(null)
    }
    document.addEventListener('keydown', alPresionarTecla)
    botonCerrarMesa.current?.focus()
    return () => document.removeEventListener('keydown', alPresionarTecla)
  }, [numeroMesaModal])

  const panelMesas = (
    <>
      <div className="seccion-titulo">
        <h2>Mesas y códigos QR</h2>
        {mesas && <span className="etiqueta">{mesas.length}</span>}
      </div>
      {errorMesa && <p className="aviso" role="alert" style={{ marginBottom: 12 }}>{errorMesa}</p>}
      {mesas && mesas.length === 0 && <p className="vacio">No hay mesas activas.</p>}
      {!mesas && <p className="muted small">Cargando mesas…</p>}
      <div className="mesas-caja">
        {(mesas || []).map((mesa) => (
          <button
            className="mesa-acceso"
            type="button"
            key={mesa.numero}
            onClick={(evento) => { botonOrigenMesa.current = evento.currentTarget; setErrorMesa(''); setMesaSeleccionada(mesa) }}
            aria-label={`Abrir mesa ${mesa.numero}, ${estadoMesaTexto[mesa.estado_limpieza] || 'estado desconocido'}, ver QR y acciones`}
          >
            <IconoMesa />
            <strong>Mesa {mesa.numero}</strong>
            <span className={`mesa-indicador ${mesa.estado_limpieza}`} aria-hidden="true" />
          </button>
        ))}
      </div>
    </>
  )

  return (
    <main className="personal">
      <BarraPersonal rol="caja" titulo="Caja" subtitulo="Cobra pedidos y administra las mesas." error={errorMesa || error || errorMesas} />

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

      {mesaModal && (
        <div className="mesa-modal-fondo" onMouseDown={(e) => { if (e.target === e.currentTarget) setMesaSeleccionada(null) }}>
          <section className="mesa-modal" role="dialog" aria-modal="true" aria-labelledby="mesa-modal-titulo">
            <button ref={botonCerrarMesa} className="mesa-modal-cerrar" type="button" aria-label="Cerrar" onClick={() => setMesaSeleccionada(null)}>×</button>
            <div className="mesa-qr-imprimir">
              <h2 id="mesa-modal-titulo">Mesa {mesaModal.numero}</h2>
              <img src={`/api/qr/${mesaModal.numero}`} alt={`Código QR de la mesa ${mesaModal.numero}`} width={240} height={240} />
              <p>Escanea para abrir el menú de esta mesa</p>
            </div>
            {errorMesa && <p className="aviso" role="alert" style={{ marginTop: 14 }}>{errorMesa}</p>}
            <div className="mesa-modal-acciones">
              <span className={`etiqueta ${mesaModal.estado_limpieza === 'limpieza_solicitada' ? 'espera' : mesaModal.estado_limpieza === 'libre' ? 'pago' : ''}`}>
                {estadoMesaTexto[mesaModal.estado_limpieza] || 'Estado desconocido'}
              </span>
              {mesaModal.estado_limpieza === 'ocupada' && (
                <button
                  className="btn peligro"
                  disabled={mesaOcupada === mesaModal.numero}
                  onClick={() => cambiarEstadoMesa(mesaModal, 'solicitar_limpieza')}
                >
                  {mesaOcupada === mesaModal.numero ? 'Solicitando…' : 'Solicitar limpieza'}
                </button>
              )}
              {mesaModal.estado_limpieza === 'limpieza_solicitada' && (
                <button
                  className="btn ok"
                  disabled={mesaOcupada === mesaModal.numero}
                  onClick={() => cambiarEstadoMesa(mesaModal, 'liberar')}
                >
                  {mesaOcupada === mesaModal.numero ? 'Liberando…' : 'Liberar mesa'}
                </button>
              )}
              <button className="btn aji" type="button" onClick={() => window.print()}>Imprimir QR</button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
