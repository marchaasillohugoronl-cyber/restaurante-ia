import Link from 'next/link'

export default function Inicio() {
  return (
    <main className="centrado">
      <h1>Restaurante</h1>
      <p className="muted" style={{ marginTop: 8 }}>
        Los clientes entran escaneando el QR de su mesa. Esta página es solo para ti mientras desarrollas.
      </p>

      <div className="enlaces">
        <Link className="btn aji" href="/mesa/1">Probar como cliente (mesa 1)</Link>
        <Link className="btn" href="/caja">Caja</Link>
        <Link className="btn" href="/cocina">Cocina</Link>
        <Link className="btn" href="/mesero">Mesero</Link>
        <Link className="btn" href="/admin">Administración (menú, mesas y QR)</Link>
      </div>
    </main>
  )
}
