const os = require('os');
const prisma = require('../lib/prisma');
const claimNextJob = require('./claimJob');
const executeJob = require('./executeJob');

const HOSTNAME = os.hostname();
let workerId = null;
let pollInterval = null;
let heartbeatInterval = null;
let isExecuting = false;
let isShuttingDown = false;

async function registerWorker() {
  try {
    const worker = await prisma.worker.create({
      data: {
        hostname: HOSTNAME,
        status: 'ALIVE',
        lastHeartbeatAt: new Date()
      }
    });
    workerId = worker.id;
    console.log(`Worker registered successfully. ID: ${workerId}, Hostname: ${HOSTNAME}`);
  } catch (error) {
    console.error('Failed to register worker:', error);
    process.exit(1);
  }
}

async function sendHeartbeat() {
  if (!workerId || isShuttingDown) return;
  try {
    await prisma.worker.update({
      where: { id: workerId },
      data: {
        lastHeartbeatAt: new Date()
      }
    });

    await prisma.workerHeartbeat.create({
      data: {
        workerId,
        status: 'ALIVE'
      }
    });
  } catch (error) {
    console.error('Error sending heartbeat:', error);
  }
}

async function handleJob(job, executionId) {
  try {
    const outcome = await executeJob(job);

    if (outcome.success) {
      console.log(`Job ID ${job.id} completed successfully.`);
      await prisma.job.update({
        where: { id: job.id },
        data: {
          status: 'COMPLETED',
          claimedBy: null,
          claimedAt: null
        }
      });

      await prisma.jobExecution.update({
        where: { id: executionId },
        data: {
          status: 'COMPLETED',
          finishedAt: new Date(),
          log: 'Execution succeeded'
        }
      });
    } else {
      console.log(`Job ID ${job.id} failed.`);
      const newAttempts = job.attempts + 1; // Explicit increment before checks

      if (newAttempts < job.maxAttempts) {
        const queue = await prisma.queue.findUnique({
          where: { id: job.queueId }
        });

        let delaySeconds = 5;
        if (queue && queue.retryPolicy) {
          const policy = queue.retryPolicy;
          if (policy.strategy === 'fixed') {
            delaySeconds = policy.delaySeconds || 5;
          } else if (policy.strategy === 'exponential') {
            const base = policy.baseSeconds || 2;
            delaySeconds = base * Math.pow(2, newAttempts);
          }
        }

        const runAt = new Date(Date.now() + delaySeconds * 1000);
        console.log(`Scheduling retry in ${delaySeconds}s (at ${runAt.toISOString()})`);

        await prisma.job.update({
          where: { id: job.id },
          data: {
            status: 'QUEUED',
            attempts: newAttempts,
            runAt,
            claimedBy: null,
            claimedAt: null
          }
        });
      } else {
        console.log(`Job ID ${job.id} exceeded max attempts. Moving to Dead Letter Queue.`);
        await prisma.$transaction([
          prisma.job.update({
            where: { id: job.id },
            data: {
              status: 'DEAD',
              attempts: newAttempts,
              claimedBy: null,
              claimedAt: null
            }
          }),
          prisma.deadLetterJob.create({
            data: {
              jobId: job.id,
              reason: outcome.error || 'Max attempts reached'
            }
          })
        ]);
      }

      await prisma.jobExecution.update({
        where: { id: executionId },
        data: {
          status: 'FAILED',
          finishedAt: new Date(),
          error: outcome.error || 'Execution failed',
          log: `Attempt failed. Attempts: ${newAttempts}/${job.maxAttempts}`
        }
      });
    }
  } catch (error) {
    console.error(`Unexpected error handling job ID ${job.id}:`, error);
  }
}

async function pollCycle() {
  if (isShuttingDown || isExecuting) return;

  try {
    const activeQueues = await prisma.queue.findMany({
      where: { isPaused: false }
    });

    if (activeQueues.length === 0) {
      return;
    }

    const queueIds = activeQueues.map(q => q.id);
    const claimResult = await claimNextJob(workerId, queueIds);

    if (claimResult) {
      isExecuting = true;
      try {
        await handleJob(claimResult.job, claimResult.executionId);
      } finally {
        isExecuting = false;
      }
    }
  } catch (error) {
    console.error('Error during poll cycle:', error);
  }
}

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`Received ${signal}. Starting graceful shutdown...`);

  clearInterval(pollInterval);
  clearInterval(heartbeatInterval);

  while (isExecuting) {
    console.log('Waiting for active job execution to finish...');
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  try {
    if (workerId) {
      await prisma.worker.update({
        where: { id: workerId },
        data: { status: 'DEAD' }
      });
    }
    await prisma.$disconnect();
    console.log('Clean shutdown complete.');
    process.exit(0);
  } catch (error) {
    console.error('Error during worker shutdown:', error);
    process.exit(1);
  }
}

async function start() {
  await registerWorker();
  await sendHeartbeat();

  pollInterval = setInterval(pollCycle, 2000);
  heartbeatInterval = setInterval(sendHeartbeat, 10000);

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
