import { addJob, createWorker } from '../../src/core/queue'
import { calculateNetRequirements } from './services/mrpService'

export const MRP_NET_REQUIREMENTS_JOB = 'manufacturing:mrp-net-requirements'

export type MrpNetRequirementsJobData = {
  finishedGoodId: string
  quantityNeeded: number
  bomId?: string
}

/**
 * Enqueues a `manufacturing:mrp-net-requirements` job. Callers (routes,
 * scheduler, CLI) use this to trigger an MRP net-requirements calculation
 * asynchronously through BullMQ.
 */
export const enqueueMrpNetRequirements = (
  data: MrpNetRequirementsJobData,
  options?: Parameters<typeof addJob>[2]
) => addJob(MRP_NET_REQUIREMENTS_JOB, data, options)

/**
 * BullMQ worker for `manufacturing:mrp-net-requirements`. Computes net
 * material requirements for a finished good quantity using the active BOM,
 * on-hand stock, yield and scrap factors.
 */
export const mrpNetRequirementsWorker = createWorker(
  MRP_NET_REQUIREMENTS_JOB,
  async (job: unknown) => {
    const data = (job as { data?: MrpNetRequirementsJobData })?.data
    await calculateNetRequirements({
      finishedGoodId: data!.finishedGoodId,
      quantityNeeded: data!.quantityNeeded,
      bomId: data!.bomId,
    })
  }
)
