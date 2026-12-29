import { eventBus } from '../../../src/core/events'

const emitSpy = jest.spyOn(eventBus, 'emit')
const onSpy = jest.spyOn(eventBus, 'on')

import { publishStockLow, publishPurchaseCreated, registerDomainEventSubscribers } from '../events'

describe('inventory domain events', () => {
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

  describe('publishStockLow', () => {
    test('emits stock:low with material id, stock and reorder level', async () => {
      const payload = {
        materialId: 'mat_1',
        rawMaterialId: 'mat_1',
        currentStock: 10,
        reorderLevel: 20,
      }

      await publishStockLow(payload)

      expect(emitSpy).toHaveBeenCalledWith('stock:low', payload)
    })
  })

  describe('publishPurchaseCreated', () => {
    test('emits purchase:created with purchase, items and total', async () => {
      const payload = {
        purchase: { id: 'pur_1', supplierId: 'sup_1', invoiceNumber: 'INV-100' },
        items: [{ id: 'pi_1', purchaseId: 'pur_1', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 }],
        total: 450,
      }

      await publishPurchaseCreated(payload)

      expect(emitSpy).toHaveBeenCalledWith('purchase:created', payload)
    })
  })

  describe('registerDomainEventSubscribers', () => {
    test('subscribes to inventory.low.stock.alert and re-emits stock:low', async () => {
      registerDomainEventSubscribers()

      expect(onSpy).toHaveBeenCalledWith('inventory.low.stock.alert', expect.any(Function))

      const listener = onSpy.mock.calls.find((call) => call[0] === 'inventory.low.stock.alert')?.[1]
      expect(listener).toBeDefined()

      const alertPayload = {
        alert: { id: 'alert_1', rawMaterialId: 'mat_1' },
        rawMaterialId: 'mat_1',
        material: { id: 'mat_1', name: 'Fabric', reorderLevel: 20 },
        currentStock: 10,
        reorderLevel: 20,
      }
      await (listener as (payload: unknown) => void)(alertPayload)

      expect(emitSpy).toHaveBeenCalledWith('stock:low', {
        materialId: 'mat_1',
        rawMaterialId: 'mat_1',
        currentStock: 10,
        reorderLevel: 20,
      })
    })

    test('subscribes to inventory.purchase.created and re-emits purchase:created', async () => {
      registerDomainEventSubscribers()

      expect(onSpy).toHaveBeenCalledWith('inventory.purchase.created', expect.any(Function))

      const listener = onSpy.mock.calls.find((call) => call[0] === 'inventory.purchase.created')?.[1]
      expect(listener).toBeDefined()

      const purchasePayload = {
        purchase: { id: 'pur_1', supplierId: 'sup_1', invoiceNumber: 'INV-100' },
        items: [{ id: 'pi_1', purchaseId: 'pur_1', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 }],
        total: 450,
      }
      await (listener as (payload: unknown) => void)(purchasePayload)

      expect(emitSpy).toHaveBeenCalledWith('purchase:created', {
        purchase: { id: 'pur_1', supplierId: 'sup_1', invoiceNumber: 'INV-100' },
        items: [{ id: 'pi_1', purchaseId: 'pur_1', quantity: 10, unit: 'meter', unitPrice: 45, lineTotal: 450 }],
        total: 450,
      })
    })
  })
})
