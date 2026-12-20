# Desplegar Poke Me Site (Vercel + Neon + Cloudflare R2)

Todo es gratis para empezar. Tiempo estimado: 20–30 minutos.

## 1. Base de datos (Neon)
1. Crea un proyecto en https://neon.tech (Postgres).
2. Copia la **connection string con pooling** ("Pooled connection") como `DATABASE_URL`.
3. Copia también la conexión **directa** ("Direct connection") como `DATABASE_URL_UNPOOLED`; se usa al ejecutar migraciones. Neon suele guardar ambos valores en `.env.local` con `neon deploy`.

## 2. Archivos (Cloudflare R2)
1. En Cloudflare → R2 → crea un bucket (por ejemplo `pokeme-media`).
2. En el bucket → Settings → activa el acceso público (dominio `r2.dev` o un dominio propio). Copia la URL pública → `R2_PUBLIC_URL`.
3. R2 → Manage API tokens → crea un token con permiso *Object Read & Write* para ese bucket. Copia `Account ID`, `Access Key ID` y `Secret Access Key`.

## 3. Vercel
1. Sube el proyecto a un repositorio de GitHub e impórtalo en https://vercel.com/new.
2. En *Environment Variables* agrega `DATABASE_URL` y `DATABASE_URL_UNPOOLED`, además de `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` y `R2_PUBLIC_URL` si configuras R2. Copia los valores desde Neon/R2; no subas `.env.local` a GitHub.
3. Despliega. Vercel ejecuta el script `vercel-build`, que **aplica las migraciones de la base de datos** y luego compila el sitio.
4. **Registra de inmediato el usuario `reb`** (el nombre reservado del creador): en una base nueva, cualquier persona podría reclamarlo antes que tú.

## 4. Dominio .app
1. Compra el dominio en el registrador que prefieras.
2. Vercel → Settings → Domains → agrega tu dominio y copia en el DNS del registrador los registros que Vercel te indique.
3. Vercel emite el certificado HTTPS solo (los dominios .app lo exigen).

## Desarrollo local
En la portada, **Try the site editor** abre un sitio de prueba sin cuenta ni base de datos. Se guarda solo en el almacenamiento local de ese navegador; no se publica ni se comparte, y las imágenes subidas al demo tienen un límite de 512 KB por archivo.

```bash
cp .env.example .env.local     # completa DATABASE_URL (un Postgres local o una rama de Neon)
pnpm install
pnpm db:migrate                # crea las tablas
pnpm db:seed-demo              # opcional: cuentas demo (solo desarrollo)
pnpm dev
```

## Cambios de esquema
Edita `lib/server/db/schema.ts`, ejecuta `pnpm db:generate` y confirma la carpeta `drizzle/`. Las migraciones se aplican solas en el siguiente despliegue.

## Límites a tener en cuenta
- Las subidas pasan por la función de Vercel, que acepta cuerpos de hasta ~4,5 MB; por eso imágenes y MP3 están limitados a 4 MB (`MAX_IMAGE_MB` / `MAX_AUDIO_MB` en `lib/site-utils.ts`).
- Los archivos que dejan de usarse no se borran de R2 todavía.

## Límites de tasa y actualizaciones periódicas
Cada acción tiene su propio presupuesto y ventana de tiempo (`lib/server/rate-limit.ts`, tabla `rate_limits`), para que nada se ejecute todo a la vez:

| Acción | Límite |
|---|---|
| Registro (por IP) | 5 / hora y 12 / día |
| Login (por IP) | 30 / 10 min; por IP + usuario: 8 / 10 min |
| Pokes (por usuario) | 15 / 10 min y 80 / día |
| Mensajes de chat | 15 / min y 250 / hora |
| Guardar el sitio | 20 / 5 min y 300 / día |
| Subir archivos | 8 / 10 min y 40 / día |
| Bloquear usuarios | 20 / hora |
| Búsqueda de películas (por IP) | 30 / min |

Al superarlos, la API responde 429 con `Retry-After`. Ajusta los números en `RULES`.

En el navegador, cada sección se actualiza a su propio ritmo (`lib/polling.ts`): chat abierto cada 4 s, notificaciones 15 s, lista de chats 20 s, perfil 30 s y directorio 45 s, con ±20 % de variación aleatoria, 3× más lento tras 1 minuto sin actividad y 6× tras 5 minutos. SWR pausa las actualizaciones con la pestaña oculta y reintenta los errores con esperas crecientes. Esto reduce mucho las horas de cómputo de Neon.

## Advertencia de edad en pokes
Si alguien con la edad mínima (13) hace poke a alguien de 17 o más, o al revés, la API responde 409 (`age_gap`) y la web pide confirmación. Las edades son autodeclaradas y quien no pone edad no activa la advertencia. Los umbrales están en `MIN_AGE` y `ADULT_WARNING_AGE` (`lib/site-utils.ts`).
