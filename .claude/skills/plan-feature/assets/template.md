# {{titulo_del_plan}}

## Metadatos

| Campo       | Valor                                         |
|-------------|-----------------------------------------------|
| Plan        | `{{yyyyMMdd}}-{{num_issue}}-{{breve_descripcion}}` |
| Rama git    | `{{num_issue}}-{{breve_descripcion}}`         |
| Issue       | {{#num_issue o "Sin issue"}}                  |
| Fecha       | {{yyyy-MM-dd}}                                |
| Tipo        | {{feat \| fix \| refactor \| perf \| docs \| test \| chore}} |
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

## Tareas

<!-- Cada tarea de 5-10 minutos. Los tests van junto a la parte que prueban. Marca [x] al completarlas. -->

### Fase 1 — {{nombre_de_la_fase}}

- [ ] **T1** — {{accion_concreta}} ({{archivo}})
- [ ] **T2** — Añadir tests de {{que_se_prueba}} ({{archivo_de_test}})

### Fase 2 — {{nombre_de_la_fase}}

- [ ] **T3** — {{accion_concreta}} ({{archivo}})
- [ ] **T4** — Añadir tests de {{que_se_prueba}} ({{archivo_de_test}})

### Fase final — Verificación

- [ ] **T{{n}}** — Ejecutar toda la batería de tests y comprobar que pasa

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
