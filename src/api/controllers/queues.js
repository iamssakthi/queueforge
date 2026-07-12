const prisma = require('../../lib/prisma');

async function createQueue(req, res) {
  const projectId = parseInt(req.params.projectId, 10);
  const { name, priorityDefault, concurrencyLimit, retryPolicy, isPaused } = req.body;

  if (isNaN(projectId)) {
    return res.status(400).json({ error: 'Invalid project ID' });
  }
  if (!name) {
    return res.status(400).json({ error: 'Queue name is required' });
  }

  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    if (project.ownerId !== req.userId) {
      return res.status(403).json({ error: 'Forbidden: You do not own this project' });
    }

    const queue = await prisma.queue.create({
      data: {
        projectId,
        name,
        priorityDefault: priorityDefault !== undefined ? parseInt(priorityDefault, 10) : undefined,
        concurrencyLimit: concurrencyLimit !== undefined ? parseInt(concurrencyLimit, 10) : undefined,
        retryPolicy: retryPolicy !== undefined ? retryPolicy : undefined,
        isPaused: isPaused !== undefined ? Boolean(isPaused) : undefined
      }
    });

    return res.status(201).json(queue);
  } catch (error) {
    console.error('Create queue error:', error);
    return res.status(500).json({ error: 'Internal server error creating queue' });
  }
}

async function listQueues(req, res) {
  const projectId = parseInt(req.params.projectId, 10);
  if (isNaN(projectId)) {
    return res.status(400).json({ error: 'Invalid project ID' });
  }

  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    if (project.ownerId !== req.userId) {
      return res.status(403).json({ error: 'Forbidden: You do not own this project' });
    }

    const queues = await prisma.queue.findMany({
      where: { projectId }
    });

    return res.status(200).json(queues);
  } catch (error) {
    console.error('List queues error:', error);
    return res.status(500).json({ error: 'Internal server error listing queues' });
  }
}

async function updateQueue(req, res) {
  const id = parseInt(req.params.id, 10);
  const { priorityDefault, concurrencyLimit, retryPolicy, isPaused } = req.body;

  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid queue ID' });
  }

  try {
    const queue = await prisma.queue.findUnique({
      where: { id },
      include: { project: true }
    });

    if (!queue) {
      return res.status(404).json({ error: 'Queue not found' });
    }
    if (queue.project.ownerId !== req.userId) {
      return res.status(403).json({ error: 'Forbidden: You do not own this queue' });
    }

    const updatedData = {};
    if (priorityDefault !== undefined) updatedData.priorityDefault = parseInt(priorityDefault, 10);
    if (concurrencyLimit !== undefined) updatedData.concurrencyLimit = parseInt(concurrencyLimit, 10);
    if (retryPolicy !== undefined) updatedData.retryPolicy = retryPolicy;
    if (isPaused !== undefined) updatedData.isPaused = Boolean(isPaused);

    const updatedQueue = await prisma.queue.update({
      where: { id },
      data: updatedData
    });

    delete updatedQueue.project;

    return res.status(200).json(updatedQueue);
  } catch (error) {
    console.error('Update queue error:', error);
    return res.status(500).json({ error: 'Internal server error updating queue' });
  }
}

async function getQueueStats(req, res) {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid queue ID' });
  }

  try {
    const queue = await prisma.queue.findUnique({
      where: { id },
      include: { project: true }
    });

    if (!queue) {
      return res.status(404).json({ error: 'Queue not found' });
    }
    if (queue.project.ownerId !== req.userId) {
      return res.status(403).json({ error: 'Forbidden: You do not own this queue' });
    }

    const groupStats = await prisma.job.groupBy({
      by: ['status'],
      where: { queueId: id },
      _count: {
        id: true
      }
    });

    const stats = {
      QUEUED: 0,
      RUNNING: 0,
      COMPLETED: 0,
      FAILED: 0,
      DEAD: 0
    };

    groupStats.forEach(item => {
      stats[item.status] = item._count.id;
    });

    const queueData = { ...queue };
    delete queueData.project;

    return res.status(200).json({
      queue: queueData,
      stats
    });
  } catch (error) {
    console.error('Get queue stats error:', error);
    return res.status(500).json({ error: 'Internal server error retrieving queue stats' });
  }
}

module.exports = {
  createQueue,
  listQueues,
  updateQueue,
  getQueueStats
};
