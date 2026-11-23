import { requerirRol } from '@/lib/auth'
import CocinaClient from './CocinaClient'

export const metadata = { title: 'Cocina' }
export const dynamic = 'force-dynamic'

export default async function Cocina() {
  await requerirRol(['cocina'], '/cocina')
  return <CocinaClient />
}
