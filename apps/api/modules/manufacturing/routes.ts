import { Router } from 'express'
import type { Express } from 'express'
import * as svc from './services'
import { enqueueMrpNetRequirements } from './jobs'
import { asyncHandler } from '../../src/utils/asyncHandler'
import { authenticate } from '../../src/middleware/auth'
import { requireRoles } from '../../src/middleware/rbac'
import { validate } from '../../src/middleware/validate'
import { z } from 'zod'
import {
  createBomSchema,
  createWorkOrderSchema,
  workOrderStatusTransitionSchema,
  issueMaterialSchema,
  completeProductionSchema,
} from '../../../../packages/shared/src/index'

// Role values mirror @prisma/client's Role enum without requiring the
// generated Prisma client (which may not export Role in every environment).
const Role = { ADMIN: 'ADMIN', MANAGER: 'MANAGER', DATA_ENTRY: 'DATA_ENTRY' } as const

const idParamSchema = z.object({
  id: z.string().cuid(),
})

const router = Router()

// ---------- BOMs ----------
router.post(
  '/boms',
  authenticate,
  requireRoles(Role.ADMIN as any, Role.MANAGER as any, Role.DATA_ENTRY as any),
  validate({ body: createBomSchema }),
  asyncHandler(async (req, res) => {
    const bom = await svc.createBomService(req.body, (req as any).user?.id)
    res.status(201).json(bom)
  })
)

router.get(
  '/boms',
  authenticate,
  asyncHandler(async (req, res) => {
    const result = await svc.listBomsService(req.query as never)
    res.json(result)
  })
)

router.get(
  '/boms/:id',
  authenticate,
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    const bom = await svc.getBomService(req.params.id)
    res.json(bom)
  })
)

router.put(
  '/boms/:id',
  authenticate,
  requireRoles(Role.ADMIN as any, Role.MANAGER as any),
  validate({ params: idParamSchema, body: createBomSchema.partial() }),
  asyncHandler(async (req, res) => {
    const bom = await svc.updateBomService(req.params.id, req.body)
    res.json(bom)
  })
)

// ---------- Work orders ----------
router.post(
  '/work-orders',
  authenticate,
  requireRoles(Role.ADMIN as any, Role.MANAGER as any, Role.DATA_ENTRY as any),
  validate({ body: createWorkOrderSchema }),
  asyncHandler(async (req, res) => {
    const workOrder = await svc.createWorkOrderService(req.body)
    res.status(201).json(workOrder)
  })
)

router.get(
  '/work-orders',
  authenticate,
  asyncHandler(async (req, res) => {
    const result = await svc.listWorkOrdersService(req.query as never)
    res.json(result)
  })
)

router.get(
  '/work-orders/:id',
  authenticate,
  validate({ params: idParamSchema }),
  asyncHandler(async (req, res) => {
    const workOrder = await svc.getWorkOrderService(req.params.id)
    res.json(workOrder)
  })
)

router.patch(
  '/work-orders/:id/status',
  authenticate,
  requireRoles(Role.ADMIN as any, Role.MANAGER as any, Role.DATA_ENTRY as any),
  validate({ params: idParamSchema, body: workOrderStatusTransitionSchema }),
  asyncHandler(async (req, res) => {
    const workOrder = await svc.transitionWorkOrderService(req.params.id, req.body.status)
    res.json(workOrder)
  })
)

// ---------- Production issues ----------
router.post(
  '/production-issues',
  authenticate,
  requireRoles(Role.ADMIN as any, Role.MANAGER as any, Role.DATA_ENTRY as any),
  validate({ body: issueMaterialSchema }),
  asyncHandler(async (req, res) => {
    const issue = await svc.issueMaterialService(req.body, (req as any).user?.id)
    res.status(201).json(issue)
  })
)

// ---------- Production completions ----------
router.post(
  '/production-completions',
  authenticate,
  requireRoles(Role.ADMIN as any, Role.MANAGER as any, Role.DATA_ENTRY as any),
  validate({ body: completeProductionSchema }),
  asyncHandler(async (req, res) => {
    const completion = await svc.completeProductionService(req.body, (req as any).user?.id)
    res.status(201).json(completion)
  })
)

// ---------- MRP net requirements (BullMQ job) ----------
const mrpSchema = z.object({
  finishedGoodId: z.string().cuid(),
  quantityNeeded: z.coerce.number().positive(),
  bomId: z.string().cuid().optional(),
})

router.post(
  '/mrp/net-requirements',
  authenticate,
  requireRoles(Role.ADMIN as any, Role.MANAGER as any, Role.DATA_ENTRY as any),
  validate({ body: mrpSchema }),
  asyncHandler(async (req, res) => {
    const job = await enqueueMrpNetRequirements(req.body)
    res.status(202).json(job)
  })
)

export function registerRoutes(app: Express) {
  app.use('/api/v1/manufacturing', router)
}

export default router
