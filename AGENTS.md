---
description: Reglas de flujo de trabajo para el proyecto CIMA
---

# Reglas del proyecto CIMA

## Actualizar siempre el ejecutable (`npm run build:exe`)
- Después de aplicar cualquier cambio en el código del proyecto (`client/`, `server/` o `electron/`), **ejecuta siempre `npm run build:exe`** desde la raíz del proyecto antes de dar por finalizada la tarea, para que `release\CIMA.exe` refleje inmediatamente los cambios en la aplicación de escritorio.
- Nunca borres ni sobrescribas los datos existentes en `server/cima.db` ni las claves en `server/.env`.
