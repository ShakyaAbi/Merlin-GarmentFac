import { eventBus } from '../../../src/core/events'

const emitSpy = jest.spyOn(eventBus, 'emit')
const onSpy = jest.spyOn(eventBus, 'on')

import {
  EVENT_BOM_CREATED,
  EVENT_WORK_ORDER_CREATED,
  EVENT_MATERIAL_ISSUED,
  EVENT_PRODUCTION_COMPLETED,
  publishBomCreated,
  publishWorkOrderCreated,
  publishMaterialIssued,
  publishProductionCompleted,
  registerDomainEventSubscribers,
} from '../events'

describe('manufacturing domain events', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    emitSpy.mockClear()
    onSpy.mockClear()
    eventBus.removeAllListeners()
  })

  afterAll(() => {
    emitSpy.mockRestore()
    onSpy.mockRestore()
    eventBus.removeAllListeners()
  })

  describe('event name constants', () => {
    test('exports the canonical domain event names', () => {
      expect(EVENT_BOM_CREATED).toBe('bom.created')
      expect(EVENT_WORK_ORDER_CREATED).toBe('workOrder.created')
      expect(EVENT_MATERIAL_ISSUED).toBe('material.issued')
      expect(EVENT_PRODUCTION_COMPLETED).toBe('production.completed')
    })
  })

  describe('publishBomCreated', () => {
    test('emits bom.created with the bom and createdBy', async () => {
      const payload = { bom: { id: 'bom_1', version: '1.0' }, createdBy: 3 }
      await publishBomCreated(payload)
      expect(emitSpy).toHaveBeenCalledWith('bom.created', payload)
    })
  })

  describe('publishWorkOrderCreated', () => {
    test('emits workOrder.created with the work order', async () => {
      const payload = { workOrder: { id: 'wo_1', status: 'DRAFT' } }
      await publishWorkOrderCreated(payload)
      expect(emitSpy).toHaveBeenCalledWith('workOrder.created', payload)
    })
  })

  describe('publishMaterialIssued', () => {
    test('emits material.issued with issue details', async () => {
      const payload = {
        workOrderId: 'wo_1',
        rawMaterialId: 'mat_1',
        quantity: 12,
        issuedBy: 3,
      }
      await publishMaterialIssued(payload)
      expect(emitSpy).toHaveBeenCalledWith('material.issued', payload)
    })
  })

  describe('publishProductionCompleted', () => {
    test('emits production.completed with completion details', async () => {
      const payload = {
        workOrderId: 'wo_1',
        finishedGoodId: 'fg_1',
        quantity: 100,
        completedBy: 4,
        totalCompleted: 100,
      }
      await publishProductionCompleted(payload)
      expect(emitSpy).toHaveBeenCalledWith('production.completed', payload)
    })
  })

  describe('registerDomainEventSubscribers', () => {
    test('can be invoked safely and is idempotent', () => {
      expect(() => registerDomainEventSubscribers()).not.toThrow()
      expect(() => registerDomainEventSubscribers()).not.toThrow()
    })
  })
})
