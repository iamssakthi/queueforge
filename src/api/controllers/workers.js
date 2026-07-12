const prisma = require('../../lib/prisma');

// Workers send a heartbeat every 10s (see src/worker/index.js). If a worker misses
// three consecutive heartbeats we treat it as STALE for monitoring purposes, even
// though its DB row may still say status = 'ALIVE' until the scheduler's reaper
// (src/scheduler/ticker.js) formally marks it DEAD and recovers its jobs.
const HEARTBEAT_STALE_MS = 30000;

function computeEffectiveStatus(worker) {
  if (worker.status === 'DEAD') return 'DEAD';
  if (!worker.lastHeartbeatAt) return 'UNKNOWN';
  const age = Date.now() - new Date(worker.lastHeartbeatAt).getTime();
  if (age > HEARTBEAT_STALE_MS) return 'STALE';
  return 'ALIVE';
}

async function listWorkers(req, res) {
  try {
    const workers = await prisma.worker.findMany({
      orderBy: { createdAt: 'desc' }
    });

    const activeCounts = await prisma.job.groupBy({
      by: ['claimedBy'],
      where: { status: 'RUNNING', claimedBy: { not: null } },
      _count: { id: true }
    });
    const activeCountMap = {};
    activeCounts.forEach((c) => {
      activeCountMap[c.claimedBy] = c._count.id;
    });

    const completedCounts = await prisma.jobExecution.groupBy({
      by: ['workerId'],
      where: { status: 'COMPLETED', workerId: { not: null } },
      _count: { id: true }
    });
    const completedCountMap = {};
    completedCounts.forEach((c) => {
      completedCountMap[c.workerId] = c._count.id;
    });

    const result = workers.map((w) => ({
      id: w.id,
      hostname: w.hostname,
      status: w.status,
      effectiveStatus: computeEffectiveStatus(w),
      lastHeartbeatAt: w.lastHeartbeatAt,
      createdAt: w.createdAt,
      activeJobs: activeCountMap[w.id] || 0,
      completedJobs: completedCountMap[w.id] || 0
    }));

    return res.status(200).json(result);
  } catch (error) {
    console.error('List workers error:', error);
    return res.status(500).json({ error: 'Internal server error listing workers' });
  }
}

async function getWorker(req, res) {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid worker ID' });
  }

  try {
    const worker = await prisma.worker.findUnique({ where: { id } });

    if (!worker) {
      return res.status(404).json({ error: 'Worker not found' });
    }

    const [heartbeats, executions, activeJobs, activeJobsCount] = await Promise.all([
      prisma.workerHeartbeat.findMany({
        where: { workerId: id },
        orderBy: { reportedAt: 'desc' },
        take: 20
      }),
      prisma.jobExecution.findMany({
        where: { workerId: id },
        orderBy: { id: 'desc' },
        take: 20,
        include: {
          job: { select: { id: true, type: true, status: true } }
        }
      }),
      prisma.job.findMany({
        where: { claimedBy: id, status: 'RUNNING' },
        select: { id: true, type: true, status: true, claimedAt: true, queueId: true }
      }),
      prisma.job.count({ where: { claimedBy: id, status: 'RUNNING' } })
    ]);

    return res.status(200).json({
      worker: {
        id: worker.id,
        hostname: worker.hostname,
        status: worker.status,
        effectiveStatus: computeEffectiveStatus(worker),
        lastHeartbeatAt: worker.lastHeartbeatAt,
        createdAt: worker.createdAt
      },
      activeJobs,
      activeJobsCount,
      recentHeartbeats: heartbeats,
      recentExecutions: executions
    });
  } catch (error) {
    console.error('Get worker error:', error);
    return res.status(500).json({ error: 'Internal server error retrieving worker' });
  }
}

async function getWorkerStats(req, res) {
  try {
    const workers = await prisma.worker.findMany();

    const stats = { total: workers.length, alive: 0, stale: 0, dead: 0, unknown: 0 };
    workers.forEach((w) => {
      const status = computeEffectiveStatus(w);
      if (status === 'ALIVE') stats.alive += 1;
      else if (status === 'STALE') stats.stale += 1;
      else if (status === 'DEAD') stats.dead += 1;
      else stats.unknown += 1;
    });

    const runningJobs = await prisma.job.count({ where: { status: 'RUNNING' } });
    stats.runningJobs = runningJobs;

    return res.status(200).json(stats);
  } catch (error) {
    console.error('Worker stats error:', error);
    return res.status(500).json({ error: 'Internal server error retrieving worker stats' });
  }
}

module.exports = {
  listWorkers,
  getWorker,
  getWorkerStats
};
