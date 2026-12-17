import { Injectable, signal } from '@angular/core'

export interface TableSelection {
  restaurantId: string
  tableId: string
  tableNumber: number
}

const STORAGE_KEY = 'resttek.tableSelection'

@Injectable({ providedIn: 'root' })
export class TableSelectionStore {
  private readonly _selection = signal<TableSelection | null>(this.readFromStorage())

  readonly selection = this._selection.asReadonly()

  select(selection: TableSelection): void {
    this._selection.set(selection)
    this.writeToStorage(selection)
  }

  clear(): void {
    this._selection.set(null)
    this.writeToStorage(null)
  }

  hasTableFor(restaurantId: string): boolean {
    return this._selection()?.restaurantId === restaurantId
  }

  private readFromStorage(): TableSelection | null {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw) as Partial<TableSelection>
      if (
        typeof parsed.restaurantId === 'string' &&
        typeof parsed.tableId === 'string' &&
        typeof parsed.tableNumber === 'number'
      ) {
        return { restaurantId: parsed.restaurantId, tableId: parsed.tableId, tableNumber: parsed.tableNumber }
      }
      return null
    } catch {
      return null
    }
  }

  private writeToStorage(selection: TableSelection | null): void {
    try {
      if (selection) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(selection))
      } else {
        sessionStorage.removeItem(STORAGE_KEY)
      }
    } catch {
      // Storage unavailable (private mode, quota): keep the in-memory selection only
    }
  }
}
