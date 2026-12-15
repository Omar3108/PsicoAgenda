# Guía de Despliegue Gratuito — PsicoAgenda (Neon + Render + Vercel)

Esta guía resume el despliegue a producción de **PsicoAgenda** en la capa gratuita recomendada:
- **Base de datos:** Neon (PostgreSQL 16)
- **Backend API:** Render (Docker / Quarkus Java 21)
- **Frontend PWA:** Vercel (React + Vite + `vite-plugin-pwa`, HTTPS automático)

---

## 1. Subir el proyecto a GitHub

```powershell
git remote add origin https://github.com/<TU-USUARIO>/<TU-REPO>.git
git branch -M main
git push -u origin main
```

---

## 2. Base de datos gratuita en Neon (PostgreSQL 16)

1. Crea una cuenta en [neon.tech](https://neon.tech) y crea un proyecto llamado `psicoagenda`.
2. En **Connection Details**, copia el host, nombre de base de datos, usuario y contraseña.
3. Construye la URL JDBC con SSL obligatorio:
   ```
   DB_JDBC_URL=jdbc:postgresql://<TU-HOST-NEON>/<TU-DB>?sslmode=require
   ```
   *(Las tablas se crearán automáticamente al arrancar el backend gracias a Flyway `V1__initial_schema.sql`.)*

---

## 3. Backend (Quarkus Docker) en Render

1. Crea una cuenta en [render.com](https://render.com) y elige **New → Web Service** (o usa **New → Blueprint** y selecciona `render.yaml`).
2. Configura:
   - **Root Directory:** `backend`
   - **Environment:** `Docker`
   - **Plan:** `Free`
   - **Health Check Path:** `/api/health`
3. Agrega las siguientes **Environment Variables**:
   - `DB_JDBC_URL`: `jdbc:postgresql://<TU-HOST-NEON>/<TU-DB>?sslmode=require`
   - `DB_USER`: usuario de Neon
   - `DB_PASSWORD`: contraseña de Neon
   - `ADMIN_EMAIL`: correo privado de la psicóloga
   - `ADMIN_NAME`: nombre a mostrar (ej. `Dra. ...`)
   - `ADMIN_PASSWORD`: contraseña segura (se guarda encriptada con BCrypt al primer arranque)
   - `JWT_ISSUER`: `https://psicoagenda.app`
   - `JWT_EXPIRATION_HOURS`: `24`
   - `CORS_ORIGINS`: `https://<TU-APP>.vercel.app` *(sin barra final)*
4. **(Recomendado para producción) Llaves RSA propias en Render Secret Files:**
   - Genera un par RSA-2048 nuevo (`privateKey.pem` y `publicKey.pem`).
   - Súbelos en Render → **Secret Files** (`/etc/secrets/privateKey.pem` y `/etc/secrets/publicKey.pem`).
   - Agrega las variables:
     - `JWT_PRIVATE_KEY_LOCATION=/etc/secrets/privateKey.pem`
     - `JWT_PUBLIC_KEY_LOCATION=/etc/secrets/publicKey.pem`
5. Verifica que `https://<TU-BACKEND>.onrender.com/api/health` responda `{"status":"UP","service":"psicoagenda-backend"}`.
6. *(Opcional)* Configura un monitor gratuito en [UptimeRobot](https://uptimerobot.com) cada 14 minutos hacia `/api/health` en horario laboral para minimizar la hibernación del plan gratuito.

---

## 4. Frontend PWA en Vercel

1. Crea una cuenta en [vercel.com](https://vercel.com) e importa tu repositorio de GitHub.
2. Configura:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Agrega la variable de entorno:
   - `VITE_API_URL`: `https://<TU-BACKEND>.onrender.com/api`
4. Haz clic en **Deploy**.
5. Copia la URL asignada por Vercel (ej. `https://psicoagenda.vercel.app`) y asegúrate de que coincida exactamente con `CORS_ORIGINS` en Render.

---

## 5. Instalación PWA y Migración Inicial del Excel

1. **Instalar en Android (Chrome):** abre la URL de Vercel y toca **Instalar app** (en el banner superior o menú ⋮ → *Instalar aplicación*).
2. **Instalar en iPhone / iPad (Safari):** abre la URL de Vercel → toca **Compartir** → **Agregar a inicio**.
3. **Migrar pacientes y saldos actuales:**
   - Inicia sesión con las credenciales configuradas (`ADMIN_EMAIL` / `ADMIN_PASSWORD`).
   - Ve a **Pacientes → Importar Excel**.
   - Descarga la plantilla `.xlsx`, pega tus pacientes actuales con su **tarifa** y **saldo inicial** (positivo = deuda previa, negativo = saldo a favor), sube el archivo y confirma la importación.
4. **Respaldo mensual:** desde **Resumen → Exportar Excel (.xlsx)** puedes guardar una copia de seguridad mensual en tu computadora o nube personal.
