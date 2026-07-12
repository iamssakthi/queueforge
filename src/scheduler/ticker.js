const parser = require('cron-parser');
const prisma = require('../lib/prisma');

async function tick() {
  console.log(`[${new Date().toISOString()}] Scheduler tick running...`);
  try {
    const now = new Date();
    const dueJobs = await prisma.scheduledJob.findMany({
      where: {
        isActive: true,
        nextRunAt: {
          lte: now
        }
      }
    });

    if (dueJobs.length === 0) {
      return;
    }

    console.log(`Found ${dueJobs.length} scheduled job(s) due.`);

    for (const sj of dueJobs) {
      try {
        const parseFn = parser.parseExpression || parser.CronExpressionParser.parse;
        const interval = parseFn(sj.cronExpr, { currentDate: now });
        const nextRunAt = interval.next().toDate();

        let type = 'scheduled-recurring';
        let payload = null;

        if (sj.payloadTemplate && typeof sj.payloadTemplate === 'object') {
          type = sj.payloadTemplate.type || 'scheduled-recurring';
          payload = sj.payloadTemplate.payload || sj.payloadTemplate;
        }

        await prisma.$transaction([
          prisma.job.create({
            data: {
              queueId: sj.queueId,
              type,
              payload,
              status: 'QUEUED',
              runAt: new Date()
            }
          }),
          prisma.scheduledJob.update({
            where: { id: sj.id },
            data: {
              nextRunAt
            }
          })
        ]);

        console.log(`Triggered job for ScheduledJob ID: ${sj.id}. Next run scheduled at: ${nextRunAt.toISOString()}`);
      } catch (error) {
        console.error(`Error processing ScheduledJob ID ${sj.id}:`, error);
      }
    }
  } catch (error) {
    console.error('Error in scheduler ticker run:', error);
  }
}

// --- Worker Recovery ---------------------------------------------------
// Workers send a heartbeat every 10s (see src/worker/index.js). If a worker
// has gone this long without a heartbeat, we presume its process crashed or
// was killed without running its SIGTERM/SIGINT graceful-shutdown handler,
// so any job it still holds as RUNNING would otherwise be stuck forever.
const STALE_WORKER_MS = 30000;

async function reapStaleWorkers() {
  try {
    const threshold = new Date(Date.now() - STALE_WORKER_MS);

    const staleWorkers = await prisma.worker.findMany({
      where: {
        status: 'ALIVE',
        OR: [
          { lastHeartbeatAt: { lt: threshold } },
          { lastHeartbeatAt: null, createdAt: { lt: threshold } }
        ]
      }
    });

    if (staleWorkers.length === 0) {
      return;
    }

    for (const worker of staleWorkers) {
      console.log(`Worker ID ${worker.id} (${worker.hostname || 'unknown host'}) missed its heartbeat deadline. Marking DEAD and recovering its jobs.`);

      await prisma.worker.update({
        where: { id: worker.id },
        data: { status: 'DEAD' }
      });

      const orphanedJobs = await prisma.job.findMany({
        where: { claimedBy: worker.id, status: 'RUNNING' }
      });

      for (const job of orphanedJobs) {
        try {
          await prisma.$transaction([
            prisma.job.update({
              where: { id: job.id },
              data: {
                status: 'QUEUED',
                claimedBy: null,
                claimedAt: null,
                runAt: new Date()
              }
            }),
            prisma.jobExecution.updateMany({
              where: { jobId: job.id, workerId: worker.id, status: 'RUNNING' },
              data: {
                status: 'ABORTED',
                finishedAt: new Date(),
                error: 'Worker missed its heartbeat deadline and was presumed crashed; job requeued by the scheduler.'
              }
            })
          ]);
          console.log(`Recovered Job ID ${job.id} from dead Worker ID ${worker.id} back to QUEUED.`);
        } catch (error) {
          console.error(`Error recovering Job ID ${job.id} from Worker ID ${worker.id}:`, error);
        }
      }
    }
  } catch (error) {
    console.error('Error reaping stale workers:', error);
  }
}

async function runCycle() {
  await tick();
  await reapStaleWorkers();
}

function start() {
  console.log('Scheduler Ticker process started.');
  runCycle();
  setInterval(runCycle, 30000);
}

start();
