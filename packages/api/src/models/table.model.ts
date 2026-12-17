import { randomInt } from 'crypto'
import { InvalidTableStatusError } from '@errors/DomainErrors.js'

const VALID_STATUSES = ['libre', 'ocupada', 'reservada'] as const

export type TableStatusType = typeof VALID_STATUSES[number]

export interface Table {
    id: string
    restaurantId: string
    number: number
    description: string | null
    capacity: number
    status: TableStatusType
    reservationCode: string | null
    createdAt: string
    updatedAt: string
}

export function normalizeTableStatus(value: string): TableStatusType {
    if (!value || typeof value !== 'string') {
        throw new InvalidTableStatusError('Table status must be provided')
    }

    const normalizedValue = value.trim().toLowerCase()
    if (!VALID_STATUSES.includes(normalizedValue as TableStatusType)) {
        throw new InvalidTableStatusError(`Invalid table status: ${value}. Must be one of: ${VALID_STATUSES.join(', ')}`)
    }
    return normalizedValue as TableStatusType
}

export function generateReservationCode(): string {
    return `RT-${randomInt(0, 10000).toString().padStart(4, '0')}`
}
