# Guía de Dominio Propio, Despliegue HTTPS y Alojamiento en Google Drive — Fundación Alma

## 1. Arquitectura recomendada (Dominio + App Web + Tu Google Drive)
Google Drive es un almacenamiento en la nube seguro, pero **no ejecuta servidores Node.js ni apunta directamente dominios `.com`/`.org`**. Por eso **Fundación Alma** usa la arquitectura híbrida profesional:
- **Alojamiento de Datos y Respaldos en tu Google Drive (`Fundación Alma`)**: Tu base de datos (`db.json`), el registro de usuarios (`usuarios-registrados.csv`), identidad visual y paquete del código fuente se guardan en tu carpeta privada de Google Drive.
- **Servidor Web HTTPS + Dominio Propio**: La app PWA + motor multiagente corre en un servicio en la nube (Render, Railway o Google Cloud Run) con **HTTPS gratuito** y se conecta a tu dominio propio (por ejemplo `fundacionalma.org` o `app.fundacionalma.org`).

## 2. Pasos para conectar tu dominio propio (ej. `fundacionalma.org`)
1. **Registra el dominio** en tu registrador preferido (Cloudflare Registrar, Porkbun, Namecheap o GoDaddy).
2. **Sube este proyecto a un repositorio privado de GitHub** (puedo crearlo por ti desde el chat en cualquier momento).
3. **Despliega en 2 clics en Render o Railway**:
   - En Render: *New → Blueprint* y selecciona el repositorio (detecta automáticamente `render.yaml`) o usa `Dockerfile` en Google Cloud Run / Railway.
   - Configura tus variables de entorno: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `SESSION_SECRET` y opcionalmente `GEMINI_API_KEY` u `OPENAI_API_KEY`.
4. **Conecta tu dominio personalizado**:
   - En el panel de Render/Railway/Cloud Run ve a **Custom Domains → Add Domain** e ingresa `fundacionalma.org` y `www.fundacionalma.org`.
   - Agrega el registro `CNAME` / `A` que te indique el panel en el DNS de tu registrador. El certificado SSL (**HTTPS**) se emite automáticamente y gratis en pocos minutos, permitiendo instalar **Fundación Alma** como app móvil PWA en Android y iOS.

## 3. Acceso Oculto de Administrador
Los usuarios normales nunca ven el botón **Panel Fundación**. Para entrar como administrador:
1. Abre **Iniciar sesión** en la pantalla principal (exactamente igual que cualquier usuario).
2. Ingresa tu correo y contraseña de administrador (inicialmente `admin@fundacionalma.org` / `AlmaAdmin2026!`, modificables de inmediato desde el propio panel en *Mi cuenta oculta de Administrador*).
3. Al iniciar sesión, entrarás automáticamente al **Panel Web · Fundación Alma**, y solo para tu sesión aparecerá la pestaña del panel.
