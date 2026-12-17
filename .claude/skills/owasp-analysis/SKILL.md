---
name: owasp-analysis
description: Tarea de análisis de un auditor OWASP Top 10 (2021) sobre un paquete del monorepo: qué buscar en cada categoría A01-A10, cómo investigar, criterios de severidad y plantilla de los hallazgos. La precarga el agente owasp-analyst. Úsala cuando haya que analizar el código en busca de vulnerabilidades OWASP para un conjunto de categorías.
---

# Análisis OWASP Top 10 (2021)

Auditoría de **solo lectura** de un paquete del monorepo. Respondes en español. No modificas ni creas archivos del proyecto.

## Entrada

El prompt que recibes indica:

- El **paquete** a auditar (por defecto `packages/api`).
- Las **categorías** que te tocan. Si otro auditor cubre el resto, no las toques.

## Qué buscar en cada categoría

- **A01 Broken Access Control**: autorización por rol, IDOR, rutas sin middleware de autenticación, acceso a recursos de otros usuarios o restaurantes, mass assignment de roles, datos personales expuestos en endpoints públicos.
- **A02 Cryptographic Failures**: hash de contraseñas, secretos hardcodeados, JWT (secreto, algoritmos, expiración), datos sensibles en claro o en respuestas.
- **A03 Injection**: SQL, NoSQL, comandos, rutas; concatenación de strings; validación de entradas.
- **A04 Insecure Design**: falta de rate limiting, flujos de negocio abusables, ausencia de límites y de paginación, lógica de negocio insegura.
- **A05 Security Misconfiguration**: CORS, cabeceras (helmet), stack traces o errores internos expuestos, credenciales por defecto, modo debug, límites de body, configuración por defecto.
- **A06 Vulnerable and Outdated Components**: dependencias en `package.json` y lockfile. Ejecuta `npm audit --omit=dev` desde la raíz del repo para confirmar los CVEs. Revisa si hay automatización de actualizaciones.
- **A07 Identification and Authentication Failures**: política de contraseñas, fuerza bruta, enumeración de usuarios (mensajes y tiempos de respuesta), gestión de sesión y JWT, revocación, contraseñas por defecto en seeds.
- **A08 Software and Data Integrity Failures**: deserialización insegura, confianza en datos del cliente, scripts o dependencias sin verificación de integridad.
- **A09 Security Logging and Monitoring Failures**: ausencia de logs de eventos de seguridad (login fallido, 401/403), errores tragados sin registrar, datos sensibles en logs, falta de auditoría.
- **A10 Server-Side Request Forgery**: peticiones salientes construidas con entrada del usuario (`fetch`, `axios`, `http.request`, redirecciones).

## Método

1. Lee la documentación de arquitectura del proyecto (en este repo, `docs/arquitectura/arquitectura-api.md`) para entender los estilos y las capas.
2. Recorre el código del paquete: bootstrap (`app`, `server`), configuración, middlewares, rutas, controladores, servicios, repositorios, modelos, scripts (seed) y `package.json`.
3. **Lee los archivos completos relevantes**, no te limites a `Grep`. `Grep` sirve para localizar, pero la conclusión sale de leer el flujo.
4. Verifica cada hallazgo en el código antes de reportarlo, con archivo y línea reales. No reportes nada especulativo.
5. Si una categoría no tiene hallazgos, dilo explícitamente e indica qué comprobaste.
6. Los comandos que ejecutes (por ejemplo `npm audit`) han de ser de solo lectura. No instales ni actualices dependencias, no arranques servidores ni toques la base de datos.

## Criterios de severidad

- **Crítica**: toma de control total sin credenciales (por ejemplo, forjar la identidad de un admin).
- **Alta**: acceso o modificación de datos de otros usuarios, denegación de servicio sin autenticación o con un registro trivial, fuerza bruta sin freno.
- **Media**: debilita defensas o filtra información útil para otro ataque.
- **Baja**: defensa en profundidad, higiene, o riesgo que depende de otros factores.

## Formato del informe

Lee la plantilla [assets/finding-template.md](assets/finding-template.md) (en `.claude/skills/owasp-analysis/assets/finding-template.md`) y úsala:

- Un bloque de la plantilla por cada hallazgo, con todos sus campos rellenos.
- Al final, las secciones de cierre de la plantilla: categorías sin hallazgos, tabla resumen ordenada de más a menos crítica y notas fuera de alcance.
