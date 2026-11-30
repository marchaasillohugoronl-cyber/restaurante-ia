# Restaurante: pedidos por QR

Cada mesa tiene un QR. El cliente elige sus platos desde el celular, recibe un **código de pedido**, paga en caja y sigue el estado desde su pantalla. El pedido solo llega a cocina después de que caja lo marca como pagado. Luego el cocinero lo prepara y el mesero lo revisa y lo entrega.

**Tecnologías:** Next.js 16 (App Router) · React 19 · Neon (Postgres) · Cloudinary (fotos del menú)

## Flujo

1. El cliente escanea el QR de su mesa (`/mesa/4`) y arma su pedido. La app le sugiere un extra, por ejemplo una bebida.
2. Al confirmar recibe un código (ej. `A-23`) y el total. El pedido queda en `pendiente_pago`.
3. En **caja** (`/caja`) el cajero busca el código, cobra (efectivo, Yape o tarjeta) y marca "Cobrado". El pedido pasa a `pagado`.
4. En **cocina** (`/cocina`) aparecen solo los pedidos pagados: `Empezar a preparar`, luego `Marcar como listo`.
5. En **mesero** (`/mesero`) el mesero revisa cada plato en el pase y marca `Entregado`. El cliente puede calificar el pedido con estrellas desde su enlace.
6. Si el cliente no paga en 15 minutos, el pedido se cancela solo. También puede cancelarlo él mismo antes de pagar.

Estados: `pendiente_pago → pagado → en_preparacion → listo → entregado` (o `cancelado`).

## Puesta en marcha

Necesitas Node.js 20.6 o superior.

```bash
npm install
cp .env.example .env.local     # y completa los valores
npm run db:setup               # crea las tablas y carga un menú de ejemplo
npm run dev
```

Abre http://localhost:3000.

### 1. Neon
1. Crea un proyecto en https://neon.tech.
2. Copia la cadena de conexión (Connect → Pooled connection) en `DATABASE_URL`.
3. Corre `npm run db:setup`. Si prefieres, pega `db/schema.sql` y luego `db/seed.sql` en el SQL Editor de Neon.

### 2. Cloudinary
1. Crea una cuenta en https://cloudinary.com.
2. Copia `Cloud name`, `API Key` y `API Secret` (Settings → API Keys) en `.env.local`.
3. Las fotos se suben desde `/admin` directo a Cloudinary, con una firma que genera tu servidor. El `API Secret` nunca llega al navegador.

### 3. Asistente IA de la carta
1. Crea una API key en [GroqCloud](https://console.groq.com/keys).
2. Añade `GROQ_API_KEY=...` a `.env.local`. La clave se usa solo desde el servidor.
3. Opcionalmente define `GROQ_MODEL`; por defecto se usa `openai/gpt-oss-20b`.
4. El nivel gratuito de Groq tiene límites de solicitudes y tokens por modelo.

### 4. Personal
En `.env.local` define `AUTH_SECRET` (una frase larga) y un PIN por puesto: `PIN_ADMIN`, `PIN_CAJA`, `PIN_COCINA`, `PIN_MESERO`. **Cámbialos antes de usar la app en el local.** Se entra desde `/login`. El administrador puede abrir todas las pantallas.

Cada puesto conserva su sesión por separado, así puedes abrir Caja, Cocina y Mesero en distintas ventanas del mismo navegador. Salir de un puesto no cierra las otras sesiones.

### 5. Mesas y QR
Entra a `/admin` → **Mesas y QR**, elige cuántas mesas tienes e imprime los códigos. Cada QR apunta a la dirección desde la que abriste el panel, así que imprímelos cuando ya tengas tu dominio definitivo (por ejemplo en Vercel).

En `/caja` también se muestran los QR y el estado de cada mesa. Cuando el cajero confirma que el cliente se retiró, solicita la limpieza; cuando el personal confirma que terminó, libera la mesa. Para habilitar el estado de mesas y las calificaciones en una base de datos existente, vuelve a ejecutar `npm run db:setup`.

## Estructura

```
app/
  mesa/[numero]/     Menú y pedido del cliente (destino del QR)
  pedido/[token]/    Ticket con código, total y estado en vivo
  caja/ cocina/ mesero/ admin/   Pantallas del personal (con PIN)
  api/               Endpoints (menú, pedidos, asistente, staff, admin, QR, login)
lib/
  data.js            Toda la lógica y las consultas SQL
  auth.js            Sesión del personal (cookie firmada)
  cloudinary.js      Firma para subir fotos
db/                  schema.sql y seed.sql
scripts/setup-db.mjs Prepara la base de datos
```

## Cómo está pensado

- **El precio lo calcula el servidor.** El celular solo envía qué productos y cuántos; el total sale de la base de datos.
- **Sin doble cambio de estado.** Cada transición es un `UPDATE ... WHERE estado = ...`. Si dos personas tocan el mismo pedido a la vez, solo una gana y la otra ve un aviso.
- **Actualización en vivo por consulta periódica** (cada 3 segundos). Neon no tiene tiempo real como Supabase, y para un restaurante es suficiente. Si algún día lo necesitas, puedes cambiarlo por Server-Sent Events.
- **Códigos cortos** (`A-23`) únicos solo entre pedidos activos. El cliente usa un token largo en su URL, así que nadie puede ver el pedido de otro.
- **Anti-abuso básico:** máximo 3 pedidos sin pagar por mesa y vencimiento automático. Si el local recibe tráfico público, agrega un límite de peticiones por IP (por ejemplo con Vercel Firewall).

## Sugerencias automáticas de extras

`lib/data.js → sugerencias()` propone:
1. Lo que otros clientes pidieron **junto** con los productos del carrito (co-ocurrencia en pedidos ya pagados).
2. Si todavía hay pocos datos y no hay bebida en el pedido, las bebidas más vendidas.

Cada línea guarda `sugerido = true` cuando el cliente aceptó una sugerencia, así puedes medir cuánto funciona. Con varios miles de pedidos puedes reemplazar esta función por un modelo entrenado (misma entrada y misma salida).

## Siguientes pasos

- Cobro automático con Yape mediante una pasarela (Culqi o Izipay), usando un webhook que marque el pedido como `pagado`.
- Reportes de ventas por hora y por plato.
