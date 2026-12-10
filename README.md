<div align="center">

<h1>CIMA</h1>

<h3>Centro de Mando local para proyectos de desarrollo con estética Liquid Glass, grafo de dependencias y control de versiones integrado.</h3>

<br/>

[![Releases](https://img.shields.io/github/v/release/Jota216/CIMA?style=for-the-badge&logo=github&label=Download&color=dc2626)](https://github.com/Jota216/CIMA/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-e11d48.svg?style=for-the-badge)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%2011%20%7C%20macOS-18181b?style=for-the-badge&logo=windows&logoColor=white)](#descarga-e-instalación)

<br/>

[![Electron](https://img.shields.io/badge/Electron-2B2E3A?style=flat-square&logo=electron&logoColor=47848F)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18181B?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-18181B?style=flat-square&logo=typescript&logoColor=3178C6)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-18181B?style=flat-square&logo=tailwind-css&logoColor=06B6D4)](https://tailwindcss.com/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-18181B?style=flat-square&logo=framer&logoColor=white)](https://www.framer.com/motion/)
[![SQLite](https://img.shields.io/badge/SQLite-18181B?style=flat-square&logo=sqlite&logoColor=38BDF8)](https://www.sqlite.org/)

<br/>

[Características](#-características-principales) · [Vista Previa](#-vista-previa) · [Integraciones](#-editores-y-agentes-soportados) · [Instalación](#-descarga-e-instalación) · [Desarrollo](#-compilar-desde-el-código-fuente) · [Atajos](#-atajos-de-teclado)

</div>

---

> [!TIP]
> **100% Local y Privado:** CIMA almacena tu base de datos SQLite (`cima.db`), preferencias visuales (`settings.json`) e ícono personalizado en `%APPDATA%\CIMA\`. Tus proyectos y notas nunca salen de tu equipo y sobreviven intactos a cada actualización.

## 🚀 Descripción General

**CIMA** es una aplicación de escritorio diseñada para centralizar el ciclo de vida de tus proyectos de software sin depender de tableros en la nube. Combina una interfaz translúcida **Liquid Glass** (con efecto *Acrylic* nativo en Windows 11 y *Vibrancy* en macOS) con herramientas reales para desarrolladores: exploración híbrida de código (local y GitHub), grafo interactivo de imports, calendario de entregas y publicación de versiones con **Conventional Commits** y ejecución automática de Git.

---

## ✨ Características Principales

### 🪟 Estética Liquid Glass y Personalización Total
- **Transparencia nativa del sistema:** ventana sin marcos opacos con desenfoque `acrylic` en Windows 11 y `vibrancy` en macOS, acompañada de micro-interacciones fluidas con **Framer Motion**.
- **Panel de Configuración persistente:**
  - **Soporte bilingüe (ES / EN):** cambio instantáneo entre español e inglés en toda la aplicación.
  - **Temas y opacidad en vivo:** 5 paletas predefinidas (*CIMA Carmesí*, *Liquid Cyan*, *Esmeralda*, *Amatista* y *Ámbar*), selector de color personalizado en tiempo real y deslizador de transparencia (`0.20` a `0.90`).
  - **Identidad personalizable:** carga tu propio logotipo (`.png`, `.jpg`, `.webp`, `.ico`) para aplicarlo tanto en la interfaz como en el ícono nativo de la ventana y barra de tareas.

### 📊 Dashboard de Inicio (Bento Editable)
- **Grilla modular configurable:** activa el modo *Editar dashboard* para mostrar, ocultar o reordenar widgets (*Reloj y progreso global*, *Pulso de proyectos*, *Calendario y agenda*, *Estado de repositorios*, *Notas sin revisar*, *Captura rápida* y *Últimas updates*).
- **Calendario inteligente:** unifica automáticamente las *deadlines* de tus proyectos y notas con eventos personalizados por categoría (`Prueba`, `Tarea`, `Entrega`, `Recordatorio`, `Otro`).
- **Radar de pendientes:** alerta visual de notas sin revisar con más de 7 días de antigüedad y anillo de avance global.

### 🧩 Espacio de Trabajo en 3 Columnas
1. **Columna Izquierda — Navegación y Estados:** filtrado rápido por estado (`Producción`, `Pruebas`, `Mantenimiento`, `Finalizado`, `Cancelado`) con contador de tareas pendientes.
2. **Columna Central — Gestión y Código:**
   - **Notas tipadas:** organización por categoría (`Mejora`, `Bug`, `Actualización`, `General`) con fechas límite opcionales.
   - **Archivos Locales:** vinculación directa a carpetas de tu disco (`local_path`), árbol de directorios y visor de código con resaltado de sintaxis.
   - **Repositorio GitHub:** inspección de archivos remotos directamente mediante la API de GitHub (`owner/repo`) sin necesidad de clonar el proyecto.
   - **Agente de IA / Notebook:** acceso directo en un clic al asistente de IA asignado al proyecto o a su notebook de documentación.
3. **Columna Derecha — Contexto Técnico Permanente:**
   - **Grafo de Conexiones:** visualización interactiva estilo telaraña de las dependencias (`import` / `require`) entre los archivos del proyecto.
   - **Historial de Versiones y Commits:** línea temporal de releases documentadas junto al historial real de commits locales o remotos.

### 🏷️ Flujo "Documentar Update" y Git
- **Versionado semántico en un clic:** botones rápidos `+Patch`, `+Minor` y `+Major` que agrupan automáticamente todas las notas completadas pendientes de documentar.
- **Cheat Sheet de Conventional Commits:** guía interactiva integrada para aplicar prefijos estándar (`feat`, `fix`, `refactor`, `style`, `docs`, `chore`, `perf`, `test`, `build`, `ci`).
- **Automatización Git opcional:** ejecuta `git commit` y `git push` directamente sobre el repositorio local del proyecto al publicar una nueva versión.

---

## 🛠️ Editores y Agentes Soportados

Configura tus herramientas principales en **Ajustes** o asigna un **Agente de IA específico por proyecto** para abrir tu entorno de trabajo desde la cabecera de cada proyecto:

| Categoría | Herramientas soportadas |
| :--- | :--- |
| **Editores de Código (IDE)** | `Antigravity` · `Visual Studio Code` · `Cursor` · `Windsurf` · `Zed` · `Comando / Ruta personalizada` |
| **Agentes de IA** | `Gemini` · `Claude` · `ChatGPT` · `Cursor Agent` · `GitHub Copilot` · `Agente / URL personalizada` |
| **Control de Versiones** | `Git CLI local` (commits, push y log) · `GitHub REST API` (repositorios públicos y privados) |

---

## 🖼️ Vista Previa

<div align="center">
  <img src="assets/dashboard-preview.png" alt="Dashboard principal de CIMA" width="100%">
  <p><em>Dashboard principal con estética Liquid Glass y widgets Bento configurables.</em></p>
</div>

<details>
<summary><strong>Ver más capturas de la interfaz</strong></summary>
<br/>

| Espacio de trabajo (3 columnas y Grafo) | Documentar Update y Conventional Commits |
| :---: | :---: |
| ![Espacio de trabajo](assets/workspace-preview.png) | ![Documentar Update](assets/release-modal.png) |

| Panel de Configuración, Temas y Agentes |
| :---: |
| ![Panel de Configuración](assets/settings-preview.png) |

</details>

---

## 📦 Descarga e Instalación

### Opción A — Instalador para Windows (Recomendado)
1. Dirígete a la sección **[Releases](https://github.com/Jota216/CIMA/releases)** y descarga el instalador **`CIMA Setup x.x.x.exe`**.
2. Ejecuta el instalador: instalará CIMA en una ruta fija de usuario (`%LOCALAPPDATA%\Programs\CIMA\`), creará los accesos directos en el **Menú Inicio** y **Escritorio**, y te permitirá anclarlo permanentemente a la barra de tareas.
3. Al publicar futuras versiones, ejecutar el nuevo instalador actualizará la aplicación conservando intactos tus datos en `%APPDATA%\CIMA\`.

---

## 💻 Compilar desde el Código Fuente

### Requisitos previos
- **Node.js** `v18` o superior
- **Git**

### 1. Clonar el repositorio e instalar dependencias
```bash
git clone [https://github.com/Jota216/CIMA.git](https://github.com/Jota216/CIMA.git)
cd CIMA
npm install
npm --prefix client install
npm --prefix server install
```

### 2. Variables de entorno (Opcional)
CIMA funciona sin configuración adicional. Si deseas habilitar la lectura de repositorios privados de GitHub o definir un comando de IDE inicial:

```bash
cp server/.env.example server/.env
```

<details>
<summary><strong>Ver variables disponibles en <code>server/.env</code></strong></summary>
<br/>

| Variable | Descripción | Valor por defecto |
| :--- | :--- | :--- |
| `GITHUB_TOKEN` | Personal Access Token de GitHub (scope `repo`) para inspeccionar repositorios privados. | *(Vacío)* |
| `IDE_COMMAND` | Comando o ruta ejecutada al pulsar **Abrir en IDE** (también configurable desde Ajustes). | `antigravity` |

*(En la versión instalada, este archivo se lee desde `%APPDATA%\CIMA\.env`.)*

</details>

### 3. Comandos disponibles

| Comando | Acción |
| :--- | :--- |
| `npm run dev:electron` | Inicia backend (`127.0.0.1:4711`), frontend (`localhost:4710`) y abre Electron en modo desarrollo. |
| `npm run dev` | Ejecuta únicamente los servidores de frontend y backend en modo desarrollo. |
| `npm run build:client` | Compila la interfaz React/Vite en `client/dist`. |
| `npm run build:server` | Compila el servidor Node/TypeScript en `server/dist`. |
| `npm run build:exe` | Empaqueta la aplicación completa y genera el instalador NSIS en `release/`. |

---

## ⌨️ Atajos de Teclado

| Atajo | Acción |
| :---: | :--- |
| `Ctrl + K` | Abrir paleta rápida de búsqueda de proyectos y comandos |
| `N` | Crear una nueva nota en el proyecto activo |
| `F` | Alternar entre la vista de **Notas** y el explorador de **Archivos** |
| `?` | Abrir guía rápida de atajos y *Cheat Sheet* de Conventional Commits |
| `Esc` | Cerrar modales y paneles activos |

---

## 📄 Licencia

Distribuido bajo la licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para más información.