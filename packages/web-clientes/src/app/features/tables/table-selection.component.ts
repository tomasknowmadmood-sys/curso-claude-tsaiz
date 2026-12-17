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
    <header class="head">
      <div>
        <a routerLink="/restaurants" class="back">
          <lucide-icon name="arrow-left" [size]="14" aria-hidden="true"></lucide-icon>
          Volver a restaurantes
        </a>
        <h1>{{ restaurant()?.name || 'Cargando...' }}</h1>
        <p class="sub">
          @if (restaurant()?.address) {
            {{ restaurant()?.address }} ·
          }
          Elige dónde vas a sentarte antes de pedir
        </p>
      </div>
      <ol class="steps" aria-label="Pasos del pedido">
        <li class="step done">
          <span class="dot" role="img" aria-label="Completado">
            <lucide-icon name="check" [size]="12" aria-hidden="true"></lucide-icon>
          </span>
          Restaurante
        </li>
        <li class="line" aria-hidden="true"></li>
        <li class="step cur" aria-current="step">
          <span class="dot" aria-hidden="true">2</span>
          Mesa
        </li>
        <li class="line" aria-hidden="true"></li>
        <li class="step">
          <span class="dot" aria-hidden="true">3</span>
          Carta
        </li>
      </ol>
    </header>

    <div class="seg" role="group" aria-label="Cómo quieres elegir mesa">
      <button type="button" [attr.aria-pressed]="mode() === 'free'" (click)="setMode('free')">
        <lucide-icon name="armchair" [size]="16" aria-hidden="true"></lucide-icon>
        Elegir una mesa libre
      </button>
      <button type="button" [attr.aria-pressed]="mode() === 'reservation'" (click)="setMode('reservation')">
        <lucide-icon name="calendar-check" [size]="16" aria-hidden="true"></lucide-icon>
        Tengo una reserva
      </button>
    </div>

    <div class="layout">
      <div class="main">
        @if (mode() === 'free') {
          <section class="card" aria-labelledby="guests-title">
            <h2 id="guests-title">¿Cuántos sois?</h2>
            <p class="hint">Indica el número de comensales y te mostraremos las mesas libres con sitio para todos.</p>
            <label for="guests">Comensales</label>
            <input id="guests" type="number" class="form-control guests" min="1" [max]="maxGuests" inputmode="numeric"
                   required aria-required="true" [value]="guests()" (input)="setGuests($any($event.target).value)" />
          </section>
        } @else {
          <section class="card" aria-labelledby="code-title">
            <h2 id="code-title">Introduce tu código de reserva</h2>
            <p class="hint">Lo encontrarás en el correo o SMS de confirmación. Te asignaremos automáticamente la mesa reservada.</p>
            <form (submit)="validateCode($event)" novalidate>
              <label for="reservation-code">Código de reserva</label>
              <div class="row">
                <input id="reservation-code" type="text" class="form-control" placeholder="Ej. RT-4821" autocomplete="off"
                       required aria-required="true" [value]="reservationCode()"
                       [attr.aria-invalid]="codeError() ? true : null"
                       [attr.aria-describedby]="codeError() ? 'reservation-code-error' : null"
                       (input)="onCodeInput($any($event.target).value)" />
                <button type="submit" class="btn btn-primary" [disabled]="validating()">
                  {{ validating() ? 'Validando...' : 'Validar código' }}
                </button>
              </div>
              @if (codeError()) {
                <p id="reservation-code-error" class="err" role="alert">{{ codeError() }}</p>
              }
            </form>
          </section>
        }

        <ul class="legend" aria-label="Leyenda de estados de las mesas">
          <li><span data-state="libre"></span>Libre</li>
          <li><span data-state="reservada"></span>Reservada</li>
          <li><span data-state="ocupada"></span>Ocupada</li>
          <li><span data-state="mine"></span>Tu mesa</li>
        </ul>

        <section class="card" aria-labelledby="plan-title">
          <div class="head">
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
            <p class="empty-state">Este restaurante todavía no tiene mesas.</p>
          } @else {
            <ul class="plan">
              @for (table of tables(); track table.id) {
                <li [attr.data-state]="tableState(table)" [class.off]="isDimmed(table)">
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

      <aside class="card side" aria-labelledby="mine-title">
        <h2 id="mine-title">Tu mesa</h2>
        @if (selectedTable(); as table) {
          <div class="mine filled" aria-live="polite">
            <lucide-icon name="armchair" [size]="20" aria-hidden="true"></lucide-icon>
            <p class="big">Mesa {{ table.number }}</p>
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
          <p class="err" role="alert">{{ submitError() }}</p>
        }
        <button type="button" class="btn btn-primary go" [disabled]="!selectedTable() || submitting()" (click)="continue()">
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
  `,
  styles: [`
    :host { --amber: #fbbf24; display: block; max-width: 1280px; margin: 0 auto }
    button:focus-visible, a:focus-visible { outline: 2px solid var(--border-focus); outline-offset: 2px }
    .head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px }
    .back { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; color: var(--text-secondary); margin-bottom: 12px }
    h1 { font-size: 24px; font-weight: 700 }
    h2 { font-size: 15px; font-weight: 600 }
    .sub, .hint { color: var(--text-secondary); margin-top: 4px }
    .count, .note { color: var(--text-secondary); font-size: 13px }
    .steps, .step { display: flex; align-items: center; gap: 8px; list-style: none; font-size: 13px; color: var(--text-secondary) }
    .dot { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; border: 1px solid var(--border-color); font-size: 11px }
    .done .dot { border: 0; background: var(--green-glow); color: var(--green-light) }
    .cur { color: var(--text-primary); font-weight: 600 }
    .cur .dot { border: 0; background: var(--green-medium); color: var(--bg-primary) }
    .line { width: 24px; height: 1px; background: var(--border-color) }
    .seg { display: inline-flex; gap: 4px; padding: 4px; margin: 20px 0; border: 1px solid var(--border-color); border-radius: var(--radius); background: var(--bg-secondary) }
    .seg button { display: flex; align-items: center; gap: 8px; padding: 8px 16px; border-radius: var(--radius-sm); background: none; color: var(--text-secondary) }
    .seg [aria-pressed=true] { background: var(--bg-hover); color: var(--text-primary); font-weight: 600 }
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 342px; gap: 24px; align-items: start }
    .main { display: grid; gap: 18px }
    .card { padding: 20px }
    label { display: block; font-size: 13px; font-weight: 600; margin: 12px 0 8px }
    .row { display: flex; gap: 10px }
    .form-control { flex: 1; min-width: 0; height: 48px; background: var(--bg-secondary) }
    .guests { width: 120px }
    .row .btn { padding: 0 24px; font-weight: 600 }
    .err { color: var(--red); font-size: 13px; margin-top: 8px }
    .legend { display: flex; flex-wrap: wrap; gap: 8px 18px; list-style: none; font-size: 13px }
    .legend li { display: flex; align-items: center; gap: 8px }
    [data-state=libre] { --c: var(--green-light); --bg: #4ade801a }
    [data-state=reservada] { --c: var(--amber); --bg: #fbbf241a; --t: var(--amber); --b: dashed }
    [data-state=ocupada] { --c: #3a3f52; --bg: var(--bg-hover); --t: var(--text-secondary); --l: var(--t) }
    [data-state=mine] { --c: var(--green-medium); --bg: var(--c); --t: var(--bg-primary); --l: var(--green-light) }
    .legend span, .table { border: 2px var(--b, solid) var(--c); background: var(--bg); border-radius: var(--radius-sm) }
    .legend span { width: 20px; height: 16px; border-radius: 4px }
    .plan { list-style: none; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 30px 0; margin-top: 16px }
    .plan li { display: flex; flex-direction: column; align-items: center }
    .off { opacity: .35 }
    .seats { display: flex; gap: 7px; height: 5px; margin: 6px 0 }
    .seats i { width: 15px; border-radius: 3px; background: var(--c) }
    .table { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 54px; max-width: 100%; color: var(--t, var(--text-primary)); font-size: 11px }
    .table:disabled { cursor: default }
    .table:enabled:hover { box-shadow: 0 0 0 4px var(--green-glow) }
    .num { font-size: 15px; font-weight: 700 }
    .cap { display: flex; align-items: center; gap: 3px }
    .state { font-size: 11px; font-weight: 700; color: var(--l, var(--c)) }
    .side { position: sticky; top: 84px }
    .mine { display: flex; flex-direction: column; align-items: center; gap: 10px; margin: 16px 0 14px; padding: 24px 20px; border: 1px dashed var(--border-color); border-radius: var(--radius); text-align: center; color: var(--text-secondary) }
    .mine lucide-icon { color: var(--green-light) }
    .filled { border: 1px solid var(--green-medium); background: var(--green-glow); color: var(--text-primary) }
    .big { font-size: 18px; font-weight: 700 }
    .go { width: 100%; justify-content: center; height: 46px; font-weight: 600 }
    .go:disabled { background: var(--bg-hover); color: var(--text-muted); cursor: not-allowed }
    .note { margin-top: 12px; text-align: center }
    @media (max-width: 900px) { .layout { grid-template-columns: 1fr } .side { position: static } }
    @media (max-width: 560px) { .plan { grid-template-columns: 1fr 1fr } .row { flex-direction: column } }
  `]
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
