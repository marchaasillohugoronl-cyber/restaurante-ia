'use client'
import { useEffect, useState } from 'react'
import { usePolling } from '@/lib/usePolling'
import { emojiDe, foto, soles } from '@/lib/format'

function FotoPromo({ promo }) {
  const [fallo, setFallo] = useState(false)
  return promo.imagen_url && !fallo ? (
    <img src={foto(promo.imagen_url, 320)} alt="" loading="lazy" onError={() => setFallo(true)} />
  ) : (
    <span aria-hidden="true">{emojiDe(promo.categoria)}</span>
  )
}

const PASOS = [
  { estados: ['pendiente_pago'], titulo: 'Paga en caja', detalle: 'Dile tu código al cajero y paga el total.' },
  { estados: ['pagado', 'en_preparacion'], titulo: 'Lo estamos preparando', detalle: 'La cocina ya tiene tu pedido.' },
  { estados: ['listo'], titulo: 'Listo', detalle: 'El mesero lo está revisando para llevarlo.' },
  { estados: ['entregado'], titulo: 'En tu mesa', detalle: '¡Buen provecho!' },
]

export default function PedidoClient({ token }) {
  const { data: p, error, recargar, setData: setPedido } = usePolling(`/api/pedidos/${token}`, 3000)
  const [cancelando, setCancelando] = useState(false)
  const [errorCancelar, setErrorCancelar] = useState('')
  const [promos, setPromos] = useState([])
  const [cargandoPromos, setCargandoPromos] = useState(false)
  const [agregandoPromo, setAgregandoPromo] = useState(null)
  const [estadoPromo, setEstadoPromo] = useState('')
  const [errorPromo, setErrorPromo] = useState('')
  const [estrellas, setEstrellas] = useState(0)
  const [guardandoCalificacion, setGuardandoCalificacion] = useState(false)
  const [errorCalificacion, setErrorCalificacion] = useState('')
  const idsPedido = p?.items?.map((item) => Number(item.producto_id)).filter(Number.isInteger).join(',') || ''

  useEffect(() => {
    if (p?.estado !== 'pendiente_pago' || !idsPedido) {
      setPromos([])
      setCargandoPromos(false)
      return
    }
    let vigente = true
    setCargandoPromos(true)
    fetch(`/api/sugerencias?ids=${idsPedido}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : []))
      .then((resultado) => { if (vigente) setPromos(resultado) })
      .catch(() => { if (vigente) setPromos([]) })
      .finally(() => { if (vigente) setCargandoPromos(false) })
    return () => { vigente = false }
  }, [p?.estado, idsPedido])

  async function cancelar() {
    if (!confirm('¿Cancelar este pedido?')) return
    setCancelando(true)
    setErrorCancelar('')
    try {
      const r = await fetch(`/api/pedidos/${token}/cancelar`, { method: 'POST' })
      if (!r.ok) setErrorCancelar((await r.json()).error || 'No se pudo cancelar')
      await recargar()
    } catch {
      setErrorCancelar('Sin conexión. Intenta de nuevo.')
    } finally {
      setCancelando(false)
    }
  }

  async function agregarPromo(promo) {
    if (agregandoPromo !== null) return
    setAgregandoPromo(promo.id)
    setEstadoPromo('')
    setErrorPromo('')
    try {
      const r = await fetch(`/api/pedidos/${token}/agregar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productoId: promo.id }),
      })
      const cuerpo = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(cuerpo.error || 'No se pudo agregar al pedido.')
      setPedido(cuerpo)
      setPromos((actuales) => actuales.filter((item) => item.id !== promo.id))
      setEstadoPromo(`Agregado. Nuevo total a pagar en caja: ${soles(cuerpo.total)}.`)
    } catch (e) {
      setErrorPromo(e instanceof Error ? e.message : 'No se pudo agregar al pedido. Intenta de nuevo.')
      await recargar()
    } finally {
      setAgregandoPromo(null)
    }
  }

  async function calificar() {
    if (estrellas < 1 || guardandoCalificacion) return
    setGuardandoCalificacion(true)
    setErrorCalificacion('')
    try {
      const r = await fetch(`/api/pedidos/${token}/calificar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estrellas }),
      })
      const cuerpo = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(cuerpo.error || 'No se pudo guardar tu calificación.')
      setPedido(cuerpo)
    } catch (e) {
      setErrorCalificacion(e instanceof Error ? e.message : 'No se pudo guardar tu calificación.')
    } finally {
      setGuardandoCalificacion(false)
    }
  }

  if (error && !p) {
    return (
      <main className="cliente">
        <h1>No encontramos tu pedido</h1>
        <p className="muted" style={{ marginTop: 8 }}>{error}</p>
      </main>
    )
  }

  if (!p) {
    return (
      <main className="cliente">
        <p className="muted">Cargando tu pedido…</p>
      </main>
    )
  }

  if (p.estado === 'cancelado') {
    return (
      <main className="cliente">
        <h1>Pedido cancelado</h1>
        <p className="muted" style={{ margin: '8px 0 18px' }}>
          El pedido {p.codigo} se canceló (por ti, por caja o por falta de pago a tiempo). No se cobró nada.
        </p>
        <a className="btn aji" href={`/mesa/${p.mesa}`}>Hacer un pedido nuevo</a>
      </main>
    )
  }

  const actual = PASOS.findIndex((paso) => paso.estados.includes(p.estado))
  const minutos = Math.ceil((p.segundos_restantes || 0) / 60)

  return (
    <main className="cliente">
      <div className="ticket">
        <div className="small" style={{ fontWeight: 700 }}>Mesa {p.mesa} · Tu código</div>
        <div className="codigo" aria-label={`Código ${p.codigo}`}>{p.codigo}</div>
        <div className="corte">
          <div className="small">Total a pagar</div>
          <div className="monto">{soles(p.total)}</div>
        </div>
      </div>

      {p.estado === 'pendiente_pago' && (
        <div className="stack" style={{ marginBottom: 18 }}>
          <p>
            <strong>Acércate a caja, di tu código y paga {soles(p.total)}.</strong> Cuando el cajero confirme,
            tu pedido pasa a cocina y esta pantalla se actualiza sola.
          </p>
          <p className="muted small">Si no pagas en {minutos} {minutos === 1 ? 'minuto' : 'minutos'}, el pedido se cancela solo.</p>
          {errorCancelar && <p className="aviso" role="alert">{errorCancelar}</p>}
          <button className="btn peligro" onClick={cancelar} disabled={cancelando}>
            {cancelando ? 'Cancelando…' : 'Cancelar pedido'}
          </button>
        </div>
      )}

      <div className="pasos" aria-label="Estado del pedido">
        {PASOS.map((paso, i) => (
          <div key={paso.titulo} className={`paso ${i < actual ? 'hecho' : ''} ${i === actual ? 'actual' : ''}`}>
            <span className="punto" aria-hidden="true" />
            <div>
              <div>{paso.titulo}</div>
              {i === actual && <div className="muted small" style={{ fontWeight: 400 }}>{paso.detalle}</div>}
            </div>
          </div>
        ))}
      </div>

      {p.estado === 'entregado' && (
        <section className="calificacion-pedido" aria-labelledby="calificacion-titulo">
          <h2 id="calificacion-titulo">¿Cómo estuvo tu pedido?</h2>
          {p.calificacion ? (
            <>
              <div className="calificacion-estrellas" aria-label={`Tu calificación: ${p.calificacion} de 5 estrellas`}>
                {[1, 2, 3, 4, 5].map((valor) => (
                  <span className={valor <= p.calificacion ? 'seleccionada' : ''} key={valor} aria-hidden="true">★</span>
                ))}
              </div>
              <p className="muted small">¡Gracias por compartir tu opinión!</p>
            </>
          ) : (
            <>
              <p className="muted small">Califica tu experiencia del 1 al 5.</p>
              <div className="calificacion-estrellas" role="group" aria-label="Elige una calificación de estrellas">
                {[1, 2, 3, 4, 5].map((valor) => (
                  <button
                    type="button"
                    className={valor <= estrellas ? 'seleccionada' : ''}
                    key={valor}
                    aria-label={`${valor} ${valor === 1 ? 'estrella' : 'estrellas'}`}
                    aria-pressed={estrellas === valor}
                    onClick={() => setEstrellas(valor)}
                  >
                    ★
                  </button>
                ))}
              </div>
              {errorCalificacion && <p className="aviso" role="alert">{errorCalificacion}</p>}
              <button type="button" className="btn aji chico" disabled={estrellas === 0 || guardandoCalificacion} onClick={calificar}>
                {guardandoCalificacion ? 'Enviando…' : 'Enviar calificación'}
              </button>
            </>
          )}
        </section>
      )}

      <h2 style={{ marginBottom: 8 }}>Tu pedido</h2>
      {p.items.map((it, i) => (
        <div className="resumen-linea" key={`${it.producto_id}-${i}`}>
          <span>{it.cantidad} × {it.nombre}</span>
        </div>
      ))}
      {p.nota && <p className="muted small" style={{ marginTop: 10 }}>Nota: {p.nota}</p>}

      {p.estado === 'pendiente_pago' && (
        <section className="promos-pedido" aria-label="Promos para agregar">
          {estadoPromo && <p className="promo-estado" role="status" aria-live="polite">{estadoPromo}</p>}
          {errorPromo && <p className="aviso" role="alert">{errorPromo}</p>}
          {promos.length > 0 ? (
            <div className="promos-lista">
              {promos.map((promo) => (
                <article className="promo-pedido" key={promo.id}>
                  <div className="promo-pedido-foto"><FotoPromo promo={promo} /></div>
                  <div className="promo-pedido-info">
                    <strong>{promo.nombre}</strong>
                    <span className="muted small">{promo.motivo}</span>
                    <strong className="precio">{soles(promo.precio)}</strong>
                  </div>
                  <button
                    className="promo-agregar"
                    disabled={agregandoPromo !== null}
                    onClick={() => agregarPromo(promo)}
                  >
                    {agregandoPromo === promo.id ? 'Agregando…' : <><span aria-hidden="true">＋</span> Agregar</>}
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <p className="muted small">{cargandoPromos ? 'Buscando opciones para tu pedido…' : 'No hay extras disponibles por ahora.'}</p>
          )}
        </section>
      )}

      {error && <p className="muted small" style={{ marginTop: 12 }}>{error}</p>}
    </main>
  )
}
