import { randomUUID } from 'crypto'
import type { Table } from '@models/table.model.js'
import { normalizeTableStatus, generateReservationCode } from '@models/table.model.js'
import type { TableRepository } from '@repositories/table.repository.js'
import {
    TableNotFoundError,
    TableOccupiedError,
    TableNotAvailableError,
    ReservationNotFoundError,
    InvalidTableNumberError,
    InvalidTableCapacityError,
    DuplicatedTableNumberError,
    RestaurantIdRequiredError
} from '@errors/DomainErrors.js'

const MAX_RESERVATION_CODE_ATTEMPTS = 100

export interface CreateTableDTO {
    restaurantId: string
    number: number
    description?: string | null
    capacity: number
    status?: string
}

export interface UpdateTableDTO {
    number: number
    description?: string | null
    capacity: number
    status: string
}

export class TableService {
    constructor(private readonly tableRepository: TableRepository) {}

    async create(dto: CreateTableDTO): Promise<Table> {
        const now = new Date().toISOString()
        const table = await this.buildTable({
            id: randomUUID(),
            restaurantId: dto.restaurantId,
            number: dto.number,
            description: dto.description,
            capacity: dto.capacity,
            status: dto.status ?? 'libre',
            reservationCode: null,
            createdAt: now,
            updatedAt: now
        })

        await this.tableRepository.save(table)
        return table
    }

    async update(restaurantId: string, id: string, dto: UpdateTableDTO): Promise<Table> {
        const existing = await this.findById(restaurantId, id)

        const updated = await this.buildTable({
            ...existing,
            number: dto.number,
            description: dto.description,
            capacity: dto.capacity,
            status: dto.status,
            updatedAt: new Date().toISOString()
        })

        await this.tableRepository.save(updated)
        return updated
    }

    async delete(restaurantId: string, id: string): Promise<void> {
        const existing = await this.findById(restaurantId, id)
        if (existing.status === 'ocupada') {
            throw new TableOccupiedError()
        }
        await this.tableRepository.delete(id)
    }

    async findById(restaurantId: string, id: string): Promise<Table> {
        const table = await this.tableRepository.findById(id)
        if (!table || table.restaurantId !== restaurantId) {
            throw new TableNotFoundError()
        }
        return table
    }

    async findByRestaurantId(restaurantId: string): Promise<Table[]> {
        return this.tableRepository.findByRestaurantId(restaurantId)
    }

    async updateStatus(restaurantId: string, id: string, status: string): Promise<Table> {
        const existing = await this.findById(restaurantId, id)
        return this.saveWithStatus(existing, status)
    }

    async occupy(restaurantId: string, id: string): Promise<Table> {
        const existing = await this.findById(restaurantId, id)
        if (existing.status !== 'libre') {
            throw new TableNotAvailableError()
        }
        return this.saveWithStatus(existing, 'ocupada')
    }

    async findByReservationCode(restaurantId: string, code: string): Promise<Table> {
        const normalizedCode = typeof code === 'string' ? code.trim() : ''
        const table = normalizedCode
            ? await this.tableRepository.findByReservationCode(restaurantId, normalizedCode)
            : null
        if (!table) {
            throw new ReservationNotFoundError()
        }
        return table
    }

    async claimReservation(restaurantId: string, code: string): Promise<Table> {
        const reserved = await this.findByReservationCode(restaurantId, code)
        return this.saveWithStatus(reserved, 'ocupada')
    }

    private async saveWithStatus(existing: Table, status: string): Promise<Table> {
        const updated = await this.buildTable({
            ...existing,
            status,
            updatedAt: new Date().toISOString()
        })
        await this.tableRepository.save(updated)
        return updated
    }

    private async buildTable(props: {
        id: string
        restaurantId: string
        number: number
        description: string | null | undefined
        capacity: number
        status: string
        reservationCode: string | null
        createdAt: string
        updatedAt: string
    }): Promise<Table> {
        if (!props.restaurantId || props.restaurantId.trim() === '') {
            throw new RestaurantIdRequiredError()
        }
        if (!Number.isInteger(props.number) || props.number < 1) {
            throw new InvalidTableNumberError()
        }
        if (!Number.isInteger(props.capacity) || props.capacity < 1) {
            throw new InvalidTableCapacityError()
        }
        const status = normalizeTableStatus(props.status)

        const sameNumber = await this.tableRepository.findByRestaurantAndNumber(props.restaurantId, props.number)
        if (sameNumber && sameNumber.id !== props.id) {
            throw new DuplicatedTableNumberError()
        }

        let reservationCode: string | null = null
        if (status === 'reservada') {
            reservationCode = props.reservationCode ?? await this.generateUniqueReservationCode(props.restaurantId)
        }

        const description = typeof props.description === 'string' && props.description.trim() !== ''
            ? props.description.trim()
            : null

        return {
            id: props.id,
            restaurantId: props.restaurantId,
            number: props.number,
            description,
            capacity: props.capacity,
            status,
            reservationCode,
            createdAt: props.createdAt,
            updatedAt: props.updatedAt
        }
    }

    private async generateUniqueReservationCode(restaurantId: string): Promise<string> {
        for (let attempt = 0; attempt < MAX_RESERVATION_CODE_ATTEMPTS; attempt++) {
            const code = generateReservationCode()
            const taken = await this.tableRepository.findByReservationCode(restaurantId, code)
            if (!taken) return code
        }
        throw new Error('Could not generate a unique reservation code')
    }
}
