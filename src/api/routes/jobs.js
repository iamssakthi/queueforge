const express = require('express');
const { submitJob, listJobs, getJob, retryJob } = require('../controllers/jobs');

const router = express.Router();

router.post('/queues/:queueId/jobs', submitJob);
router.get('/queues/:queueId/jobs', listJobs);
router.get('/jobs/:id', getJob);
router.post('/jobs/:id/retry', retryJob);

module.exports = router;
