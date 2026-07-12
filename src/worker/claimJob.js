const { Prisma } = require('@prisma/client');
const prisma = require('../lib/prisma');

/**
 * Atomically claims the next available job from the specified queues.
 * Uses SELECT FOR UPDATE SKIP LOCKED to prevent race conditions.
 *
 * @param {number} workerId - The ID of the claiming worker.
 * @param {number[]} queueIds - Array of queue IDs to poll from.
 * @returns {Promise<{job: object, executionId: number}|null>} The claimed job and execution ID, or null if none available.
 */
async function claimNextJob(workerId, queueIds) {
  if (!queueIds || queueIds.length === 0) {
    return null;
  }

  try {
    return await prisma.$transaction(async (tx) => {
      // 1. Select the next eligible job atomically using FOR UPDATE SKIP LOCKED
      const lockedJobs = await tx.$queryRaw`
        SELECT id FROM jobs
        WHERE status = 'QUEUED'
        AND "runAt" <= NOW()
        AND "queueId" IN (${Prisma.join(queueIds)})
        ORDER BY priority DESC, "createdAt" ASC
        LIMIT 1
        FOR UPDATE SKIP LOCKED
      `;

      if (!lockedJobs || lockedJobs.length === 0) {
        return null;
      }

      const jobId = lockedJobs[0].id;

      // 2. Update the job status and claim metadata
      const updatedJob = await tx.job.update({
        where: { id: jobId },
        data: {
          status: 'RUNNING',
          claimedBy: workerId,
          claimedAt: new Date()
        }
      });

      // 3. Create the JobExecution record for the attempt
      const execution = await tx.jobExecution.create({
        data: {
          jobId: updatedJob.id,
          workerId: workerId,
          attemptNumber: updatedJob.attempts + 1,
          status: 'RUNNING',
          startedAt: new Date()
        }
      });

      return { job: updatedJob, executionId: execution.id };
    });
  } catch (error) {
    console.error('Error claiming next job in transaction:', error);
    return null;
  }
}

module.exports = claimNextJob;
