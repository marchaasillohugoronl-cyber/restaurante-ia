import { requerirRol } from '@/lib/auth'
import MeseroClient from './MeseroClient'

export const metadata = { title: 'Mesero' }
export const dynamic = 'force-dynamic'

export default async function Mesero() {
  await requerirRol(['mesero'], '/mesero')
  return <MeseroClient />
}
