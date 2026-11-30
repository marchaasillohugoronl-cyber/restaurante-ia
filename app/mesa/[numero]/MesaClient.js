'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { emojiDe, foto, soles } from '@/lib/format'
import styles from './cliente.module.css'

function Contador({ cantidad, onMas, onMenos, nombre }) {
  if (cantidad === 0) {
    return (
      <button className="btn chico primario" onClick={onMas} aria-label={`Agregar ${nombre}`}>
        + Agregar
      </button>
    )
  }
  return (
    <div className="contador">
      <button onClick={onMenos} aria-label={`Quitar uno de ${nombre}`}>−</button>
      <span aria-live="polite">{cantidad}</span>
      <button className="mas" disabled={cantidad >= 20} onClick={onMas} aria-label={`Agregar uno más de ${nombre}`}>+</button>
    </div>
  )
}

function Imagen({ plato, tamano = 120 }) {
  const [fallo, setFallo] = useState(false)
  useEffect(() => setFallo(false), [plato.imagen_url])
  return plato.imagen_url && !fallo ? (
    <img className="foto" src={foto(plato.imagen_url, tamano > 200 ? 800 : 320)} alt={plato.nombre} width={tamano} height={tamano} loading={tamano > 200 ? 'eager' : 'lazy'} onError={() => setFallo(true)} />
  ) : (
    <div className="foto" aria-label={plato.nombre}><span aria-hidden="true">{emojiDe(plato.categoria)}</span></div>
  )
}

function Bolsa() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M5 7h14l1 14H4L5 7Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>
}

export default function MesaClient({ mesa }) {
  const router = useRouter()
  const [menu, setMenu] = useState(null)
  const [errorMenu, setErrorMenu] = useState('')
  const [carrito, setCarrito] = useState({}) // { [id]: { cantidad, sugerido } }
  const [vista, setVista] = useState('menu')
  const [avisoMesaVisible, setAvisoMesaVisible] = useState(false)
  const [sugeridos, setSugeridos] = useState([])
  const [nota, setNota] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [pedidoAnterior, setPedidoAnterior] = useState(null)
  const [busqueda, setBusqueda] = useState('')
  const [buscadorAbierto, setBuscadorAbierto] = useState(false)
  const [categoriasAbiertas, setCategoriasAbiertas] = useState(false)
  const [categoriaActiva, setCategoriaActiva] = useState('')
  const [vistaProductos, setVistaProductos] = useState('cuadricula')
  const [ordenProductos, setOrdenProductos] = useState('recomendados')
  const [slideActivo, setSlideActivo] = useState(0)
  const [asistenteAbierto, setAsistenteAbierto] = useState(false)
  const [conversacionIA, setConversacionIA] = useState([])
  const [entradaIA, setEntradaIA] = useState('')
  const [enviandoIA, setEnviandoIA] = useState(false)
  const [errorIA, setErrorIA] = useState('')
  const [seleccionado, setSeleccionado] = useState(null)
  const tituloDetalle = useRef(null)
  const origenDetalle = useRef(null)

  useEffect(() => {
    if (seleccionado) {
      tituloDetalle.current?.focus({ preventScroll: true })
      window.scrollTo({ top: 0, behavior: 'instant' })
    } else if (origenDetalle.current) {
      document.getElementById(origenDetalle.current)?.focus()
    }
  }, [seleccionado])

  useEffect(() => {
    if (vista !== 'resumen') {
      setAvisoMesaVisible(false)
      return
    }
    setAvisoMesaVisible(true)
    const temporizador = window.setTimeout(() => setAvisoMesaVisible(false), 2000)
    return () => window.clearTimeout(temporizador)
  }, [vista])

  function abrirDetalle(plato, evento) {
    origenDetalle.current = evento.currentTarget.id
    setSeleccionado(plato)
  }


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

  const destacados = useMemo(() => {
    const productos = menu || []
    const conImagen = productos.filter((producto) => producto.imagen_url)
    if (!conImagen.length) return productos.slice(0, 3)

    const grupos = new Map()
    for (const producto of conImagen) {
      if (!grupos.has(producto.categoria)) grupos.set(producto.categoria, [])
      grupos.get(producto.categoria).push(producto)
    }
    const ordenados = []
    for (let indice = 0; ordenados.length < conImagen.length; indice++) {
      let agregados = false
      for (const productosCategoria of grupos.values()) {
        if (productosCategoria[indice]) {
          ordenados.push(productosCategoria[indice])
          agregados = true
        }
      }
      if (!agregados) break
    }
    return ordenados
  }, [menu])
  const platoDestacado = destacados[slideActivo] || destacados[0]

  const normalizar = (texto) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const categoriasVisibles = porCategoria
    .filter(([categoria]) => !categoriaActiva || categoria === categoriaActiva)
    .map(([categoria, platos]) => [categoria, platos.filter((p) => normalizar(`${p.nombre} ${p.descripcion || ''}`).includes(normalizar(busqueda.trim())))])
    .filter(([, platos]) => platos.length > 0)
  const cantidadResultados = categoriasVisibles.reduce((total, [, platos]) => total + platos.length, 0)

  function ordenarPlatos(platos) {
    const copia = [...platos]
    if (ordenProductos === 'precio-menor') return copia.sort((a, b) => a.precio - b.precio || a.nombre.localeCompare(b.nombre))
    if (ordenProductos === 'precio-mayor') return copia.sort((a, b) => b.precio - a.precio || a.nombre.localeCompare(b.nombre))
    if (ordenProductos === 'nombre') return copia.sort((a, b) => a.nombre.localeCompare(b.nombre))
    return copia
  }

  const categoriasOrdenadas = ordenProductos === 'recomendados'
    ? categoriasVisibles
    : [['Resultados', ordenarPlatos(categoriasVisibles.flatMap(([, platos]) => platos))]]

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

  async function enviarConsulta(pregunta = entradaIA) {
    const contenido = pregunta.trim()
    if (!contenido || enviandoIA) return

    const mensaje = { role: 'user', content: contenido }
    const historial = [...conversacionIA.slice(-8), mensaje]
    setConversacionIA((actual) => [...actual, mensaje].slice(-20))
    setEntradaIA('')
    setErrorIA('')
    setEnviandoIA(true)
    try {
      const respuesta = await fetch('/api/asistente', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: historial }),
      })
      const datos = await respuesta.json()
      if (!respuesta.ok) throw new Error(datos.error || 'No pudimos consultar al asistente.')
      setConversacionIA((actual) => [...actual, { role: 'assistant', content: datos.reply }].slice(-20))
    } catch (e) {
      setConversacionIA((actual) => actual.slice(0, -1))
      setErrorIA(e instanceof Error ? e.message : 'No pudimos consultar al asistente.')
    } finally {
      setEnviandoIA(false)
    }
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

  if (seleccionado) {
    const cantidad = carrito[seleccionado.id]?.cantidad || 0
    return (
      <main className={`${styles.cliente} cliente`}>
        <div className={styles.topbar}>
          <button className={styles.volver} onClick={() => setSeleccionado(null)}>‹ <span>La carta</span></button>
          <span className={styles.ubicacion}>Mesa {mesa}</span>
          <button className={styles.bolsa} aria-label={`Ver pedido, ${cantidadTotal} productos`} onClick={() => { setSeleccionado(null); setVista('resumen') }}><Bolsa /><span>{cantidadTotal}</span></button>
        </div>
        <article className={styles.detalle}>
          <div className={styles.fotoDetalle}><Imagen plato={seleccionado} tamano={600} /></div>
          <div className={styles.detalleInfo}>
            <span className={styles.eyebrow}>{seleccionado.categoria}</span>
            <h1 ref={tituloDetalle} tabIndex={-1}>{seleccionado.nombre}</h1>
            <p className={styles.descripcion}>{seleccionado.descripcion || 'Agrega este plato a tu pedido y confirma cuando hayas terminado de elegir.'}</p>
            <div className={styles.detallePrecio}><span>Precio por unidad</span><strong>{soles(seleccionado.precio)}</strong></div>
            <div className={styles.cantidadDetalle}><span>En tu pedido</span><Contador cantidad={cantidad} nombre={seleccionado.nombre} onMas={() => sumar(seleccionado.id)} onMenos={() => restar(seleccionado.id)} /></div>
            <button className="btn aji ancho" disabled={cantidad >= 20} onClick={() => sumar(seleccionado.id)}>{cantidad >= 20 ? 'Máximo 20 unidades' : 'Agregar al pedido'}</button>
            <p className={styles.confirmacion} role="status">{cantidad > 0 ? `${cantidad} ${cantidad === 1 ? 'unidad agregada' : 'unidades agregadas'} · ${soles(cantidad * seleccionado.precio)}` : 'Elige ahora. Paga en caja al confirmar.'}</p>
          </div>
        </article>
        {cantidadTotal > 0 && (
          <div className={`barra-pedido ${styles.barraPedidoDetalle}`}>
            <button
              className="btn aji ancho"
              onClick={() => { setSeleccionado(null); setVista('resumen') }}
            >
              <span>Ver pedido ({cantidadTotal})</span>
              <span>{soles(total)}</span>
            </button>
          </div>
        )}
      </main>
    )
  }

  if (vista === 'resumen') {
    return (
      <main className={`${styles.cliente} cliente`}>
        {avisoMesaVisible && (
          <div className={styles.avisoMesa} role="status" aria-live="polite">
            Mesa {mesa}. Pagas en caja antes de que lo preparemos.
          </div>
        )}
        <button className={styles.seguirEligiendo} onClick={() => setVista('menu')}>Seguir eligiendo</button>
        <h1 style={{ margin: '16px 0 6px' }}>Tu pedido · Mesa: {mesa}</h1>

        {lineas.length === 0 && <p className="vacio" style={{ marginTop: 24 }}>Tu pedido está vacío. Vuelve a la carta para elegir algo rico.</p>}
        <div style={{ marginTop: 12 }}>
          {lineas.map((l) => (
            <div className="resumen-linea" key={l.id}>
              <div className={styles.resumenProducto}>
                <div className={styles.resumenFoto}><Imagen plato={l} tamano={64} /></div>
                <div className={styles.resumenTexto}>
                  <strong>{l.nombre}</strong>
                  <div className="muted small">{soles(l.precio)} c/u</div>
                </div>
              </div>
              <div className={`row ${styles.resumenCantidad}`}>
                <Contador cantidad={l.cantidad} nombre={l.nombre} onMas={() => sumar(l.id)} onMenos={() => restar(l.id)} />
                <strong className={styles.resumenImporte}>{soles(l.precio * l.cantidad)}</strong>
              </div>
            </div>
          ))}
        </div>

        {sugeridos.filter((s) => !carrito[s.id]).slice(0, 1).map((s) => (
          <div className="sugerencia" key={s.id}>
            <div className={styles.sugerenciaFoto}><Imagen plato={s} tamano={160} /></div>
            <div className={styles.sugerenciaInfo}>
              <span className={styles.sugerenciaEtiqueta}>Sugerencia</span>
              <strong>{s.nombre}</strong>
              <div className="muted small">{s.motivo}</div>
              <div className={styles.sugerenciaAcciones}>
                <span className="precio">{soles(s.precio)}</span>
                <button className={`btn chico aji ${styles.botonSugerencia}`} onClick={() => sumar(s.id, true)}>Agregar</button>
              </div>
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
    <main className={`${styles.cliente} cliente`}>
      <header className="cabecera">
        <h1 className={styles.soloLectura}>Carta · Mesa {mesa}</h1>
        <div className={styles.herramientas}>
          <button className={styles.icono} aria-label="Mostrar categorías" aria-expanded={categoriasAbiertas} aria-controls="categorias-carta" onClick={() => setCategoriasAbiertas(!categoriasAbiertas)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M3 6h17M3 11h12M3 16h17" /></svg>
          </button>
          <div className={styles.acciones}>
            <button className={styles.icono} aria-label="Buscar platos" aria-expanded={buscadorAbierto} aria-controls="buscar-carta" onClick={() => { setBuscadorAbierto(!buscadorAbierto); setBusqueda('') }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6" /><path d="m15 15 5 5" /></svg>
            </button>
            {pedidoAnterior && <a className={styles.icono} href={`/pedido/${pedidoAnterior}`} aria-label="Ver mi último pedido"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z M9 7h6M9 11h6" /></svg></a>}
            <button className={styles.icono} aria-label={`Ver pedido, ${cantidadTotal} productos`} onClick={() => setVista('resumen')}><Bolsa />{cantidadTotal > 0 && <span className={styles.insignia}>{cantidadTotal}</span>}</button>
          </div>
        </div>
        <nav className={styles.rutaCarta} aria-label="Filtrar carta">
          <button onClick={() => { setCategoriaActiva(''); setBusqueda('') }}>Menú <span aria-hidden="true">›</span></button>
          <label className={styles.selectorCategoria}>
            <span className={styles.soloLectura}>Categoría</span>
            <select value={categoriaActiva} onChange={(e) => setCategoriaActiva(e.target.value)}>
              <option value="">Toda la carta</option>
              {porCategoria.map(([categoria]) => <option key={categoria} value={categoria}>{categoria}</option>)}
            </select>
            <span aria-hidden="true">⌄</span>
          </label>
          <span className={styles.mesaDiscreta}>Mesa {mesa}</span>
        </nav>
        {buscadorAbierto && <label id="buscar-carta" className={styles.buscador}>
          <span className={styles.soloLectura}>Buscar platos</span>
          <input autoFocus type="search" placeholder="Buscar plato…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </label>}
        <nav id="categorias-carta" className={styles.categorias} aria-label="Categorías" hidden={!categoriasAbiertas}>
          <button aria-pressed={!categoriaActiva} onClick={() => { setCategoriaActiva(''); setCategoriasAbiertas(false) }}>Toda la carta</button>
          {porCategoria.map(([categoria]) => <button key={categoria} aria-pressed={categoriaActiva === categoria} onClick={() => { setCategoriaActiva(categoria); setCategoriasAbiertas(false) }}>{categoria}</button>)}
        </nav>
      </header>

      {menu?.length > 0 && !categoriaActiva && !busqueda.trim() && platoDestacado && (
        <section className={styles.carrusel} aria-label="Productos destacados de la carta">
          <div className={styles.carruselSlide} aria-live="polite">
            <button
              id="foto-carrusel"
              type="button"
              className={styles.carruselImagen}
              aria-label={`Ver detalle de ${platoDestacado.nombre}`}
              onClick={(evento) => abrirDetalle(platoDestacado, evento)}
            >
              <Imagen plato={platoDestacado} tamano={600} />
            </button>
            <div className={styles.carruselContenido}>
              <span className={styles.carruselCategoria}>{platoDestacado.categoria}</span>
              <h2>{platoDestacado.nombre}</h2>
              {platoDestacado.descripcion && <p>{platoDestacado.descripcion}</p>}
              <div className={styles.carruselAcciones}>
                <strong>{soles(platoDestacado.precio)}</strong>
                <button
                  id="accion-carrusel"
                  type="button"
                  aria-label={`Ver ${platoDestacado.nombre} y agregarlo al pedido`}
                  onClick={(evento) => abrirDetalle(platoDestacado, evento)}
                >
                  <>Agregar <span aria-hidden="true">+</span></>
                </button>
              </div>
            </div>
          </div>
          {destacados.length > 1 && (
            <>
              <button
                type="button"
                className={`${styles.carruselFlecha} ${styles.carruselAnterior}`}
                aria-label="Producto destacado anterior"
                onClick={() => setSlideActivo((actual) => (actual - 1 + destacados.length) % destacados.length)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
              </button>
              <button
                type="button"
                className={`${styles.carruselFlecha} ${styles.carruselSiguiente}`}
                aria-label="Siguiente producto destacado"
                onClick={() => setSlideActivo((actual) => (actual + 1) % destacados.length)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
              </button>
              {destacados.length <= 5 && (
                <div className={styles.carruselPuntos} aria-label="Elegir producto destacado">
                  {destacados.map((destacado, indice) => (
                    <button
                      key={destacado.id}
                      type="button"
                      aria-label={`Mostrar ${destacado.nombre}`}
                      aria-pressed={slideActivo === indice}
                      onClick={() => setSlideActivo(indice)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}

      {errorMenu && <p className="aviso" role="alert">{errorMenu}</p>}
      {!menu && !errorMenu && <p className="muted">Cargando el menú…</p>}
      {menu && menu.length === 0 && (
        <p className="vacio">El menú todavía no tiene platos. Pide ayuda al personal.</p>
      )}

      {menu?.length > 0 && categoriasVisibles.length === 0 && <div className="vacio"><p>No encontramos platos con esa búsqueda.</p><button className="btn chico" onClick={() => { setBusqueda(''); setCategoriaActiva('') }}>Ver toda la carta</button></div>}
      {menu?.length > 0 && categoriasVisibles.length > 0 && (
        <div className={styles.controlesResultados}>
          <div className={styles.controlesVista} role="group" aria-label="Vista de productos">
            <span>Vista:</span>
            <button className={styles.botonVista} type="button" aria-label="Ver en cuadrícula" aria-pressed={vistaProductos === 'cuadricula'} onClick={() => setVistaProductos('cuadricula')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/></svg>
            </button>
            <button className={styles.botonVista} type="button" aria-label="Ver en lista" aria-pressed={vistaProductos === 'lista'} onClick={() => setVistaProductos('lista')}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M9 5h12M9 12h12M9 19h12"/><rect x="3" y="4" width="3" height="3" rx=".5"/><rect x="3" y="11" width="3" height="3" rx=".5"/><rect x="3" y="18" width="3" height="3" rx=".5"/></svg>
            </button>
          </div>
          <label className={styles.ordenProductos}>
            <span aria-hidden="true">↕</span>
            <span className={styles.soloLectura}>Ordenar productos</span>
            <select value={ordenProductos} onChange={(e) => setOrdenProductos(e.target.value)}>
              <option value="recomendados">Recomendados</option>
              <option value="precio-menor">Menor precio</option>
              <option value="precio-mayor">Mayor precio</option>
              <option value="nombre">Nombre</option>
            </select>
          </label>
          <p className={styles.resultadoConteo} aria-live="polite">{cantidadResultados} {cantidadResultados === 1 ? 'resultado' : 'resultados'}</p>
        </div>
      )}
      {categoriasOrdenadas.map(([categoria, platos]) => (
        <section className="categoria" key={categoria}>
          <h2 className={styles.soloLectura}>{categoria}</h2>
          <div className={`${styles.lista} ${vistaProductos === 'cuadricula' ? styles.listaCuadricula : styles.listaLineal}`}>
            {platos.map((p) => (
              <article className="plato" key={p.id}>
                <button id={`foto-plato-${p.id}`} className={styles.abrirFoto} onClick={(e) => abrirDetalle(p, e)} aria-label={`Ver detalle de ${p.nombre}`}>
                  <Imagen plato={p} />
                  <span className={styles.categoriaFoto}>{p.categoria}</span>
                </button>
                <div className="info">
                  <h3><button id={`nombre-plato-${p.id}`} className={styles.nombrePlato} onClick={(e) => abrirDetalle(p, e)}>{p.nombre}</button></h3>
                  {p.descripcion && <p className={styles.descripcionPlato}>{p.descripcion}</p>}
                  <div className="pie">
                    <strong className={styles.precioProducto}>{soles(p.precio)}</strong>
                    <div className={styles.controlesProducto}>
                      {carrito[p.id]?.cantidad > 0 && <>
                        <button className={styles.quitarProducto} onClick={() => restar(p.id)} aria-label={`Quitar uno de ${p.nombre}`}>−</button>
                        <span className={styles.cantidadProducto} aria-live="polite" aria-label={`${carrito[p.id].cantidad} en tu pedido`}>{carrito[p.id].cantidad}</span>
                      </>}
                      <button className={styles.agregarPrecio} disabled={(carrito[p.id]?.cantidad || 0) >= 20} onClick={() => sumar(p.id)} aria-label={`Agregar ${p.nombre}, ${soles(p.precio)}`}>
                        <span aria-hidden="true">+</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}

      {asistenteAbierto && (
        <section className={styles.asistentePanel} role="dialog" aria-modal="false" aria-labelledby="titulo-asistente">
          <header className={styles.asistenteCabecera}>
            <div>
              <strong id="titulo-asistente">Asistente IA</strong>
              <span>Te ayudo a elegir algo rico</span>
            </div>
            <button type="button" className={styles.cerrarAsistente} aria-label="Cerrar asistente" onClick={() => setAsistenteAbierto(false)}>×</button>
          </header>
          <div className={styles.chatMensajes} aria-live="polite" aria-relevant="additions text">
            {conversacionIA.length === 0 && <p className={styles.bienvenidaIA}>¡Hola! ¿Qué se te antoja hoy? Te ayudo a elegir algo rico de la carta.</p>}
            {conversacionIA.map((mensaje, indice) => (
              <p key={`${mensaje.role}-${indice}`} className={mensaje.role === 'user' ? styles.mensajeCliente : styles.mensajeAsistente}>{mensaje.content}</p>
            ))}
            {enviandoIA && <p className={styles.mensajeAsistente} role="status">Estoy revisando la carta…</p>}
          </div>
          {conversacionIA.length === 0 && (
            <div className={styles.iniciosIA}>
              <p>¿Cómo te ayudo hoy?</p>
              <div className={styles.preguntasIA} role="group" aria-label="Inicios de conversación">
                <button
                  type="button"
                  disabled={enviandoIA}
                  onClick={() => enviarConsulta('Ayúdame a elegir un plato. Pregúntame primero por mis gustos o presupuesto y luego recomiéndame hasta 3 productos reales de la carta con sus precios exactos. No inventes ingredientes ni alérgenos.')}
                >
                  Ayúdame a elegir
                </button>
                <button
                  type="button"
                  disabled={enviandoIA}
                  onClick={() => enviarConsulta('Dime los 3 productos de menor precio del catálogo, ordenados de menor a mayor. Incluye el nombre y el precio exacto de cada uno.')}
                >
                  Los más económicos
                </button>
                {porCategoria.map(([categoria]) => (
                  <button
                    key={categoria}
                    type="button"
                    disabled={enviandoIA}
                    onClick={() => enviarConsulta(`Muéstrame hasta 5 productos reales de la categoría "${categoria}" con su nombre y precio exacto.`)}
                  >
                    {categoria}
                  </button>
                ))}
              </div>
            </div>
          )}
          {errorIA && <p className={styles.errorAsistente} role="alert">{errorIA}</p>}
          <form className={styles.formularioIA} onSubmit={(evento) => { evento.preventDefault(); enviarConsulta() }}>
            <input aria-label="Escribe tu consulta" maxLength={700} placeholder="¿Qué se te antoja?" value={entradaIA} onChange={(evento) => setEntradaIA(evento.target.value)} disabled={enviandoIA} />
            <button type="submit" disabled={enviandoIA || !entradaIA.trim()} aria-label="Enviar consulta">Enviar</button>
          </form>
        </section>
      )}

      <nav className={styles.navInferior} aria-label="Navegación de clientes">
        <button type="button" aria-current="page" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z" /></svg>
          <span>Carta</span>
        </button>
        <button type="button" aria-expanded={asistenteAbierto} onClick={() => setAsistenteAbierto(!asistenteAbierto)}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 14a4 4 0 0 1 1.6-7.7A5.8 5.8 0 0 1 17 5.9a4 4 0 0 1 1.5 7.5V17H5v-3Z"/><path d="M5 14h13M7 17v4h10v-4M7 21h10"/></svg>
          <span>Asistente IA</span>
        </button>
        <button type="button" onClick={() => { setAsistenteAbierto(false); setVista('resumen') }}>
          <Bolsa />
          <span>Pedido{cantidadTotal ? ` · ${cantidadTotal}` : ''}</span>
        </button>
      </nav>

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
