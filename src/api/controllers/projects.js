const prisma = require('../../lib/prisma');

async function createProject(req, res) {
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Project name is required' });
  }

  try {
    const project = await prisma.project.create({
      data: {
        name,
        ownerId: req.userId
      }
    });
    return res.status(201).json(project);
  } catch (error) {
    console.error('Create project error:', error);
    return res.status(500).json({ error: 'Internal server error creating project' });
  }
}

async function listProjects(req, res) {
  try {
    const projects = await prisma.project.findMany({
      where: {
        ownerId: req.userId
      }
    });
    return res.status(200).json(projects);
  } catch (error) {
    console.error('List projects error:', error);
    return res.status(500).json({ error: 'Internal server error listing projects' });
  }
}

async function getProject(req, res) {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    return res.status(400).json({ error: 'Invalid project ID' });
  }

  try {
    const project = await prisma.project.findUnique({
      where: { id }
    });

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    if (project.ownerId !== req.userId) {
      return res.status(403).json({ error: 'Forbidden: You do not own this project' });
    }

    return res.status(200).json(project);
  } catch (error) {
    console.error('Get project error:', error);
    return res.status(500).json({ error: 'Internal server error retrieving project' });
  }
}

module.exports = {
  createProject,
  listProjects,
  getProject
};
