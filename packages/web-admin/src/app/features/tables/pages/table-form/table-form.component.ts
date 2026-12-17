import { Component, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core'
import { FormsModule } from '@angular/forms'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { firstValueFrom } from 'rxjs'
import { TableStore } from '../../store/table.store'
import { TableService } from '../../services/table.service'
import { TABLE_STATUSES, TABLE_STATUS_LABELS, type TableStatus, type UpdateTableDto } from '../../models/table.model'

type TableField = 'number' | 'capacity' | 'status'
type TableFieldErrors = Partial<Record<TableField, string>>

interface TableFormModel {
  number: number | null
  description: string
  capacity: number | null
  status: TableStatus | ''
}

const FIELD_ORDER: TableField[] = ['number', 'capacity', 'status']

@Component({
  selector: 'app-table-form',
  standalone: true,
  imports: [FormsModule, RouterLink, LucideAngularModule],
  templateUrl: './table-form.component.html',
  styleUrl: './table-form.component.css'
})
export class TableFormComponent implements OnInit {
  private readonly store = inject(TableStore)
  private readonly service = inject(TableService)
  private readonly route = inject(ActivatedRoute)
  private readonly router = inject(Router)

  private readonly numberInput = viewChild.required<ElementRef<HTMLInputElement>>('numberInput')
  private readonly capacityInput = viewChild.required<ElementRef<HTMLInputElement>>('capacityInput')
  private readonly statusSelect = viewChild.required<ElementRef<HTMLSelectElement>>('statusSelect')

  isEditing = false
  tableId: string | null = null
  restaurantId = ''
  loading = signal(false)
  error = signal<string | null>(null)
  fieldErrors = signal<TableFieldErrors>({})
  reservationCode = signal<string | null>(null)

  readonly statuses = TABLE_STATUSES

  form: TableFormModel = {
    number: null,
    description: '',
    capacity: 2,
    status: 'libre'
  }

  get pageTitle(): string {
    return this.isEditing ? 'Editar mesa' : 'Nueva mesa'
  }

  get listUrl(): string {
    return `/restaurants/${this.restaurantId}/tables`
  }

  getStatusLabel(status: TableStatus): string {
    return TABLE_STATUS_LABELS[status]
  }

  ngOnInit(): void {
    this.restaurantId = this.route.parent?.snapshot.params['restaurantId'] ?? ''
    const id = this.route.snapshot.paramMap.get('id')

    if (id && this.restaurantId) {
      this.isEditing = true
      this.tableId = id
      this.loadTable()
    }
  }

  private async loadTable(): Promise<void> {
    this.loading.set(true)
    try {
      const table = await firstValueFrom(this.service.getById(this.restaurantId, this.tableId!))
      this.form = {
        number: table.number,
        description: table.description ?? '',
        capacity: table.capacity,
        status: table.status
      }
      this.reservationCode.set(table.reservationCode)
    } catch {
      this.error.set('No se pudo cargar la mesa.')
    } finally {
      this.loading.set(false)
    }
  }

  /** Same rules as the API (table.service.ts): number and capacity integers >= 1, valid status. */
  private validate(): TableFieldErrors {
    const errors: TableFieldErrors = {}
    if (!this.isPositiveInteger(this.form.number)) {
      errors.number = 'El número de mesa debe ser un entero mayor o igual que 1'
    }
    if (!this.isPositiveInteger(this.form.capacity)) {
      errors.capacity = 'La capacidad debe ser un entero mayor o igual que 1'
    }
    if (!this.form.status || !TABLE_STATUSES.includes(this.form.status)) {
      errors.status = 'El estado es obligatorio'
    }
    this.fieldErrors.set(errors)
    return errors
  }

  private isPositiveInteger(value: number | null): boolean {
    const n = Number(value)
    return value !== null && Number.isInteger(n) && n >= 1
  }

  clearFieldError(field: TableField): void {
    if (!this.fieldErrors()[field]) return
    this.fieldErrors.update(({ [field]: _removed, ...rest }) => rest)
  }

  private focusFirstInvalidField(errors: TableFieldErrors): void {
    const first = FIELD_ORDER.find(field => errors[field])
    const targets: Record<TableField, ElementRef<HTMLElement>> = {
      number: this.numberInput(),
      capacity: this.capacityInput(),
      status: this.statusSelect()
    }
    if (first) targets[first].nativeElement.focus()
  }

  private buildDto(): UpdateTableDto {
    const description = this.form.description.trim()
    return {
      number: Number(this.form.number),
      description: description ? description : null,
      capacity: Number(this.form.capacity),
      status: this.form.status as TableStatus
    }
  }

  async onSubmit(): Promise<void> {
    if (this.loading()) return
    this.error.set(null)

    const errors = this.validate()
    if (Object.keys(errors).length > 0) {
      this.focusFirstInvalidField(errors)
      return
    }

    this.loading.set(true)
    try {
      const dto = this.buildDto()
      if (this.isEditing && this.tableId) {
        await this.store.update(this.restaurantId, this.tableId, dto)
      } else {
        await this.store.create(this.restaurantId, dto)
      }
      this.router.navigate(['/restaurants', this.restaurantId, 'tables'])
    } catch (err: any) {
      this.error.set(err?.error?.message ?? 'Error al guardar la mesa.')
    } finally {
      this.loading.set(false)
    }
  }
}
