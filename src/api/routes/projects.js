const express = require('express');
const { createProject, listProjects, getProject } = require('../controllers/projects');
const { createQueue, listQueues } = require('../controllers/queues');

const router = express.Router();

router.post('/', createProject);
router.get('/', listProjects);
router.get('/:id', getProject);

// Nested queues endpoints
router.post('/:projectId/queues', createQueue);
router.get('/:projectId/queues', listQueues);

module.exports = router;
