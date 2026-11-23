import PedidoClient from './PedidoClient'

export const metadata = { title: 'Tu pedido' }

export default async function Pedido({ params }) {
  const { token } = await params
  return <PedidoClient token={token} />
}
