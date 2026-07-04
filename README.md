# Simulador Interactivo - Ascenso de Categoría 2026

Ejemplo de página web estática para practicar preguntas del ascenso de categoría del Magisterio boliviano.

## Qué incluye

- HTML5 semántico.
- CSS3 responsive, estilo similar a simulador móvil.
- JavaScript ES6.
- AJAX con `fetch()` para cargar `preguntas.json`.
- Fallback con `XMLHttpRequest`.
- Lectura por voz con Web Speech API.
- Sonidos de correcto / incorrecto con Web Audio API.
- Temporizador de 2 horas y 10 minutos.
- Puntaje, progreso y guardado local con `localStorage`.
- PWA básica con `manifest.webmanifest` y `sw.js`.
- Banco de preguntas editable en JSON.

## Cómo probarlo localmente

No abras el archivo con doble clic usando `file://`, porque AJAX puede bloquear la carga del JSON.

Opción rápida con Python:

```bash
cd simulador-magisterio-bolivia
python -m http.server 8000
```

Luego abre:

```txt
http://localhost:8000
```

También puedes usar la extensión **Live Server** de Visual Studio Code.

## Cómo subirlo a GitHub Pages

1. Crea un repositorio en GitHub, por ejemplo: `simulador-magisterio-bolivia`.
2. Sube todos los archivos y carpetas de este proyecto.
3. En GitHub entra a **Settings**.
4. Entra a **Pages**.
5. En **Build and deployment**, selecciona:
   - Source: `Deploy from a branch`
   - Branch: `main`
   - Folder: `/root`
6. Guarda los cambios.
7. Espera unos minutos y abre el enlace que GitHub Pages te genere.

## Cómo agregar más preguntas

Edita el archivo:

```txt
preguntas.json
```

Estructura de una pregunta:

```json
{
  "id": 26,
  "categoria": "Promociones de categoría",
  "dificultad": "Básico",
  "pregunta": "Texto de la pregunta",
  "opciones": [
    "Opción A",
    "Opción B",
    "Opción C",
    "Opción D"
  ],
  "correcta": 1,
  "fundamento": "Artículo 37",
  "explicacion": "Explicación breve de la respuesta correcta."
}
```

Índice de respuesta correcta:

```txt
0 = A
1 = B
2 = C
3 = D
```

## Audio

La página no usa archivos MP3. Usa la voz instalada en el navegador del usuario mediante Web Speech API.

En móviles, primero presiona un botón como **Leer pregunta** o activa **Leer automáticamente**, porque algunos navegadores solo permiten audio después de una acción del usuario.

## Archivo principal

- `index.html`: estructura de la página.
- `styles.css`: diseño visual.
- `app.js`: lógica del simulador, AJAX, voz, temporizador y puntaje.
- `preguntas.json`: banco de preguntas.
- `sw.js`: modo offline básico.
- `manifest.webmanifest`: configuración PWA.
