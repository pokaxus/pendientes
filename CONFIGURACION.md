# Configuración

Pasos que hay que hacer una sola vez. Sin ellos la app funciona igual, pero guarda los datos solo en el navegador y sin búsqueda automática.

## 0. Publicar la web (GitHub Pages)

1. En GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**. En el plan gratuito, el repositorio tiene que ser público. No contiene datos ni claves secretas.
2. **Actions → "Publicar en GitHub Pages" → Run workflow**. A partir de ahí, cada `git push` publica solo.
3. La app queda en `https://pokaxus.github.io/pendientes/`.

## 1. Proyecto de Supabase

1. Crea una cuenta en [supabase.com](https://supabase.com) y un proyecto nuevo (plan gratuito).
2. **SQL Editor → New query**: pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y pulsa **Run**.
3. **Authentication → Users → Add user → Create new user**: tu correo y una contraseña, con **Auto Confirm User** marcado.
4. **Authentication → Sign In / Providers**: desactiva **Allow new users to sign up**, para que nadie más pueda crearse una cuenta.
5. **Project Settings → API** (o **Data API** y **API Keys**): copia la **Project URL** y la **publishable key** (o la *anon key*) y pégalas en [`src/config.js`](src/config.js). Son públicas, se pueden subir a GitHub.

## 2. Claves de las APIs

| Servicio | Dónde | Qué guardar |
|---|---|---|
| TMDB | themoviedb.org → Ajustes → API → solicitar clave (uso personal) | **API Read Access Token** |
| IGDB | Cuenta de Twitch con verificación en dos pasos → [dev.twitch.tv/console](https://dev.twitch.tv/console) → Register Your Application (OAuth Redirect URL: `http://localhost`, categoría: Application Integration) | **Client ID** y **Client Secret** (New Secret) |
| Google Books | [console.cloud.google.com](https://console.cloud.google.com) → crear proyecto → habilitar **Books API** → Credenciales → Crear clave de API | La clave. Es opcional, pero sin ella Google limita mucho las consultas |
| Open Library | — | No necesita clave |

En Supabase: **Edge Functions → Secrets** y añade:

| Nombre | Valor |
|---|---|
| `TMDB_TOKEN` | API Read Access Token de TMDB |
| `IGDB_CLIENT_ID` | Client ID de Twitch |
| `IGDB_CLIENT_SECRET` | Client Secret de Twitch |
| `GOOGLE_BOOKS_KEY` | clave de Google Books (opcional) |
| `ALLOWED_ORIGINS` | `https://pokaxus.github.io,http://localhost:5173` |

## 3. Desplegar la función `media`

Desde la carpeta del proyecto. El *project ref* es la parte de tu Project URL antes de `.supabase.co`.

```
npx supabase login
npx supabase functions deploy media --no-verify-jwt --use-api --project-ref TU_PROJECT_REF
```

`--no-verify-jwt` es correcto: la propia función comprueba que haya una sesión iniciada y rechaza el resto.

## 4. Subir y probar

```
git add src/config.js
git commit -m "Configurar Supabase"
git push
```

Abre la app, pulsa el botón de cuenta (arriba a la derecha) e inicia sesión con el usuario del paso 1.3. Lo que tuvieras guardado en ese navegador se sube automáticamente.

**Instalar la app:** en el móvil, abre la web y usa «Añadir a pantalla de inicio» (Safari) o «Instalar aplicación» (Chrome). En el ordenador, usa el icono de instalar de la barra de direcciones.
