const express = require('express');
const { listWorkers, getWorker, getWorkerStats } = require('../controllers/workers');

const router = express.Router();

// Order matters: /stats must be registered before the /:id catch-all
router.get('/stats', getWorkerStats);
router.get('/', listWorkers);
router.get('/:id', getWorker);

module.exports = router;
