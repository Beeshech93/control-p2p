# P2P CONTROL HTG

Plataforma privada de gestión financiera, contabilidad en **Haitian Gourde (HTG)** e inventario **USDT** para operaciones **Binance P2P**.

> No es un exchange, bot de trading ni sistema de señales. Es un sistema real de control financiero y contabilidad de partida doble.

---

## Arquitectura

- **Frontend:** Next.js 15 App Router, React 19, TypeScript (strict), Tailwind CSS v4, Recharts, Lucide Icons
- **Motor Financiero:** `decimal.js` (cero aritmética de punto flotante para dinero), costo promedio ponderado (WAC)
- **Base de Datos y Auth:** Supabase PostgreSQL + Supabase Auth + Row Level Security (RLS)
- **Integración Binance:** Endpoint oficial `GET /sapi/v1/c2c/orderMatch/listUserOrderHistory` (HMAC-SHA256, solo lectura)
- **Automatización:** Vercel Cron Job (`/api/cron/sync`) protegido con `CRON_SECRET`
- **Exportaciones:** Excel (`.xlsx`), CSV (UTF-8) y PDF

---

## 1. Instalación Local

```bash
npm install
cp .env.example .env.local
```

Genera una clave maestra de cifrado AES-256-GCM (32 bytes / 64 hex chars):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Completa en `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (solo servidor)
- `ENCRYPTION_MASTER_KEY`
- `CRON_SECRET`

---

## 2. Configuración de Supabase

1. Crea un proyecto en Supabase.
2. En **SQL Editor**, ejecuta la migración [0001_initial_schema.sql](supabase/migrations/0001_initial_schema.sql).
3. Esto crea las 11 tablas con UUID, precisión `NUMERIC(24,8)`, índices, restricciones únicas, vistas seguras y **Row Level Security (RLS)** por usuario.
4. Al registrar tu usuario en `/login`, el trigger `handle_new_user` crea automáticamente tu perfil y plan de cuentas inicial en HTG.

---

## 3. Configuración Segura de Binance API

1. Ve a **Binance → Gestión de API**.
2. Crea una nueva API Key y habilita **únicamente** `Enable Reading` (solo lectura).
3. **Nunca** habilites retiros, Spot/Margin Trading, Futuros ni transferencias internas.
4. Vincula la API Key en la página **Conexión Binance** (`/binance`). El servidor valida permisos mediante `/sapi/v1/account/apiRestrictions` antes de cifrarla con AES-256-GCM y guardarla.

**Límites oficiales de Binance C2C API respetados por el cliente:**
- Ventana máxima por consulta: **30 días** (se divide automáticamente).
- Antigüedad máxima consultable: **6 meses**.
- Paginación: hasta **100 registros por página**.
- Prevención de duplicados mediante índice único `(user_id, order_number)`.
- Reintentos automáticos con *exponential backoff* ante errores `429`/`418`/`5xx`.

---

## 4. Despliegue en Vercel

1. Sube el repositorio a GitHub.
2. Importa el proyecto en Vercel.
3. Configura todas las variables de entorno de `.env.example` en **Settings → Environment Variables**.
4. El archivo `vercel.json` activa automáticamente la sincronización programada cada 15 minutos en `/api/cron/sync`.

---

## 5. Pruebas y Verificación

```bash
npm run typecheck
npm run test
npm run lint
npm run build
```

---

## 6. Respaldo y Recuperación (Backup & Recovery)

- **Base de datos:** Activa los backups automáticos diarios en **Supabase → Database → Backups** o exporta con:
  ```bash
  pg_dump "$DATABASE_URL" > backup_p2p_control_$(date +%F).sql
  ```
- **Exportaciones contables:** Descarga periódicamente reportes Excel/CSV/PDF desde `/reports`.
- **Rotación de secretos:** Si rotas `ENCRYPTION_MASTER_KEY`, elimina y vuelve a vincular tu API Key de solo lectura en `/binance`.
