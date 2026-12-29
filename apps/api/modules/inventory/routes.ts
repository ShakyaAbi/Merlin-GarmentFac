import { Router } from 'express'
import type { Express } from 'express'
import * as svc from './services/inventoryService'
import { asyncHandler } from '../../src/utils/asyncHandler'
import { authenticate } from '../../src/middleware/auth'
import { requireRoles } from '../../src/middleware/rbac'

// Role values mirror @prisma/client's Role enum without requiring the
// generated Prisma client (which may not export Role in every environment).
const Role = { ADMIN: 'ADMIN', MANAGER: 'MANAGER', DATA_ENTRY: 'DATA_ENTRY' } as const

const router = Router()

// ---------- Raw materials ----------
router.post(
  '/materials',
  authenticate,
  requireRoles(Role.ADMIN as any, Role.MANAGER as any, Role.DATA_ENTRY as any),
  asyncHandler(async (req, res) => {
    const material = await svc.createMaterial(req.body)
    res.status(201).json(material)
  })
)

router.get(
  '/materials',
  authenticate,
  asyncHandler(async (req, res) => {
    const result = await svc.listMaterials(req.query as never)
    res.json(result)
  })
)

router.get(
  '/materials/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const material = await svc.getMaterial(req.params.id)
    res.json(material)
  })
)

router.put(
  '/materials/:id',
  authenticate,
  requireRoles(Role.ADMIN as any, Role.MANAGER as any),
  asyncHandler(async (req, res) => {
    const material = await svc.updateMaterial(req.params.id, req.body)
    res.json(material)
  })
)

router.delete(
  '/materials/:id',
  authenticate,
  requireRoles(Role.ADMIN as any),
  asyncHandler(async (req, res) => {
    await svc.deleteMaterial(req.params.id)
    res.status(204).end()
  })
)

router.patch(
  '/materials/:id/adjust-stock',
  authenticate,
  requireRoles(Role.ADMIN, Role.MANAGER),
  asyncHandler(async (req, res) => {
    const result = await svc.adjustStock(req.params.id, req.body, (req as any).user?.id)
    res.status(200).json(result)
  })
)

// ---------- Suppliers ----------
router.post(
  '/suppliers',
  authenticate,
  requireRoles(Role.ADMIN, Role.MANAGER),
  asyncHandler(async (req, res) => {
    const supplier = await svc.createSupplier(req.body, (req as any).user?.id)
    res.status(201).json(supplier)
  })
)

router.get(
  '/suppliers',
  authenticate,
  asyncHandler(async (req, res) => {
    const result = await svc.listSuppliers(req.query as never)
    res.json(result)
  })
)

router.get(
  '/suppliers/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const supplier = await svc.getSupplier(req.params.id)
    res.json(supplier)
  })
)

router.put(
  '/suppliers/:id',
  authenticate,
  requireRoles(Role.ADMIN as any, Role.MANAGER as any),
  asyncHandler(async (req, res) => {
    const supplier = await svc.updateSupplier(req.params.id, req.body)
    res.json(supplier)
  })
)

router.delete(
  '/suppliers/:id',
  authenticate,
  requireRoles(Role.ADMIN as any),
  asyncHandler(async (req, res) => {
    await svc.deleteSupplier(req.params.id)
    res.status(204).end()
  })
)

// ---------- Purchases ----------
router.post(
  '/purchases',
  authenticate,
  requireRoles(Role.ADMIN as any, Role.MANAGER as any),
  asyncHandler(async (req, res) => {
    const result = await svc.createPurchase(req.body, (req as any).user?.id)
    res.status(201).json(result)
  })
)

export function registerRoutes(app: Express) {
  app.use('/api/v1/inventory', router)
}

export default router
