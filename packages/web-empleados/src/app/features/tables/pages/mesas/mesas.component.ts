import { Component, inject, computed, OnInit, OnDestroy } from '@angular/core';
import { LucideAngularModule } from 'lucide-angular';
import { AuthStore } from '@resttek/web-shared';
import { TableStore } from '../../store/table.store';
import { OrderStore } from '../../../orders/store/order.store';
import { Table, TableStatus } from '../../models/table.model';
import { Order } from '../../../orders/models/order.model';

export interface TableWithOrders {
  table: Table
  orders: Order[]
}

@Component({
  selector: 'app-mesas',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './mesas.component.html',
  styleUrl: './mesas.component.css'
})
export class MesasComponent implements OnInit, OnDestroy {
  private readonly authStore = inject(AuthStore);
  readonly tableStore = inject(TableStore);
  readonly orderStore = inject(OrderStore);

  readonly statuses: { value: TableStatus; label: string }[] = [
    { value: 'libre', label: 'Libre' },
    { value: 'reservada', label: 'Reservada' },
    { value: 'ocupada', label: 'Ocupada' }
  ];

  readonly tablesWithOrders = computed<TableWithOrders[]>(() => {
    const orders = this.orderStore.orders();
    return this.tableStore.tables().map(table => ({
      table,
      orders: table.status === 'ocupada'
        ? orders.filter(order => order.tableId === table.id)
        : []
    }));
  });

  readonly freeCount = computed(() =>
    this.tableStore.tables().filter(table => table.status === 'libre').length
  );

  private get restaurantId(): string | undefined {
    return this.authStore.user()?.restaurantId ?? undefined;
  }

  ngOnInit(): void {
    const restaurantId = this.restaurantId;
    if (restaurantId) {
      this.tableStore.startPolling(restaurantId);
      this.orderStore.startPolling(restaurantId);
    }
  }

  ngOnDestroy(): void {
    this.tableStore.stopPolling();
    this.orderStore.stopPolling();
  }

  changeStatus(table: Table, status: string): void {
    const restaurantId = this.restaurantId;
    if (!restaurantId || status === table.status) return;
    this.tableStore.updateStatus(restaurantId, table.id, status as TableStatus);
  }

  statusLabel(status: TableStatus): string {
    return this.statuses.find(s => s.value === status)?.label ?? status;
  }

  getStatusClass(status: string): string {
    return `badge badge-${status}`;
  }
}
