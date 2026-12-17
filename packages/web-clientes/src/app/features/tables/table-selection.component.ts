import { Component, computed, inject, OnInit, signal } from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { HttpErrorResponse } from '@angular/common/http'
import { Observable } from 'rxjs'
import { RestaurantService } from '../../core/services/restaurant.service'
import { TableService } from '../../core/services/table.service'
import { TableSelectionStore } from '../../core/store/table-selection.store'
import { Restaurant } from '../../core/models/restaurant.model'
import { Table } from '../../core/models/table.model'

export type SelectionMode = 'free' | 'reservation'

const MAX_GUESTS = 20

@Component({
  selector: 'app-table-selection',
  standalone: true,
  imports: [],
  template: `
    <div class="container">
      @if (loading()) {
        <div class="spinner"></div>
      } @else if (loadError()) {
        <div class="alert-error" role="alert">{{ loadError() }}</div>
      }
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
