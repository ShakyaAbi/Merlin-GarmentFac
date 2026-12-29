import { Queue, Worker, type Job } from 'bullmq';
import Redis from 'ioredis';
import { config } from '../config/env';

const connection = {
  host: config.redisHost,
  port: config.redisPort,
  ...(config.redisPassword ? { password: config.redisPassword } : {}),
};

export const jobQueue = new Queue('merlin-jobs', { connection });

export function createWorker(
  name: string,
  processor: (job: Job) => void | Promise<void>,
  options: { concurrency?: number } = {}
) {
  return new Worker('merlin-jobs', async (job) => {
    await processor(job);
  }, { connection, concurrency: options.concurrency ?? 1 });
}

export async function addJob(
  name: string,
  data: unknown,
  options: { delay?: number; attempts?: number; backoff?: { delay: number; type: 'fixed' | 'exponential' } } = {}
) {
  return jobQueue.add(name, data, {
    attempts: options.attempts ?? 3,
    backoff: options.backoff ?? { delay: 5000, type: 'exponential' },
    delay: options.delay,
  });
}

export async function closeQueue(): Promise<void> {
  await jobQueue.close();
}
