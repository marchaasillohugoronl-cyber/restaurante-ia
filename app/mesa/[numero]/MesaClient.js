'use client'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { emojiDe, foto, soles } from '@/lib/format'

function Contador({ cantidad, onMas, onMenos, nombre }) {
  if (cantidad === 0) {
    return (
      <button className="btn chico primario" onClick={onMas} aria-label={`Agregar ${nombre}`}>
        Agregar
      </button>
    )
  }
  return (
    <div className="contador">
      <button onClick={onMenos} aria-label={`Quitar uno de ${nombre}`}>−</button>
      <span aria-live="polite">{cantidad}</span>
      <button className="mas" onClick={onMas} aria-label={`Agregar uno más de ${nombre}`}>+</button>
    </div>
  )
}

function Imagen({ plato, tamano = 84 }) {
  return plato.imagen_url ? (
    <img className="foto" src={foto(plato.imagen_url, 200)} alt="" width={tamano} height={tamano} loading="lazy" />
  ) : (
    <div className="foto" aria-hidden="true">{emojiDe(plato.categoria)}</div>
  )
}

export default function MesaClient({ mesa }) {
  const router = useRouter()
  const [menu, setMenu] = useState(null)
  const [errorMenu, setErrorMenu] = useState('')
  const [carrito, setCarrito] = useState({}) // { [id]: { cantidad, sugerido } }
  const [vista, setVista] = useState('menu')
  const [sugeridos, setSugeridos] = useState([])
  const [nota, setNota] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [pedidoAnterior, setPedidoAnterior] = useState(null)

  useEffect(() => {
    fetch('/api/menu', { cache: 'no-store' })
      .then((r) => r.json().then((d) => (r.ok ? d : Promise.reject(d.error))))
      .then(setMenu)
      .catch((e) => setErrorMenu(typeof e === 'string' ? e : 'No pudimos cargar el menú. Recarga la página.'))
    try {
      setPedidoAnterior(localStorage.getItem('ultimoPedido'))
    } catch {}
  }, [])

  const ids = useMemo(() => Object.keys(carrito).sort(), [carrito])

  // Sugerencias para completar el pedido (se actualizan al cambiar el carrito).
  useEffect(() => {
    if (ids.length === 0) {
      setSugeridos([])
      return
    }
    const t = setTimeout(() => {
      fetch(`/api/sugerencias?ids=${ids.join(',')}`)
        .then((r) => (r.ok ? r.json() : []))
        .then(setSugeridos)
        .catch(() => setSugeridos([]))
    }, 400)
    return () => clearTimeout(t)
  }, [ids])

  const porCategoria = useMemo(() => {
    const grupos = new Map()
    for (const p of menu || []) {
      if (!grupos.has(p.categoria)) grupos.set(p.categoria, [])
      grupos.get(p.categoria).push(p)
    }
    return [...grupos.entries()]
  }, [menu])

  const lineas = (menu || []).filter((p) => carrito[p.id]).map((p) => ({ ...p, ...carrito[p.id] }))
  const total = lineas.reduce((s, l) => s + l.precio * l.cantidad, 0)
  const cantidadTotal = lineas.reduce((s, l) => s + l.cantidad, 0)

  function sumar(id, sugerido = false) {
    setCarrito((c) => {
      const actual = c[id]
      if ((actual?.cantidad || 0) >= 20) return c
      return { ...c, [id]: { cantidad: (actual?.cantidad || 0) + 1, sugerido: Boolean(actual?.sugerido || sugerido) } }
    })
  }

  function restar(id) {
    setCarrito((c) => {
      const actual = c[id]
      if (!actual) return c
      if (actual.cantidad <= 1) {
        const { [id]: _, ...resto } = c
        return resto
      }
      return { ...c, [id]: { ...actual, cantidad: actual.cantidad - 1 } }
    })
  }

  async function confirmar() {
    setEnviando(true)
    setError('')
    try {
      const r = await fetch('/api/pedidos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mesa,
          nota,
          items: lineas.map((l) => ({ productoId: l.id, cantidad: l.cantidad, sugerido: l.sugerido })),
        }),
      })
      const cuerpo = await r.json()
      if (!r.ok) {
        setError(cuerpo.error || 'No pudimos crear tu pedido')
        return
      }
      try {
        localStorage.setItem('ultimoPedido', cuerpo.token)
      } catch {}
      router.push(`/pedido/${cuerpo.token}`)
    } catch {
      setError('Sin conexión. Revisa tu internet e intenta de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  if (vista === 'resumen') {
    return (
      <main className="cliente">
        <button className="btn chico" onClick={() => setVista('menu')}>← Seguir eligiendo</button>
        <h1 style={{ margin: '16px 0 6px' }}>Tu pedido</h1>
        <p className="muted">Mesa {mesa}. Pagas en caja antes de que lo preparemos.</p>

        <div style={{ marginTop: 12 }}>
          {lineas.map((l) => (
            <div className="resumen-linea" key={l.id}>
              <div>
                <strong>{l.nombre}</strong>
                <div className="muted small">{soles(l.precio)} c/u</div>
              </div>
              <div className="row">
                <Contador cantidad={l.cantidad} nombre={l.nombre} onMas={() => sumar(l.id)} onMenos={() => restar(l.id)} />
                <strong style={{ minWidth: 70, textAlign: 'right' }}>{soles(l.precio * l.cantidad)}</strong>
              </div>
            </div>
          ))}
        </div>

        {sugeridos.filter((s) => !carrito[s.id]).slice(0, 2).map((s) => (
          <div className="sugerencia" key={s.id} style={{ marginTop: 14 }}>
            <strong>¿Te agregamos {s.nombre}?</strong>
            <div className="muted small">{s.motivo}</div>
            <div className="row between">
              <span className="precio">{soles(s.precio)}</span>
              <button className="btn chico aji" onClick={() => sumar(s.id, true)}>Agregar</button>
            </div>
          </div>
        ))}

        <div className="campo" style={{ marginTop: 18 }}>
          <label htmlFor="nota">Nota para la cocina (opcional)</label>
          <textarea
            id="nota"
            className="input"
            maxLength={200}
            placeholder="Ej. sin ají, sin cebolla"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
        </div>

        <div className="total-grande"><span>Total</span><span>{soles(total)}</span></div>
        {error && <p className="aviso" role="alert" style={{ marginBottom: 12 }}>{error}</p>}
        <button className="btn aji ancho" disabled={enviando || lineas.length === 0} onClick={confirmar}>
          {enviando ? 'Creando pedido…' : 'Confirmar e ir a caja'}
        </button>
      </main>
    )
  }

  return (
    <main className="cliente">
      <header className="cabecera">
        <span className="mesa-chip">Mesa {mesa}</span>
        <h1>¿Qué vas a comer hoy?</h1>
        <p className="muted" style={{ marginTop: 6 }}>Elige tus platos, confirma y paga en caja. Nosotros lo llevamos a tu mesa.</p>
        {pedidoAnterior && (
          <p style={{ marginTop: 10 }}>
            <a href={`/pedido/${pedidoAnterior}`}>Ver mi último pedido</a>
          </p>
        )}
      </header>

      {errorMenu && <p className="aviso" role="alert">{errorMenu}</p>}
      {!menu && !errorMenu && <p className="muted">Cargando el menú…</p>}
      {menu && menu.length === 0 && (
        <p className="vacio">El menú todavía no tiene platos. Pide ayuda al personal.</p>
      )}

      {porCategoria.map(([categoria, platos]) => (
        <section className="categoria" key={categoria}>
          <h2>{categoria}</h2>
          <div style={{ marginTop: 10 }}>
            {platos.map((p) => (
              <article className="plato" key={p.id}>
                <Imagen plato={p} />
                <div className="info">
                  <h3>{p.nombre}</h3>
                  {p.descripcion && <p className="desc">{p.descripcion}</p>}
                  <div className="pie">
                    <span className="precio">{soles(p.precio)}</span>
                    <Contador
                      cantidad={carrito[p.id]?.cantidad || 0}
                      nombre={p.nombre}
                      onMas={() => sumar(p.id)}
                      onMenos={() => restar(p.id)}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}

      {cantidadTotal > 0 && (
        <div className="barra-pedido">
          <button className="btn aji ancho" onClick={() => setVista('resumen')}>
            <span>Ver pedido ({cantidadTotal})</span>
            <span>{soles(total)}</span>
          </button>
        </div>
      )}
    </main>
  )
}
