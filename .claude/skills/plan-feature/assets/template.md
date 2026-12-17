<!-- resttek-plan: {{yyyyMMdd}}-{{num_issue}}-{{breve_descripcion}} -->

# {{titulo_del_plan}}

## Metadatos

| Campo       | Valor                                         |
|-------------|-----------------------------------------------|
| Plan        | `{{yyyyMMdd}}-{{num_issue}}-{{breve_descripcion}}` |
| Rama git    | `{{num_issue}}-{{breve_descripcion}}`         |
| Issue       | #{{num_issue}}                                |
| Fecha       | {{yyyy-MM-dd}}                                |
| Tipo        | {{feat \| fix \| refactor \| perf \| docs \| test \| chore}} |
| Aplicaciones afectadas | {{api, web-admin, web-empleados, web-clientes, web-shared}} |
| Estado      | Borrador                                      |

## Tarea

<!-- Qué se pide y por qué, en 2-4 frases. En un bug: comportamiento actual, esperado y pasos para reproducirlo. -->

{{descripcion_de_la_tarea}}

## Contexto

<!-- Estado actual del código, archivos implicados (enlaces relativos) y documentación o convenciones que aplican. -->

{{estado_actual}}

**Archivos implicados**

- [{{archivo}}]({{ruta_relativa}}) — {{por_que_es_relevante}}

**Documentación y convenciones a respetar**

- {{convencion_o_documento}}

## Alcance

**Incluido**

- {{lo_que_se_hace}}

**Fuera de alcance**

- {{lo_que_no_se_hace}}

## Reparto por aplicación

<!--
Una fila por grupo de tareas. Reglas:
- Las tareas de un grupo de aplicación SOLO tocan archivos de su paquete (packages/<app>), para que se puedan implementar en paralelo sin conflictos.
- Lo que comparten varias aplicaciones (contratos de la API, packages/web-shared, raíz del monorepo) va en el grupo "Base", que se hace antes y en secuencia.
- Si el plan afecta a una sola aplicación, deja una única fila (no hay paralelismo).
-->

| Grupo | Paquete | Depende de | ¿Paralelizable? |
|-------|---------|------------|-----------------|
| Base  | {{packages/web-shared, raíz...}} | — | No (se hace primero) |
| {{app}} | `packages/{{app}}` | Base | Sí |

## Tareas

<!--
Cada tarea de 5-10 minutos. Los tests van junto a la parte que prueban. Marca [x] al completarlas.
Numeración T<n> única y correlativa en todo el plan. Agrupa por aplicación; dentro de cada grupo, en orden de ejecución.
Omite el grupo "Base" si no hace falta. Repite el bloque "App" por cada aplicación afectada.
-->

### Base — {{nombre_de_la_base_compartida}}

- [ ] **T1** — {{accion_concreta}} ({{archivo}})

### App: {{app}} (`packages/{{app}}`)

- [ ] **T2** — {{accion_concreta}} ({{archivo}})
- [ ] **T3** — Añadir tests de {{que_se_prueba}} ({{archivo_de_test}})

### Integración y verificación

- [ ] **T{{n}}** — Ejecutar toda la batería de tests y el build de cada frontend afectado, y comprobar que pasan

## Criterios de aceptación

<!-- Verificables y observables. Marca [x] al comprobarlos. -->

- [ ] **CA1** — {{criterio_verificable}}
- [ ] **CA2** — {{criterio_verificable}}
- [ ] **CA3** — Todos los tests existentes y nuevos pasan

## Dudas para el usuario

<!-- Preguntas cuya respuesta cambia el plan. Indica qué se supone mientras no haya respuesta. -->

1. **{{pregunta}}**
   - Suposición actual: {{que_se_asume}}
   - Respuesta: _pendiente_

## Decisiones tomadas por el agente

<!-- Decisiones tomadas sin consultar y su justificación. -->

- **{{decision}}** — {{justificacion}}
