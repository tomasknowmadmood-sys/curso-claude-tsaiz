import { Router } from 'express'
import { TableController } from '@controllers/table.controller.js'
import { dbConfig } from '@config/database.js'
import { SqliteTableRepository } from '@repositories/table.repository.js'
import { TableService } from '@services/table.service.js'
import { authenticate, authorize } from '@shared/infrastructure/http/middlewares.js'

const tableRepository = new SqliteTableRepository(dbConfig)
const tableService = new TableService(tableRepository)
const tableController = new TableController(tableService)

const router = Router({ mergeParams: true })

const TABLE_MANAGERS = ['admin', 'manager']

router.get('/', authenticate, tableController.getAll)
router.post('/', authenticate, authorize(TABLE_MANAGERS), tableController.create)

router.get('/reservations/:code', authenticate, tableController.getByReservationCode)
router.post('/reservations/:code/claim', authenticate, tableController.claimReservation)

router.get('/:id', authenticate, authorize(['admin', 'manager', 'camarero', 'cocinero']), tableController.getById)
router.put('/:id', authenticate, authorize(TABLE_MANAGERS), tableController.update)
router.delete('/:id', authenticate, authorize(TABLE_MANAGERS), tableController.delete)
router.patch('/:id/status', authenticate, authorize(['admin', 'manager', 'camarero']), tableController.updateStatus)
router.post('/:id/occupy', authenticate, tableController.occupy)

export default router
