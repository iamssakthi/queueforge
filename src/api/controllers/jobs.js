const prisma = require('../../lib/prisma');

async function submitJob(req, res) {
  const queueId = parseInt(req.params.queueId, 10);
  const { type, payload, priority, runAt } = req.body;

  if (isNaN(queueId)) {
    return res.status(400).json({ error: 'Invalid queue ID' });
  }
  if (!type) {
    return res.status(400).json({ error: 'Job type is required' });
  }

  try {
    const queue = await prisma.queue.findUnique({
      where: { id: queueId },
      include: { project: true }
    });

    if (!queue) {
      return res.status(404).json({ error: 'Queue not found' });
    }
    if (queue.project.ownerId !== req.userId) {
      return res.status(403).json({ error: 'Forbidden: You do not own this queue' });
    }

    const jobPriority = priority !== undefined ? parseInt(priority, 10) : queue.priorityDefault;
    const jobRunAt = runAt ? new Date(runAt) : new Date();

    const job = await prisma.job.create({
      data: {
        queueId,
        type,
        payload: payload || null,
        priority: jobPriority,
        runAt: jobRunAt,
        status: 'QUEUED'
      }
    });

    return res.status(201).json(job);
  } catch (error) {
    console.error('Submit job error:', error);
    return res.status(500).json({ error: 'Internal server error submitting job' });
  }
}

async function listJobs(req, res) {
  const queueId = parseInt(req.params.queueId, 10);
  const { status, page = 1, limit = 10 } = req.query;

  if (isNaN(queueId)) {
    return res.status(400).json({ error: 'Invalid queue ID' });
  }

  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);

  try {
    const queue = await prisma.queue.findUnique({
      where: { id: queueId },
      include: { project: true }
    });

    if (!queue) {
      return res.status(404).json({ error: 'Queue not found' });
    }
    if (queue.project.ownerId !== req.userId) {
      return res.status(403).json({ error: 'Forbidden: You do not own this queue' });
    }

    const whereClause = { queueId };
    if (status) {
      whereClause.status = status;
    }

    const total = await prisma.job.count({ where: whereClause });
    const jobs = await prisma.job.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      skip: (pageNum - 1) * limitNum,
      take: limitNum
    });

    return res.status(200).json({
      jobs,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('List jobs error:', error);
    return res.status(500).json({ error: 'Internal server error listing jobs' });
  }
}

async function getJob(req, res) {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid job ID' });
  }

  try {
    const job = await prisma.job.findUnique({
      where: { id },
      include: {
        queue: {
          include: { project: true }
        },
        executions: {
          orderBy: { id: 'asc' }
        }
      }
    });

    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    if (job.queue.project.ownerId !== req.userId) {
      return res.status(403).json({ error: 'Forbidden: You do not own this job' });
    }

    const jobData = { ...job };
    delete jobData.queue;

    return res.status(200).json(jobData);
  } catch (error) {
    console.error('Get job error:', error);
    return res.status(500).json({ error: 'Internal server error retrieving job' });
  }
}

async function retryJob(req, res) {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid job ID' });
  }

  try {
    const job = await prisma.job.findUnique({
      where: { id },
      include: {
        queue: {
          include: { project: true }
        }
      }
    });

    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }
    if (job.queue.project.ownerId !== req.userId) {
      return res.status(403).json({ error: 'Forbidden: You do not own this job' });
    }
    if (job.status !== 'DEAD') {
      return res.status(400).json({ error: 'Only DEAD jobs can be retried' });
    }

    const updatedJob = await prisma.job.update({
      where: { id },
      data: {
        status: 'QUEUED',
        attempts: 0,
        runAt: new Date(),
        claimedBy: null,
        claimedAt: null
      }
    });

    await prisma.deadLetterJob.deleteMany({
      where: { jobId: id }
    });

    return res.status(200).json({ message: 'Job rescheduled successfully', job: updatedJob });
  } catch (error) {
    console.error('Retry job error:', error);
    return res.status(500).json({ error: 'Internal server error retrying job' });
  }
}

module.exports = {
  submitJob,
  listJobs,
  getJob,
  retryJob
};
