import { eventBus } from '../../src/core/events'

/* ========================================================================
   Manufacturing domain event names
   ======================================================================== */

export const EVENT_BOM_CREATED = 'bom.created'
export const EVENT_WORK_ORDER_CREATED = 'workOrder.created'
export const EVENT_MATERIAL_ISSUED = 'material.issued'
export const EVENT_PRODUCTION_COMPLETED = 'production.completed'

/* ========================================================================
   Payload types
   ======================================================================== */

export type BomCreatedPayload = {
  bom: unknown
  createdBy?: number | null
}

export type WorkOrderCreatedPayload = {
  workOrder: unknown
}

export type MaterialIssuedPayload = {
  workOrderId: string
  rawMaterialId: string
  quantity: number
  issuedBy?: number | null
}

export type ProductionCompletedPayload = {
  workOrderId: string
  finishedGoodId: string
  quantity: number
  completedBy?: number | null
  totalCompleted: number
}

/* ========================================================================
   Publishers
   ======================================================================== */

/**
 * Publishes the `bom.created` domain event after a BOM is created.
 */
export const publishBomCreated = (payload: BomCreatedPayload) =>
  eventBus.emit(EVENT_BOM_CREATED, payload)

/**
 * Publishes the `workOrder.created` domain event after a work order is created.
 */
export const publishWorkOrderCreated = (payload: WorkOrderCreatedPayload) =>
  eventBus.emit(EVENT_WORK_ORDER_CREATED, payload)

/**
 * Publishes the `material.issued` domain event after materials are issued to a work order.
 */
export const publishMaterialIssued = (payload: MaterialIssuedPayload) =>
  eventBus.emit(EVENT_MATERIAL_ISSUED, payload)

/**
 * Publishes the `production.completed` domain event after production is completed.
 */
export const publishProductionCompleted = (payload: ProductionCompletedPayload) =>
  eventBus.emit(EVENT_PRODUCTION_COMPLETED, payload)

/**
 * Registers domain event subscribers for the manufacturing module.
 *
 * The manufacturing services emit the canonical domain events directly
 * (bom.created, workOrder.created, material.issued, production.completed).
 * Cross-module bridging subscribers can be wired up here when needed.
 * Safe to call multiple times.
 */
export function registerDomainEventSubscribers(): void {
  // Canonical domain events are emitted directly by the manufacturing services.
  // Subscribers for cross-module wiring are registered here when needed.
}
