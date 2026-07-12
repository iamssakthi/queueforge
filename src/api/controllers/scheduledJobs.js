const parser = require('cron-parser');
const prisma = require('../../lib/prisma');

async function createScheduledJob(req, res) {
  const queueId = parseInt(req.params.queueId, 10);
  const { cronExpr, payloadTemplate } = req.body;

  if (isNaN(queueId)) {
    return res.status(400).json({ error: 'Invalid queue ID' });
  }
  if (!cronExpr) {
    return res.status(400).json({ error: 'Cron expression is required' });
  }

  let nextRunAt;
  try {
    const parseFn = parser.parseExpression || parser.CronExpressionParser.parse;
    const interval = parseFn(cronExpr);
    nextRunAt = interval.next().toDate();
  } catch (error) {
    return res.status(400).json({ error: 'Invalid cron expression: ' + error.message });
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

    const scheduledJob = await prisma.scheduledJob.create({
      data: {
        queueId,
        cronExpr,
        payloadTemplate: payloadTemplate || null,
        nextRunAt,
        isActive: true
      }
    });

    return res.status(201).json(scheduledJob);
  } catch (error) {
    console.error('Create scheduled job error:', error);
    return res.status(500).json({ error: 'Internal server error creating scheduled job' });
  }
}

async function listScheduledJobs(req, res) {
  const queueId = parseInt(req.params.queueId, 10);
  if (isNaN(queueId)) {
    return res.status(400).json({ error: 'Invalid queue ID' });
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

    const scheduledJobs = await prisma.scheduledJob.findMany({
      where: { queueId }
    });

    return res.status(200).json(scheduledJobs);
  } catch (error) {
    console.error('List scheduled jobs error:', error);
    return res.status(500).json({ error: 'Internal server error listing scheduled jobs' });
  }
}

module.exports = {
  createScheduledJob,
  listScheduledJobs
};
