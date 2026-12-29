import { AppError, ERROR_CODES } from '../../../src/core/errors'
import { getBom as getBomRepo, listBoms as listBomsRepo } from '../repositories/bomRepository'

const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function computeStockBalance(rawMaterialId: string): Promise<number> {
  const aggregate = await prisma.stockLedger.aggregate({
    _sum: { change: true },
    where: { rawMaterialId },
  })
  return Number((aggregate as { _sum: { change?: number | null } })._sum.change || 0)
}

export type NetRequirement = {
  rawMaterialId: string
  rawMaterialName: string | null
  unit: string
  consumption: number
  grossRequired: number
  onHand: number
  netRequired: number
  scrapRate: number
}

export type MrpResult = {
  finishedGoodId: string
  quantityNeeded: number
  bomId: string
  requirements: NetRequirement[]
}

export const calculateNetRequirements = async (input: {
  finishedGoodId: string
  quantityNeeded: number
  bomId?: string
}): Promise<MrpResult> => {
  let bom: any = null
  if (input.bomId) {
    bom = await getBomRepo(input.bomId)
  } else {
    const boms = await listBomsRepo({ finishedGoodId: input.finishedGoodId, status: 'ACTIVE' })
    bom = boms[0] ?? null
  }
  if (!bom) {
    throw new AppError(
      404,
      ERROR_CODES.NOT_FOUND,
      'No active BOM found for finished good',
      { finishedGoodId: input.finishedGoodId }
    )
  }
  const yieldFactor = Math.max(Number(bom.yieldPercent) / 100, 0.01)
  const requirements: NetRequirement[] = []
  for (const line of bom.lines ?? []) {
    const consumption = Number(line.consumption)
    const scrapFactor = 1 + Number(line.scrapRate ?? 0) / 100
    const grossRequired = (input.quantityNeeded * consumption * scrapFactor) / yieldFactor
    const onHand = await computeStockBalance(line.rawMaterialId)
    const netRequired = Math.max(0, grossRequired - onHand)
    requirements.push({
      rawMaterialId: line.rawMaterialId,
      rawMaterialName: line.rawMaterial?.name ?? null,
      unit: line.unit,
      consumption,
      grossRequired: Number(grossRequired.toFixed(4)),
      onHand,
      netRequired: Number(netRequired.toFixed(4)),
      scrapRate: Number(line.scrapRate ?? 0),
    })
  }
  return {
    finishedGoodId: input.finishedGoodId,
    quantityNeeded: input.quantityNeeded,
    bomId: bom.id,
    requirements,
  }
}
