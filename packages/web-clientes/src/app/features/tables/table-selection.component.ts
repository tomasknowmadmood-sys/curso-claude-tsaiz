import { Component, computed, inject, OnInit, signal } from '@angular/core'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { LucideAngularModule } from 'lucide-angular'
import { Observable } from 'rxjs'
import { RestaurantService } from '../../core/services/restaurant.service'
import { TableService } from '../../core/services/table.service'
import { TableSelectionStore } from '../../core/store/table-selection.store'
import { Restaurant } from '../../core/models/restaurant.model'
import { Table, TableStatus } from '../../core/models/table.model'

export type SelectionMode = 'free' | 'reservation'

const MAX_GUESTS = 20
const MAX_SEATS_PER_SIDE = 6

const STATUS_LABELS: Record<TableStatus, string> = {
  libre: 'Libre',
  ocupada: 'Ocupada',
  reservada: 'Reservada'
}

@Component({
  selector: 'app-table-selection',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  template: `
    <div class="container">
      <header class="head">
        <div>
          <a routerLink="/restaurants" class="back-link">
            <lucide-icon name="arrow-left" [size]="14" aria-hidden="true"></lucide-icon>
            Volver a restaurantes
          </a>
          <h1>{{ restaurant()?.name || 'Cargando...' }}</h1>
          <p class="subtitle">
            @if (restaurant()?.address) {
              {{ restaurant()?.address }} ·
            }
            Elige dónde vas a sentarte antes de pedir
          </p>
        </div>
        <ol class="steps" aria-label="Pasos del pedido">
          <li class="step done">
            <span class="step-dot"><lucide-icon name="check" [size]="12" aria-hidden="true"></lucide-icon></span>
            <span>Restaurante<span class="visually-hidden"> (completado)</span></span>
          </li>
          <li class="step-line" aria-hidden="true"></li>
          <li class="step active" aria-current="step">
            <span class="step-dot" aria-hidden="true">2</span>
            <span>Mesa</span>
          </li>
          <li class="step-line" aria-hidden="true"></li>
          <li class="step">
            <span class="step-dot" aria-hidden="true">3</span>
            <span>Carta</span>
          </li>
        </ol>
      </header>

      <div class="segmented" role="group" aria-label="Cómo quieres elegir mesa">
        <button type="button" class="segment" [class.active]="mode() === 'free'"
                [attr.aria-pressed]="mode() === 'free'" (click)="setMode('free')">
          <lucide-icon name="armchair" [size]="16" aria-hidden="true"></lucide-icon>
          Elegir una mesa libre
        </button>
        <button type="button" class="segment" [class.active]="mode() === 'reservation'"
                [attr.aria-pressed]="mode() === 'reservation'" (click)="setMode('reservation')">
          <lucide-icon name="calendar-check" [size]="16" aria-hidden="true"></lucide-icon>
          Tengo una reserva
        </button>
      </div>

      <div class="layout">
        <div class="main">
          @if (mode() === 'free') {
            <section class="card box" aria-labelledby="guests-title">
              <h2 id="guests-title">¿Cuántos sois?</h2>
              <p class="hint">Indica el número de comensales y te mostraremos las mesas libres con sitio para todos.</p>
              <label for="guests" class="field-label">Comensales</label>
              <input id="guests" type="number" class="input guests" min="1" [max]="maxGuests" inputmode="numeric"
                     required aria-required="true" [value]="guests()" (input)="setGuests($any($event.target).value)" />
            </section>
          } @else {
            <section class="card box" aria-labelledby="code-title">
              <h2 id="code-title">Introduce tu código de reserva</h2>
              <p class="hint">Lo encontrarás en el correo o SMS de confirmación. Te asignaremos automáticamente la mesa reservada.</p>
              <form (submit)="validateCode($event)" novalidate>
                <label for="reservation-code" class="field-label">Código de reserva</label>
                <div class="field-row">
                  <input id="reservation-code" type="text" class="input" placeholder="Ej. RT-4821" autocomplete="off"
                         required aria-required="true" [value]="reservationCode()"
                         [attr.aria-invalid]="codeError() ? true : null"
                         [attr.aria-describedby]="codeError() ? 'reservation-code-error' : null"
                         (input)="onCodeInput($any($event.target).value)" />
                  <button type="submit" class="btn btn-primary" [disabled]="validating()">
                    {{ validating() ? 'Validando...' : 'Validar código' }}
                  </button>
                </div>
                @if (codeError()) {
                  <p id="reservation-code-error" class="field-error" role="alert">{{ codeError() }}</p>
                }
              </form>
            </section>
          }

          <ul class="legend" aria-label="Leyenda de estados de las mesas">
            <li><span class="swatch" data-state="libre"></span>Libre</li>
            <li><span class="swatch" data-state="reservada"></span>Reservada</li>
            <li><span class="swatch" data-state="ocupada"></span>Ocupada</li>
            <li><span class="swatch" data-state="mine"></span>Tu mesa</li>
          </ul>

          <section class="card box" aria-labelledby="plan-title">
            <div class="plan-head">
              <h2 id="plan-title">Mesas del restaurante</h2>
              @if (!loading() && !loadError()) {
                <span class="count">{{ tablesSummary() }}</span>
              }
            </div>
            @if (loading()) {
              <div class="spinner"></div>
            } @else if (loadError()) {
              <div class="alert-error" role="alert">{{ loadError() }}</div>
            } @else if (tables().length === 0) {
              <p class="hint empty">Este restaurante todavía no tiene mesas.</p>
            } @else {
              <ul class="plan">
                @for (table of tables(); track table.id) {
                  <li class="cell" [attr.data-state]="tableState(table)" [class.off]="isDimmed(table)">
                    <span class="seats" aria-hidden="true">
                      @for (seat of seatRange(table.capacity, 'top'); track $index) { <i></i> }
                    </span>
                    <button type="button" class="table" [style.width.px]="tableWidth(table)"
                            [disabled]="!isSelectable(table)" [attr.aria-pressed]="isSelectable(table) ? isSelected(table) : null"
                            [attr.aria-label]="tableLabel(table)" [attr.title]="table.description"
                            (click)="selectTable(table)">
                      <span class="num">M{{ table.number }}</span>
                      <span class="cap">
                        <lucide-icon name="user-round" [size]="10" aria-hidden="true"></lucide-icon>{{ table.capacity }}
                      </span>
                    </button>
                    <span class="seats" aria-hidden="true">
                      @for (seat of seatRange(table.capacity, 'bottom'); track $index) { <i></i> }
                    </span>
                    <span class="state" aria-hidden="true">{{ stateLabel(table) }}</span>
                  </li>
                }
              </ul>
            }
          </section>
        </div>

        <aside class="card box side" aria-labelledby="mine-title">
          <h2 id="mine-title">Tu mesa</h2>
          @if (selectedTable(); as table) {
            <div class="mine filled" aria-live="polite">
              <lucide-icon name="armchair" [size]="20" aria-hidden="true"></lucide-icon>
              <p class="mine-num">Mesa {{ table.number }}</p>
              <p>
                {{ table.capacity }} {{ table.capacity === 1 ? 'persona' : 'personas' }}@if (table.description) { · {{ table.description }}}
              </p>
            </div>
          } @else {
            <div class="mine" aria-live="polite">
              <lucide-icon name="armchair" [size]="20" aria-hidden="true"></lucide-icon>
              <p>
                {{ mode() === 'free'
                  ? 'Elige una mesa libre en el plano para continuar.'
                  : 'Valida tu código y te asignaremos la mesa reservada.' }}
              </p>
            </div>
          }
          @if (submitError()) {
            <p class="field-error" role="alert">{{ submitError() }}</p>
          }
          <button type="button" class="btn btn-primary continue" [disabled]="!selectedTable() || submitting()" (click)="continue()">
            {{ submitting() ? 'Asignando mesa...' : 'Continuar a la carta' }}
          </button>
          @if (previousTableNumber() !== null) {
            <p class="note">
              Ya tienes la Mesa {{ previousTableNumber() }} en este restaurante.
              <a [routerLink]="['/restaurants', restaurantId()]">Ir a la carta</a>
            </p>
          }
        </aside>
      </div>
    </div>
  `
})
export class TableSelectionComponent implements OnInit {
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)
  private readonly restaurantService = inject(RestaurantService)
  private readonly tableService = inject(TableService)
  readonly tableSelection = inject(TableSelectionStore)

  readonly maxGuests = MAX_GUESTS

  readonly restaurantId = signal('')
  readonly restaurant = signal<Restaurant | null>(null)
  readonly tables = signal<Table[]>([])
  readonly loading = signal(true)
  readonly loadError = signal<string | null>(null)

  readonly mode = signal<SelectionMode>('free')
  readonly guests = signal(2)
  readonly selectedTable = signal<Table | null>(null)
  readonly reservationCode = signal('')
  private readonly validatedCode = signal<string | null>(null)

  readonly validating = signal(false)
  readonly codeError = signal<string | null>(null)
  readonly submitting = signal(false)
  readonly submitError = signal<string | null>(null)

  readonly selectableTableIds = computed(() => {
    if (this.mode() !== 'free') return new Set<string>()
    const guests = this.guests()
    return new Set(
      this.tables()
        .filter(table => table.status === 'libre' && table.capacity >= guests)
        .map(table => table.id)
    )
  })

  readonly freeCount = computed(() => this.tables().filter(table => table.status === 'libre').length)

  readonly tablesSummary = computed(() => {
    const total = this.tables().length
    const free = this.freeCount()
    return `${total} ${total === 1 ? 'mesa' : 'mesas'} · ${free} ${free === 1 ? 'libre' : 'libres'}`
  })

  readonly previousTableNumber = computed(() => {
    const selection = this.tableSelection.selection()
    return selection && selection.restaurantId === this.restaurantId() ? selection.tableNumber : null
  })

  ngOnInit(): void {
    const restaurantId = this.route.snapshot.paramMap.get('id')!
    this.restaurantId.set(restaurantId)
    this.restaurantService.getById(restaurantId).subscribe({
      next: restaurant => this.restaurant.set(restaurant),
      error: () => this.loadError.set('Error al cargar el restaurante')
    })
    this.loadTables()
  }

  isSelectable(table: Table): boolean {
    return this.selectableTableIds().has(table.id)
  }

  isSelected(table: Table): boolean {
    return this.selectedTable()?.id === table.id
  }

  tableState(table: Table): TableStatus | 'mine' {
    return this.isSelected(table) ? 'mine' : table.status
  }

  isDimmed(table: Table): boolean {
    return this.mode() === 'free' && table.status === 'libre' && table.capacity < this.guests()
  }

  stateLabel(table: Table): string {
    return this.isSelected(table) ? 'Tu mesa' : STATUS_LABELS[table.status]
  }

  tableLabel(table: Table): string {
    const people = `${table.capacity} ${table.capacity === 1 ? 'persona' : 'personas'}`
    const description = table.description ? `, ${table.description}` : ''
    return `Mesa ${table.number}, ${people}, ${this.stateLabel(table).toLowerCase()}${description}`
  }

  tableWidth(table: Table): number {
    return Math.min(Math.max(32 + 19 * table.capacity, 54), 220)
  }

  seatRange(capacity: number, side: 'top' | 'bottom'): number[] {
    const perSide = side === 'top' ? Math.ceil(capacity / 2) : Math.floor(capacity / 2)
    return Array.from({ length: Math.min(perSide, MAX_SEATS_PER_SIDE) }, (_, index) => index)
  }

  setMode(mode: SelectionMode): void {
    if (this.mode() === mode) return
    this.mode.set(mode)
    this.selectedTable.set(null)
    this.validatedCode.set(null)
    this.codeError.set(null)
    this.submitError.set(null)
  }

  setGuests(rawValue: string): void {
    const value = Number.parseInt(rawValue, 10)
    if (Number.isNaN(value)) return
    this.guests.set(Math.min(Math.max(value, 1), MAX_GUESTS))
    const selected = this.selectedTable()
    if (selected && selected.capacity < this.guests()) {
      this.selectedTable.set(null)
    }
  }

  selectTable(table: Table): void {
    if (!this.isSelectable(table)) return
    this.selectedTable.set(table)
    this.submitError.set(null)
  }

  onCodeInput(value: string): void {
    this.reservationCode.set(value)
    this.codeError.set(null)
    if (this.validatedCode() !== null) {
      this.validatedCode.set(null)
      this.selectedTable.set(null)
    }
  }

  validateCode(event?: Event): void {
    event?.preventDefault()
    const code = this.reservationCode().trim().toUpperCase()
    if (!code) {
      this.codeError.set('Introduce tu código de reserva')
      return
    }
    this.validating.set(true)
    this.codeError.set(null)
    this.submitError.set(null)
    this.tableService.getByReservationCode(this.restaurantId(), code).subscribe({
      next: table => {
        this.selectedTable.set(table)
        this.validatedCode.set(code)
        this.validating.set(false)
      },
      error: () => {
        this.selectedTable.set(null)
        this.validatedCode.set(null)
        this.codeError.set('Código no válido')
        this.validating.set(false)
      }
    })
  }

  continue(): void {
    const table = this.selectedTable()
    if (!table || this.submitting()) return

    const restaurantId = this.restaurantId()
    const code = this.validatedCode()
    let request$: Observable<Table>
    if (this.mode() === 'free') {
      request$ = this.tableService.occupy(restaurantId, table.id)
    } else if (code) {
      request$ = this.tableService.claimReservation(restaurantId, code)
    } else {
      return
    }

    this.submitting.set(true)
    this.submitError.set(null)
    request$.subscribe({
      next: occupied => {
        this.tableSelection.select({ restaurantId, tableId: occupied.id, tableNumber: occupied.number })
        this.submitting.set(false)
        this.router.navigate(['/restaurants', restaurantId])
      },
      error: (err: HttpErrorResponse) => {
        this.submitError.set(this.continueErrorMessage(err.status))
        this.selectedTable.set(null)
        this.validatedCode.set(null)
        this.submitting.set(false)
        this.loadTables()
      }
    })
  }

  private continueErrorMessage(status: number): string {
    if (this.mode() === 'reservation') {
      return status === 404
        ? 'Tu reserva ya no es válida. Comprueba el código o elige una mesa libre.'
        : 'No se pudo asignar la mesa reservada. Inténtalo de nuevo.'
    }
    if (status === 409 || status === 404) {
      return 'Esa mesa ya no está disponible. Elige otra.'
    }
    return 'No se pudo asignar la mesa. Inténtalo de nuevo.'
  }

  private loadTables(): void {
    this.tableService.getAll(this.restaurantId()).subscribe({
      next: tables => {
        this.tables.set(tables)
        this.loading.set(false)
      },
      error: () => {
        this.loadError.set('Error al cargar las mesas')
        this.loading.set(false)
      }
    })
  }
}
