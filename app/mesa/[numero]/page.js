import { notFound } from 'next/navigation'
import MesaClient from './MesaClient'

export const metadata = { title: 'Pide desde tu mesa' }

export default async function Mesa({ params }) {
  const { numero } = await params
  const mesa = Number(numero)
  if (!Number.isInteger(mesa) || mesa < 1 || mesa > 999) notFound()
  return <MesaClient mesa={mesa} />
}
