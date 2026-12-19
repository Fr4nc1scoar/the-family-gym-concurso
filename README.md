# Concurso "Gana 1 Mes Gratis" — The Family Gym

Aplicación web lista para compartir por Instagram, WhatsApp o QR, con **cuestionario de 4 preguntas**, **control anti-duplicados**, **panel de administración en tiempo real** y **ruleta de desempate integrada**.

## Archivos del proyecto

- `index.html` — Cuestionario público para los participantes (no revela respuestas ni puntaje).
- `admin.html` — Panel privado para ver participantes, calificados (4/4), exportar CSV y girar la ruleta de desempate.
- `css/styles.css` — Diseño oficial de The Family Gym (Navy `#04081F`, Gold `#F5C518` y acentos navideños para el logo).
- `js/config.js` — Configuración de marca, preguntas oficiales, validaciones y capa híbrida Firestore + LocalStorage.
- `js/quiz.js` — Lógica del formulario, preguntas, anti-duplicados y comprobante de participación.
- `js/admin.js` — Autenticación admin, tabla de respuestas, filtros, exportación CSV y gestión del ganador oficial.
- `js/roulette.js` — Motor de ruleta de desempate en Canvas HD con audio Web y confeti.
- `assets/logo-navidad.jpg` — Logo festivo oficial subido para el concurso.
- `assets/logo.png` / `assets/og-preview.jpg` — Favicon y vista previa para redes sociales.

## Acceso al Panel Admin

- Ruta: `admin.html` (o el enlace discreto **Panel Admin** en el pie de página de `index.html`).
- Contraseña por defecto: **`Gym2026`** (la misma de tu sistema `gym-finance-app`, verificada mediante hash SHA-256).

## Preguntas Oficiales

1. **¿En qué año abrió sus puertas The Family Gym?** → `2020`
2. **¿En qué lugar comenzó la historia de The Family Gym?** → `En una casa`
3. **¿Cuál es la misión y visión que define a The Family Gym?** → `Ser un gimnasio familiar dedicado a la atención personalizada de sus clientes`
4. **¿A qué disciplinas de entrenamiento se dedica The Family Gym?** → `Musculación y entrenamientos funcionales`

## Cómo probarlo localmente

Puedes abrir una terminal en esta carpeta y ejecutar:

```powershell
python -m http.server 8765
```

Luego abre en tu navegador:
- Cuestionario: `http://localhost:8765/index.html`
- Panel Admin: `http://localhost:8765/admin.html`

## Cómo publicarlo gratis (GitHub Pages o Vercel)

1. Crea un repositorio en GitHub (ej: `the-family-gym-concurso`) y sube todos los archivos de esta carpeta.
2. **Opción A (Vercel):** Importa el repositorio en [vercel.com](https://vercel.com), sin build command ni framework, y pulsa *Deploy*.
3. **Opción B (GitHub Pages):** Ve a *Settings → Pages → Source: Deploy from a branch (`main` / root)* y guarda.

## Base de Datos en Tiempo Real (Firebase Firestore)

El proyecto reutiliza la configuración del proyecto Firebase existente **`gym-finance-app`**, usando **colecciones completamente separadas** (no toca tus datos de `gyms`):

- `concurso_mes_gratis_entries` — Participaciones (el ID de cada documento es la cédula normalizada).
- `concurso_mes_gratis_meta` (doc `config`) — Estado del concurso (`isOpen`), ganador oficial y trazabilidad de sorteos.

Si en tu consola de Firebase el modo de seguridad bloquea la lectura/escritura (`permission-denied`), la app pasa automáticamente a **Modo Local** para que nunca falle. Para permitir la sincronización en tiempo real entre todos los teléfonos, agrega estas reglas en **Firestore Database → Rules**:

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /concurso_mes_gratis_entries/{cedula} {
      allow read, create, delete: if true;
      allow update: if false;
    }
    match /concurso_mes_gratis_meta/{docId} {
      allow read, write: if true;
    }
  }
}
```

> **Tip:** Antes de lanzar el concurso oficialmente, recuerda presionar **Pruebas → Borrar datos de prueba** en el panel si cargaste participantes ficticios, y puedes abrir/cerrar el concurso en cualquier momento desde el botón superior de `admin.html`.
