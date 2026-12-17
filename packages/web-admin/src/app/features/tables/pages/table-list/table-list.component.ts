import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { HttpErrorResponse } from '@angular/common/http'
import { ActivatedRoute, RouterLink } from '@angular/router'
import { LucideAngularModule } from 'lucide-angular'
import { TableStore } from '../../store/table.store'
import { TABLE_STATUS_LABELS, type Table, type TableStatus } from '../../models/table.model'

@Component({
  selector: 'app-table-list',
  standalone: true,
  imports: [RouterLink, LucideAngularModule],
  templateUrl: './table-list.component.html',
  styleUrl: './table-list.component.css'
})
export class TableListComponent implements OnInit {
  readonly store = inject(TableStore)
  private readonly route = inject(ActivatedRoute)
  private readonly destroyRef = inject(DestroyRef)

  readonly occupiedDeleteWarning = 'No se puede borrar una mesa ocupada'

  restaurantId = ''
  deleteError = signal<string | null>(null)

  ngOnInit(): void {
    this.route.parent?.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        this.restaurantId = params.get('restaurantId') ?? ''
        this.deleteError.set(null)
        if (this.restaurantId) {
          this.store.loadByRestaurant(this.restaurantId)
        }
      })
  }

  getStatusLabel(status: TableStatus): string {
    return TABLE_STATUS_LABELS[status] ?? status
  }

  isOccupied(table: Table): boolean {
    return table.status === 'ocupada'
  }

  async onDelete(table: Table): Promise<void> {
    if (!this.restaurantId || this.isOccupied(table)) return
    if (!confirm(`¿Estás seguro de eliminar la mesa ${table.number}?`)) return

    this.deleteError.set(null)
    try {
      await this.store.delete(this.restaurantId, table.id)
    } catch (err) {
      this.deleteError.set(this.getDeleteErrorMessage(err))
    }
  }

  private getDeleteErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 409) {
        return err.error?.message ?? this.occupiedDeleteWarning
      }
      if (err.error?.message) return err.error.message
    }
    return 'Error al eliminar la mesa.'
  }
}
