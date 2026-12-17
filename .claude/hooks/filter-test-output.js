#!/usr/bin/env node
// Filtra la salida de vitest para quedarse solo con lo que importa al agente:
// los bloques de error (Failed Tests / Failed Suites / Unhandled Errors) y el resumen.
// Uso: node filter-test-output.js <fichero_con_la_salida> <exit_code>

const fs = require('node:fs')

const ANSI_REGEX = /\x1b\[[0-9;?]*[A-Za-z]/g
const ERROR_HEADER_REGEX = /⎯{2,}\s*(Failed Tests|Failed Suites|Unhandled (Errors?|Rejections?)|Vitest caught)/
const SUMMARY_REGEX = /^\s*(Test Files|Tests|Errors|Duration)\s/
const FALLBACK_TAIL_LINES = 100

const extract_error_blocks = (lines) => {
  const start = lines.findIndex((line) => ERROR_HEADER_REGEX.test(line))
  return start === -1 ? null : lines.slice(start)
}

const extract_summary = (lines) => lines.filter((line) => SUMMARY_REGEX.test(line))

const build_report = (lines, exit_code) => {
  if (exit_code === 0) {
    const summary = extract_summary(lines)
    return summary.length > 0 ? summary : lines.slice(-15)
  }
  const blocks = extract_error_blocks(lines)
  if (blocks !== null) return blocks
  // Fallo sin bloques reconocibles (error de sintaxis, crash, comando inexistente...):
  // mejor dar la cola de la salida que no dar nada
  return lines.slice(-FALLBACK_TAIL_LINES)
}

const main = () => {
  const [file, exit_code_arg] = process.argv.slice(2)
  const exit_code = Number(exit_code_arg)
  const raw = fs.readFileSync(file, 'utf8').replace(ANSI_REGEX, '')
  const lines = raw.replace(/\s+$/, '').split('\n')
  const report = build_report(lines, exit_code)

  const omitted = lines.length - report.length
  const note = exit_code === 0
    ? `[hook filter-test-output] Tests OK. Se omiten ${omitted} líneas de salida; solo el resumen.`
    : `[hook filter-test-output] Tests con errores (exit ${exit_code}). Se omiten ${omitted} de ${lines.length} líneas (tests que pasan, logs); solo bloques de error. Salida completa en ${file}`

  process.stdout.write(`${note}\n\n${report.join('\n')}\n`)
}

main()
