import { Suspense } from 'react'
import LoginForm from './LoginForm'

export const metadata = { title: 'Entrar · Restaurante' }

export default function Login() {
  return (
    <main className="centrado">
      <h1>Entrar al panel</h1>
      <p className="muted" style={{ margin: '8px 0 20px' }}>Elige tu puesto e ingresa tu PIN.</p>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  )
}
