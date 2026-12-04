# Fundación Alma — App Móvil PWA, Registro de Usuarios, Motor Multiagente IA y Respaldo en Google Drive

Aplicación móvil progresiva (**PWA**) respaldada por un **motor web multiagente de inteligencia artificial**, **sistema de registro e inicio de sesión**, **notificaciones de seguimiento emocional**, **orientación profesional ante alto estrés, depresión y tristeza** (con pasajes bíblicos de consuelo opcionales) y **alojamiento/respaldo automático en Google Drive**.

## Alojamiento en Google Drive (`Fundación Alma`)

- **Carpeta principal**: `Fundación Alma`
  - `Base de Datos/db.json` — Base de datos sincronizada automáticamente en vivo tras cada registro, conversación, diario emocional, notificación o cita.
  - `Base de Datos/usuarios-registrados.csv` — Listado limpio de usuarios registrados (Nombre, Correo, Fecha de registro y actividad; contraseñas nunca exportadas).
  - `Código Fuente/` — Paquete completo del proyecto (`fundacion-alma-proyecto.tar.gz`) y documentación (`README.md`).
  - `Identidad Visual/` — Emblema oficial e íconos PWA (`logo.jpg`, `icon-192.png`, `icon-512.png`).

## Arquitectura del Motor Multiagente

1. **Sofía · Recepción y Triaje (`triage`)**: Bienvenida personalizada por nombre, evaluación emocional y enrutamiento inteligente.
2. **Clara · Escucha Empática, Tristeza y Depresión (`empathy`)**: Contención compasiva, activación conductual suave y derivación profesional ante depresión o duelo.
3. **Calma · Alto Estrés y Ansiedad (`anxiety`)**: Regulación somática y recomendación directa de respiración 4-7-8 y anclaje sensorial 5-4-3-2-1.
4. **Mente · Ejercicios TCC (`cbt`)**: Reestructuración cognitiva y preguntas socráticas vinculadas al Registro de Pensamientos.
5. **Faro · Protocolo de Crisis (`crisis`)**: Capa determinística prioritaria (activa siempre antes del LLM) que detecta señales de autolesión o riesgo vital, muestra líneas gratuitas 24/7 y escala al equipo de guardia.
6. **Pasajes Bíblicos de Consuelo (`scriptureLibrary.js`)**: Cuando resulta pertinente en la conversación (y está activo en las preferencias del usuario), el sistema acompaña la guía psicológica con breves versículos de esperanza y descanso.

## Sistema de Registro y Seguridad

- Formulario de registro que solicita **Nombre completo**, **Correo electrónico** y **Crear contraseña** (mínimo 8 caracteres).
- Contraseñas cifradas con **`crypto.scryptSync`** y sal aleatoria por usuario.
- Sesiones protegidas con cookies firmadas `HttpOnly; SameSite=Lax`.
- Botón **Ayuda Urgente · SOS** disponible incluso antes de iniciar sesión.

## Notificaciones de Seguimiento Emocional

- Notificaciones nativas PWA + bandeja interna en la pestaña **Seguimiento**.
- Modo **Inteligente** que adapta el tono y la frecuencia según tu último estado de ánimo o señales de estrés/tristeza/depresión.
- Control para activar/desactivar reflexiones con pasajes bíblicos en cualquier momento.

## Ejecución Local

```bash
npm install
cp .env.example .env
npm start
```

> **Aviso clínico y ético:** Fundación Alma utiliza inteligencia artificial como herramienta de acompañamiento y orientación emocional; no sustituye un diagnóstico médico ni terapia clínica profesional en emergencias.
