import { SqliteTableRepository } from './table.repository.js'
import { Database } from '@config/database.js'
import type { Table } from '@models/table.model.js'
import { describe, it, expect, beforeAll, afterAll } from 'vitest'

describe('SqliteTableRepository (Integration)', () => {
    let db: Database
    let repo: SqliteTableRepository

    const buildTable = (overrides: Partial<Table>): Table => ({
        id: 't1',
        restaurantId: 'r1',
        number: 1,
        description: null,
        capacity: 4,
        status: 'libre',
        reservationCode: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...overrides
    })

    beforeAll(async () => {
        process.env.NODE_ENV = 'test'
        db = new Database()
        await db.initialize()
        repo = new SqliteTableRepository(db)

        for (const id of ['r1', 'r2']) {
            await db.run(
                'INSERT INTO restaurants (id, name, address, email, phone, owner_first_name, owner_last_name, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [id, `Restaurant ${id}`, 'Calle Mayor 10', 'info@test.com', '+34 612345678', 'Carlos', 'García', new Date().toISOString(), new Date().toISOString()]
            )
        }
    })

    afterAll(async () => {
        await db.close()
    })

    it('should save and find a table by id', async () => {
        await repo.save(buildTable({ id: 't1', number: 3, description: 'Terraza' }))

        const found = await repo.findById('t1')
        expect(found).toEqual(expect.objectContaining({
            id: 't1',
            restaurantId: 'r1',
            number: 3,
            description: 'Terraza',
            capacity: 4,
            status: 'libre',
            reservationCode: null
        }))
    })

    it('should return null when the table does not exist', async () => {
        expect(await repo.findById('missing')).toBeNull()
    })

    it('should update an existing table', async () => {
        await repo.save(buildTable({ id: 't1', number: 3, description: null, capacity: 6, status: 'reservada', reservationCode: 'RT-1234' }))

        const found = await repo.findById('t1')
        expect(found?.capacity).toBe(6)
        expect(found?.description).toBeNull()
        expect(found?.status).toBe('reservada')
        expect(found?.reservationCode).toBe('RT-1234')
    })

    it('should find tables by restaurant id ordered by number', async () => {
        await repo.save(buildTable({ id: 't2', number: 1 }))
        await repo.save(buildTable({ id: 't3', number: 2 }))
        await repo.save(buildTable({ id: 't4', restaurantId: 'r2', number: 1 }))

        const results = await repo.findByRestaurantId('r1')
        expect(results.map(t => t.number)).toEqual([1, 2, 3])
    })

    it('should find a table by restaurant and number', async () => {
        expect((await repo.findByRestaurantAndNumber('r2', 1))?.id).toBe('t4')
        expect((await repo.findByRestaurantAndNumber('r2', 2))).toBeNull()
    })

    it('should find a table by reservation code within its restaurant', async () => {
        expect((await repo.findByReservationCode('r1', 'RT-1234'))?.id).toBe('t1')
        expect(await repo.findByReservationCode('r2', 'RT-1234')).toBeNull()
        expect(await repo.findByReservationCode('r1', 'RT-0000')).toBeNull()
    })

    it('should delete a table', async () => {
        expect(await repo.findById('t4')).not.toBeNull()

        await repo.delete('t4')
        expect(await repo.findById('t4')).toBeNull()
    })
})
