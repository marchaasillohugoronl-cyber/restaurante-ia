import { requerirRol } from '@/lib/auth'
import CajaClient from './CajaClient'

export const metadata = { title: 'Caja' }
export const dynamic = 'force-dynamic'

export default async function Caja() {
  await requerirRol(['caja'], '/caja')
  return <CajaClient />
}
