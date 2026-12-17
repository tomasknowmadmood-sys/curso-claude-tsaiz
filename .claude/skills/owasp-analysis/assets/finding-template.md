<!--
Plantilla de un hallazgo del informe de un auditor OWASP.
Usa una copia de este bloque por cada hallazgo y sustituye lo que está entre <...>.
Escribe en español. El código y los identificadores, tal cual aparecen en el proyecto.
-->

### <ID>: <título corto y concreto>

- **Categoría OWASP:** <A0X Nombre de la categoría> (añade las secundarias si aplican, por ejemplo "A02, A07")
- **Severidad:** <Crítica | Alta | Media | Baja>
- **Archivos:** `<ruta/relativa/al/paquete.ts:línea>`, `<otra/ruta.ts:línea-línea>`
- **Descripción:** <qué hace el código y por qué es un problema. Describe el comportamiento verificado, no una sospecha.>
- **Escenario de explotación:**
  1. <paso 1 del atacante, con el precio de entrada: ¿necesita cuenta? ¿qué rol?>
  2. <paso 2, con la petición o el dato concreto>
  3. <resultado: qué consigue>
- **Recomendación:** <corrección concreta, con el mecanismo (middleware, validación, configuración) y dónde aplicarlo>

<!--
Guía para rellenarlo:
- ID: `A01-1`, `A01-2`... (la categoría principal y un número correlativo).
- Severidad: usa los criterios de la skill owasp-analysis.
- Archivos: solo líneas que hayas leído. Si el problema es la ausencia de algo (por ejemplo, de rate limiting), cita el archivo donde debería estar.
- Si el hallazgo depende de otra capa (por ejemplo, de cómo un frontend renderiza un dato), dilo en la descripción como condición y no como hecho confirmado.
-->

---

## Plantilla de cierre del informe

### Categorías sin hallazgos

- **<A0X Nombre>:** <qué comprobaste y por qué lo das por limpio>

### Resumen

| ID | Severidad | Título |
|---|---|---|
| <ID> | <severidad> | <título> |

(Ordenada de más a menos crítica.)

### Notas fuera de alcance

- <problema visto fuera del paquete o de tus categorías, en una línea. Omitir la sección si no hay nada.>
