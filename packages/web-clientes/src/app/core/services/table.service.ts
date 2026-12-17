import { Injectable, inject } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { Observable } from 'rxjs'
import { API_URL } from '@resttek/web-shared'
import { Table } from '../models/table.model'

@Injectable({ providedIn: 'root' })
export class TableService {
  private readonly http = inject(HttpClient)
  private readonly apiUrl = inject(API_URL)

  private baseUrl(restaurantId: string): string {
    return `${this.apiUrl}/restaurants/${encodeURIComponent(restaurantId)}/tables`
  }

  getAll(restaurantId: string): Observable<Table[]> {
    return this.http.get<Table[]>(this.baseUrl(restaurantId))
  }

  occupy(restaurantId: string, tableId: string): Observable<Table> {
    return this.http.post<Table>(`${this.baseUrl(restaurantId)}/${encodeURIComponent(tableId)}/occupy`, {})
  }

  getByReservationCode(restaurantId: string, code: string): Observable<Table> {
    return this.http.get<Table>(`${this.baseUrl(restaurantId)}/reservations/${encodeURIComponent(code)}`)
  }

  claimReservation(restaurantId: string, code: string): Observable<Table> {
    return this.http.post<Table>(`${this.baseUrl(restaurantId)}/reservations/${encodeURIComponent(code)}/claim`, {})
  }
}
