'use client'

export default function BarraPersonal({ titulo, subtitulo, error }) {
  async function salir() {
    await fetch('/api/logout', { method: 'POST' })
    window.location.href = '/login'
  }

  return (
    <header className="barra-personal no-imprimir">
      <div>
        <h1>{titulo}</h1>
        {subtitulo && <p className="muted small">{subtitulo}</p>}
        {error && <p className="small" role="status" style={{ color: 'var(--rocoto)' }}>{error}</p>}
      </div>
      <button className="btn chico" onClick={salir}>Salir</button>
    </header>
  )
}
