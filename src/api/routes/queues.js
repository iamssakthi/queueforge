const express = require('express');
const { updateQueue, getQueueStats } = require('../controllers/queues');

const router = express.Router();

router.patch('/:id', updateQueue);
router.get('/:id', getQueueStats);

module.exports = router;
