import { requerirRol } from '@/lib/auth'
import AdminClient from './AdminClient'

export const metadata = { title: 'Administración' }
export const dynamic = 'force-dynamic'

export default async function Admin() {
  await requerirRol(['admin'], '/admin')
  return <AdminClient />
}
