# CIMA

Aplicación de escritorio en **Electron** para la gestión personal de proyectos de desarrollo, diseñada con una estética **Liquid Glass** (vidrio translúcido con desenfoque Acrylic nativo en Windows y vibrancy en macOS) y animaciones fluidas con **Framer Motion**.

---

## Características principales

### Estética Liquid Glass y Panel de Configuración persistente
- **Transparencia real del escritorio:** ventana configurada con efecto `acrylic` en Windows 11 y `vibrancy` en macOS, sobre capas translúcidas con brillos especulares.
- **Configuración persistente en `%APPDATA%\CIMA\` y SQLite:** accesible desde el botón de engranaje en la barra superior.
  - **Idioma bilingüe (ES / EN):** cambio en vivo entre español e inglés en toda la interfaz.
  - **Apariencia y colores:** 5 presets de tema (*CIMA Carmesí*, *Liquid Cyan*, *Esmeralda*, *Amatista* y *Ámbar*), selector de color personalizado y control deslizante para ajustar la opacidad del fondo (`0.20` a `0.90`).
  - **Selector de editor de código:** elige entre Antigravity, Visual Studio Code, Cursor, Windsurf, Zed o cualquier comando/ruta personalizada.
  - **Ícono y branding personalizable:** sube una imagen (`.png`, `.jpg`, `.webp` o `.ico`) para aplicarla al header, al emblema del Dashboard y al ícono nativo de la ventana de Electron, con opción de restablecer los valores por defecto.

### Dashboard de inicio (Bento editable)
- **Widgets editables y reordenables:** activa el modo *Editar dashboard* para agregar o quitar bloques desde el catálogo (Métricas, Pulso de proyectos, Notas sin revisar, Calendario, Captura rápida, Últimas updates, Estado de repositorios GitHub y Proyectos recientes) y reordenarlos arrastrando y soltando o con los botones de movimiento.
- **Reloj y estado general:** hora en tiempo real y anillo de progreso global de tareas.
- **Calendario con fechas personalizadas:** combina las *deadlines* de proyectos/notas con fechas de interés personalizadas por categoría (`Prueba`, `Tarea`, `Entrega`, `Recordatorio`, `Otro`), con creación directa al hacer clic en cualquier día, edición y estado completado.
- **Pulso de proyectos:** resumen rápido por estado (`Producción`, `Pruebas`, `Mantenimiento`, `Finalizado`, `Cancelado`).
- **Accesos rápidos, notas pendientes y últimas versiones:** vista consolidada de tareas sin revisar y actualizaciones documentadas recientes.

### Espacio de trabajo en 3 columnas
- **4 pestañas independientes por proyecto:**
  1. `Notas`: CRUD de notas tipadas (`improvement`, `bug`, `update`, `general`), deadlines opcionales y filtrado.
  2. `Archivos Locales`: vinculación de carpeta local (`local_path`), árbol de archivos y visor de código con resaltado de sintaxis.
  3. `Repositorio GitHub`: lectura de árbol y código directamente desde la API de GitHub (`owner/repo`) sin necesidad de clonar localmente.
  4. `Gemini Notebook`: vínculo directo al notebook asociado al proyecto para abrirlo en el navegador predeterminado.
- **Grafo de Conexiones interactivo:** visualización de dependencias (`import` / `require`) entre los archivos del proyecto.
- **Historial de Versiones y Commits:** línea temporal de releases guardadas e historial de commits locales o remotos.
- **Flujo "Documentar Update":**
  - Versionado semántico rápido (`+Patch`, `+Minor`, `+Major`) y agrupación automática de notas completadas sin documentar.
  - Guía interactiva (*Cheat Sheet*) de **Conventional Commits** para insertar o cambiar prefijos (`feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `build`, `ci`) en un clic.
  - Ejecución opcional de `git commit` y `git push` desde el mismo modal al publicar una versión.
- **Productividad:** paleta de comandos (`Ctrl + K`), atajos de teclado (`N`, `F`, `?`, `Esc`) y botones rápidos para abrir la carpeta del proyecto en tu IDE, en el Explorador de archivos o abrir Gemini/Notebook.

---

## Vista previa

Cuando agregues las capturas de pantalla en la carpeta `assets/`, descomenta el siguiente bloque para mostrarlas en este README:

<!--
| Dashboard de inicio (Bento) | Espacio de trabajo |
| :---: | :---: |
| ![Dashboard de inicio](assets/dashboard-preview.png) | ![Espacio de trabajo](assets/workspace-preview.png) |

| Modal Documentar Update | Panel de Configuración |
| :---: | :---: |
| ![Modal Documentar Update](assets/release-modal.png) | ![Panel de Configuración](assets/settings-preview.png) |
-->

---

## Descarga e instalación

### Opción A — Descarga directa (Windows)
1. Ve a la sección **[Releases](https://github.com/Jota216/CIMA/releases)** de este repositorio y descarga `CIMA.exe`.
2. Ejecuta `CIMA.exe` directamente (es portable y no requiere instalador).
3. **Datos persistentes:** CIMA guarda automáticamente tu base de datos SQLite (`cima.db`), variables opcionales (`.env`), ajustes visuales (`settings.json`) e ícono personalizado dentro de `%APPDATA%\CIMA\`, de modo que no pierdes información al actualizar a una nueva versión del ejecutable.

### Opción B — Ejecutar o compilar desde el código fuente

#### Requisitos
- **Node.js** (v18 o superior)
- **Git**

#### 1. Clonar e instalar dependencias
```bash
git clone https://github.com/Jota216/CIMA.git
cd CIMA
npm install
npm --prefix client install
npm --prefix server install
```

#### 2. Configuración opcional de entorno
Todas las variables son opcionales. Si deseas habilitar repositorios privados de GitHub o definir un editor CLI por defecto en `.env`:

```bash
cp server/.env.example server/.env
```

Edita `server/.env` según lo que necesites:
- `GITHUB_TOKEN`: token personal de GitHub (scope `repo`) para acceder a repositorios privados en la pestaña **Repositorio GitHub**.
- `IDE_COMMAND`: comando o ruta del IDE por defecto para el botón **Abrir en IDE** (por defecto `antigravity`; también configurable visualmente en Configuraciones).

*(En la versión empaquetada `CIMA.exe`, estas mismas variables se leen desde `%APPDATA%\CIMA\.env`.)*

#### 3. Scripts disponibles (desde la raíz)
- `npm run dev:electron`: levanta backend (`127.0.0.1:4711`), frontend Vite (`localhost:4710`) y abre la ventana nativa de Electron en modo desarrollo con recarga automática.
- `npm run dev`: inicia únicamente backend (`4711`) y frontend web (`4710`).
- `npm run build:client`: compila el frontend React/Vite en `client/dist`.
- `npm run build:server`: compila el backend TypeScript en `server/dist`.
- `npm run build:exe`: compila frontend y backend y genera el ejecutable portable de Windows en `release/CIMA.exe`.

---

## Licencia

Este proyecto está bajo la licencia MIT. Consulta el archivo [LICENSE](LICENSE) para más detalles.
