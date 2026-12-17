import { describe, it, expect } from 'vitest'
import { normalizeTableStatus, generateReservationCode } from '@models/table.model.js'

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
