import { describe, it, expect, beforeEach, vi } from 'vitest'
import { TableService } from './table.service.js'
import { normalizeTableStatus, generateReservationCode } from '@models/table.model.js'
import { MockTableRepository } from '@repositories/mocks/MockTableRepository.js'

vi.mock('@models/table.model.js', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@models/table.model.js')>()
    return { ...actual, generateReservationCode: vi.fn(actual.generateReservationCode) }
})

describe('normalizeTableStatus', () => {
    it('should accept all valid statuses', () => {
        for (const s of ['libre', 'ocupada', 'reservada']) {
            expect(normalizeTableStatus(s)).toBe(s)
        }
    })

    it('should normalize uppercase and surrounding spaces', () => {
        expect(normalizeTableStatus('  OCUPADA ')).toBe('ocupada')
    })

    it('should throw InvalidTableStatusError for invalid status', () => {
        expect(() => normalizeTableStatus('rota')).toThrow('Invalid table status')
    })

    it('should throw InvalidTableStatusError for empty status', () => {
        expect(() => normalizeTableStatus('')).toThrow('Table status must be provided')
    })
})

describe('generateReservationCode', () => {
    it('should return a code with format RT-NNNN', () => {
        for (let i = 0; i < 50; i++) {
            expect(generateReservationCode()).toMatch(/^RT-\d{4}$/)
        }
    })
})

describe('TableService', () => {
    let repo: MockTableRepository
    let service: TableService

    const validInput = {
        restaurantId: 'r1',
        number: 1,
        description: 'Terraza',
        capacity: 4
    }

    beforeEach(() => {
        repo = new MockTableRepository()
        service = new TableService(repo)
    })

    describe('create', () => {
        it('should create and save a table with status libre by default', async () => {
            const result = await service.create(validInput)

            expect(result.id).toBeDefined()
            expect(result.restaurantId).toBe('r1')
            expect(result.number).toBe(1)
            expect(result.description).toBe('Terraza')
            expect(result.capacity).toBe(4)
            expect(result.status).toBe('libre')
            expect(result.reservationCode).toBeNull()
            expect(await repo.findById(result.id)).toEqual(result)
        })

        it('should store a missing description as null', async () => {
            const result = await service.create({ restaurantId: 'r1', number: 1, capacity: 2 })
            expect(result.description).toBeNull()
        })

        it('should accept a valid status', async () => {
            const result = await service.create({ ...validInput, status: 'OCUPADA' })
            expect(result.status).toBe('ocupada')
        })

        it('should throw InvalidTableStatusError for invalid status', async () => {
            await expect(service.create({ ...validInput, status: 'rota' }))
                .rejects.toThrow('Invalid table status')
        })

        it.each([0, -1, 1.5, Number.NaN])('should throw InvalidTableNumberError for number %s', async (number) => {
            await expect(service.create({ ...validInput, number }))
                .rejects.toThrow('Table number must be an integer greater than or equal to 1')
        })

        it.each([0, -2, 2.5])('should throw InvalidTableCapacityError for capacity %s', async (capacity) => {
            await expect(service.create({ ...validInput, capacity }))
                .rejects.toThrow('Table capacity must be an integer greater than or equal to 1')
        })

        it('should throw RestaurantIdRequiredError for empty restaurantId', async () => {
            await expect(service.create({ ...validInput, restaurantId: '' }))
                .rejects.toThrow('Restaurant ID is required')
        })

        it('should throw DuplicatedTableNumberError for a number already used in the restaurant', async () => {
            await service.create(validInput)
            await expect(service.create(validInput))
                .rejects.toThrow('Table number is already in use in this restaurant')
        })

        it('should allow the same number in another restaurant', async () => {
            await service.create(validInput)
            const result = await service.create({ ...validInput, restaurantId: 'r2' })
            expect(result.number).toBe(1)
        })

        it('should generate a reservation code when created as reservada', async () => {
            const result = await service.create({ ...validInput, status: 'reservada' })
            expect(result.reservationCode).toMatch(/^RT-\d{4}$/)
        })

        it('should not reuse a reservation code already taken in the restaurant', async () => {
            vi.mocked(generateReservationCode)
                .mockReturnValueOnce('RT-1111')
                .mockReturnValueOnce('RT-1111')
                .mockReturnValueOnce('RT-2222')

            const first = await service.create({ ...validInput, number: 1, status: 'reservada' })
            const second = await service.create({ ...validInput, number: 2, status: 'reservada' })

            expect(first.reservationCode).toBe('RT-1111')
            expect(second.reservationCode).toBe('RT-2222')
        })
    })

    describe('update', () => {
        it('should update an existing table', async () => {
            const created = await service.create(validInput)

            const updated = await service.update('r1', created.id, {
                number: 7,
                description: null,
                capacity: 6,
                status: 'ocupada'
            })

            expect(updated.number).toBe(7)
            expect(updated.description).toBeNull()
            expect(updated.capacity).toBe(6)
            expect(updated.status).toBe('ocupada')
            expect(updated.createdAt).toBe(created.createdAt)
            expect(await repo.findById(created.id)).toEqual(updated)
        })

        it('should allow keeping its own number', async () => {
            const created = await service.create(validInput)
            const updated = await service.update('r1', created.id, { ...validInput, status: 'libre', capacity: 8 })
            expect(updated.number).toBe(1)
            expect(updated.capacity).toBe(8)
        })

        it('should throw DuplicatedTableNumberError when using the number of another table', async () => {
            await service.create(validInput)
            const other = await service.create({ ...validInput, number: 2 })
            await expect(service.update('r1', other.id, { ...validInput, status: 'libre' }))
                .rejects.toThrow('Table number is already in use in this restaurant')
        })

        it('should throw TableNotFoundError for non-existent id', async () => {
            await expect(service.update('r1', 'non-existent', { number: 1, capacity: 2, status: 'libre' }))
                .rejects.toThrow('Table not found')
        })

        it('should throw TableNotFoundError for a table of another restaurant', async () => {
            const created = await service.create(validInput)
            await expect(service.update('r2', created.id, { number: 1, capacity: 2, status: 'libre' }))
                .rejects.toThrow('Table not found')
        })

        it('should generate a reservation code when updated to reservada', async () => {
            const created = await service.create(validInput)
            const updated = await service.update('r1', created.id, { ...validInput, status: 'reservada' })
            expect(updated.reservationCode).toMatch(/^RT-\d{4}$/)
        })

        it('should keep the reservation code when it stays reservada', async () => {
            const created = await service.create({ ...validInput, status: 'reservada' })
            expect(created.reservationCode).toMatch(/^RT-\d{4}$/)

            const updated = await service.update('r1', created.id, { ...validInput, capacity: 6, status: 'reservada' })
            expect(updated.capacity).toBe(6)
            expect(updated.reservationCode).toBe(created.reservationCode)
        })

        it.each(['libre', 'ocupada'])('should clear the reservation code when updated to %s', async (status) => {
            const created = await service.create({ ...validInput, status: 'reservada' })
            const updated = await service.update('r1', created.id, { ...validInput, status })
            expect(updated.reservationCode).toBeNull()
        })
    })

    describe('delete', () => {
        it.each(['libre', 'reservada'])('should delete a %s table', async (status) => {
            const created = await service.create({ ...validInput, status })
            expect(await repo.findById(created.id)).not.toBeNull()

            await service.delete('r1', created.id)

            expect(await repo.findById(created.id)).toBeNull()
        })

        it('should throw TableOccupiedError and keep an ocupada table', async () => {
            const created = await service.create({ ...validInput, status: 'ocupada' })

            await expect(service.delete('r1', created.id))
                .rejects.toThrow('An occupied table cannot be deleted')
            expect(await repo.findById(created.id)).not.toBeNull()
        })

        it('should throw TableNotFoundError for non-existent id', async () => {
            await expect(service.delete('r1', 'non-existent'))
                .rejects.toThrow('Table not found')
        })

        it('should throw TableNotFoundError for a table of another restaurant', async () => {
            const created = await service.create(validInput)
            await expect(service.delete('r2', created.id)).rejects.toThrow('Table not found')
            expect(await repo.findById(created.id)).not.toBeNull()
        })
    })

    describe('findById', () => {
        it('should return the table of the restaurant', async () => {
            const created = await service.create(validInput)
            const found = await service.findById('r1', created.id)
            expect(found.id).toBeDefined()
            expect(found.id).toBe(created.id)
            expect(found).toEqual(created)
        })

        it('should throw TableNotFoundError for non-existent id', async () => {
            await expect(service.findById('r1', 'non-existent')).rejects.toThrow('Table not found')
        })

        it('should throw TableNotFoundError for a table of another restaurant', async () => {
            const created = await service.create(validInput)
            await expect(service.findById('r2', created.id)).rejects.toThrow('Table not found')
        })
    })

    describe('findByRestaurantId', () => {
        it('should return only the tables of the restaurant ordered by number', async () => {
            await service.create({ ...validInput, number: 3 })
            await service.create({ ...validInput, number: 1 })
            await service.create({ ...validInput, restaurantId: 'r2', number: 2 })

            const result = await service.findByRestaurantId('r1')
            expect(result.map(t => t.number)).toEqual([1, 3])
        })
    })

    describe('updateStatus', () => {
        it('should change the status of a table', async () => {
            const created = await service.create(validInput)

            const updated = await service.updateStatus('r1', created.id, ' Ocupada ')

            expect(updated.status).toBe('ocupada')
            expect(updated.number).toBe(created.number)
            expect((await repo.findById(created.id))?.status).toBe('ocupada')
        })

        it('should generate a reservation code when changed to reservada', async () => {
            const created = await service.create(validInput)
            const updated = await service.updateStatus('r1', created.id, 'reservada')
            expect(updated.reservationCode).toMatch(/^RT-\d{4}$/)
        })

        it('should keep the reservation code when it stays reservada', async () => {
            const created = await service.create({ ...validInput, status: 'reservada' })
            expect(created.reservationCode).toMatch(/^RT-\d{4}$/)
            const updated = await service.updateStatus('r1', created.id, 'reservada')
            expect(updated.reservationCode).toBe(created.reservationCode)
        })

        it.each(['libre', 'ocupada'])('should clear the reservation code when changed to %s', async (status) => {
            const created = await service.create({ ...validInput, status: 'reservada' })
            const updated = await service.updateStatus('r1', created.id, status)
            expect(updated.status).toBe(status)
            expect(updated.reservationCode).toBeNull()
        })

        it('should throw InvalidTableStatusError for invalid status', async () => {
            const created = await service.create(validInput)
            await expect(service.updateStatus('r1', created.id, 'rota')).rejects.toThrow('Invalid table status')
        })

        it('should throw TableNotFoundError for non-existent id', async () => {
            await expect(service.updateStatus('r1', 'non-existent', 'libre')).rejects.toThrow('Table not found')
        })

        it('should throw TableNotFoundError for a table of another restaurant', async () => {
            const created = await service.create(validInput)
            await expect(service.updateStatus('r2', created.id, 'ocupada')).rejects.toThrow('Table not found')
        })
    })

    describe('occupy', () => {
        it('should occupy a libre table', async () => {
            const created = await service.create(validInput)

            const occupied = await service.occupy('r1', created.id)

            expect(occupied.status).toBe('ocupada')
            expect(occupied.reservationCode).toBeNull()
            expect((await repo.findById(created.id))?.status).toBe('ocupada')
        })

        it.each(['ocupada', 'reservada'])('should throw TableNotAvailableError for a %s table', async (status) => {
            const created = await service.create({ ...validInput, status })

            await expect(service.occupy('r1', created.id)).rejects.toThrow('Table is not available')
            expect((await repo.findById(created.id))?.status).toBe(status)
        })

        it('should throw TableNotFoundError for non-existent id', async () => {
            await expect(service.occupy('r1', 'non-existent')).rejects.toThrow('Table not found')
        })

        it('should throw TableNotFoundError for a table of another restaurant', async () => {
            const created = await service.create(validInput)
            await expect(service.occupy('r2', created.id)).rejects.toThrow('Table not found')
            expect((await repo.findById(created.id))?.status).toBe('libre')
        })
    })

    describe('findByReservationCode', () => {
        it('should return the reserved table without changing it (case insensitive)', async () => {
            const created = await service.create({ ...validInput, status: 'reservada' })

            const found = await service.findByReservationCode('r1', created.reservationCode!.toLowerCase())

            expect(found.id).toBe(created.id)
            expect(found.status).toBe('reservada')
            expect((await repo.findById(created.id))?.status).toBe('reservada')
        })

        it('should throw ReservationNotFoundError for an unknown code', async () => {
            await service.create({ ...validInput, status: 'reservada' })
            await expect(service.findByReservationCode('r1', 'XX-0000')).rejects.toThrow('Reservation not found')
        })

        it('should throw ReservationNotFoundError for a code of another restaurant', async () => {
            const created = await service.create({ ...validInput, status: 'reservada' })
            await expect(service.findByReservationCode('r2', created.reservationCode!)).rejects.toThrow('Reservation not found')
        })
    })

    describe('claimReservation', () => {
        it('should occupy the reserved table and clear its code (case insensitive)', async () => {
            const created = await service.create({ ...validInput, status: 'reservada' })

            const claimed = await service.claimReservation('r1', ` ${created.reservationCode!.toLowerCase()} `)

            expect(claimed.id).toBe(created.id)
            expect(claimed.status).toBe('ocupada')
            expect(claimed.reservationCode).toBeNull()
            const stored = await repo.findById(created.id)
            expect(stored?.status).toBe('ocupada')
            expect(stored?.reservationCode).toBeNull()
        })

        it('should not allow claiming the same code twice', async () => {
            const created = await service.create({ ...validInput, status: 'reservada' })
            await service.claimReservation('r1', created.reservationCode!)
            await expect(service.claimReservation('r1', created.reservationCode!)).rejects.toThrow('Reservation not found')
        })

        it('should throw ReservationNotFoundError for an unknown code', async () => {
            await expect(service.claimReservation('r1', 'RT-9999')).rejects.toThrow('Reservation not found')
        })

        it('should throw ReservationNotFoundError for a code of another restaurant', async () => {
            const created = await service.create({ ...validInput, status: 'reservada' })
            await expect(service.claimReservation('r2', created.reservationCode!)).rejects.toThrow('Reservation not found')
            expect((await repo.findById(created.id))?.status).toBe('reservada')
        })
    })
})
