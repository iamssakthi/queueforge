const express = require('express');
const { createScheduledJob, listScheduledJobs } = require('../controllers/scheduledJobs');

const router = express.Router();

router.post('/queues/:queueId/scheduled-jobs', createScheduledJob);
router.get('/queues/:queueId/scheduled-jobs', listScheduledJobs);

module.exports = router;
