const express = require('express');
const { body, validationResult, query } = require('express-validator');
const { PrismaClient } = require('@prisma/client');
const { checkRole } = require('../middleware/auth');
const { sendNotification } = require('../services/notificationService');

const router = express.Router();
const prisma = new PrismaClient();

// Middleware to ensure admin access
router.use(checkRole(['ADMIN']));

// Get dashboard overview statistics
router.get('/dashboard/overview', async (req, res) => {
  try {
    // Application statistics
    const totalApplications = await prisma.application.count();
    const pendingApplications = await prisma.application.count({
      where: { status: 'SUBMITTED' }
    });
    const underReviewApplications = await prisma.application.count({
      where: { status: 'UNDER_REVIEW' }
    });
    const completedApplications = await prisma.application.count({
      where: { status: 'VERIFICATION_COMPLETED' }
    });

    // User statistics
    const totalUsers = await prisma.user.count();
    const activeUsers = await prisma.user.count({
      where: { isActive: true }
    });
    const newUsersThisMonth = await prisma.user.count({
      where: {
        createdAt: {
          gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
        }
      }
    });

    // Document statistics
    const totalDocuments = await prisma.document.count();
    const pendingDocuments = await prisma.document.count({
      where: { status: 'PENDING' }
    });
    const verifiedDocuments = await prisma.document.count({
      where: { status: 'VERIFIED' }
    });

    // Recent activity
    const recentApplications = await prisma.application.findMany({
      take: 5,
      include: {
        merchant: {
          select: {
            businessName: true,
            businessType: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    const recentVerifications = await prisma.verification.findMany({
      take: 5,
      include: {
        verifier: {
          select: {
            firstName: true,
            lastName: true
          }
        },
        application: {
          include: {
            merchant: {
              select: {
                businessName: true
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      overview: {
        applications: {
          total: totalApplications,
          pending: pendingApplications,
          underReview: underReviewApplications,
          completed: completedApplications
        },
        users: {
          total: totalUsers,
          active: activeUsers,
          newThisMonth: newUsersThisMonth
        },
        documents: {
          total: totalDocuments,
          pending: pendingDocuments,
          verified: verifiedDocuments
        }
      },
      recentActivity: {
        applications: recentApplications,
        verifications: recentVerifications
      }
    });

  } catch (error) {
    console.error('Dashboard overview error:', error);
    res.status(500).json({ error: 'Failed to retrieve dashboard overview' });
  }
});

// Get all applications with filtering and pagination
router.get('/applications', [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('status').optional().isIn(['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'VERIFICATION_IN_PROGRESS', 'VERIFICATION_COMPLETED', 'APPROVED', 'REJECTED', 'ONBOARDED']),
  query('search').optional().isString().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const { status, search } = req.query;

    // Build where clause
    const where = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        {
          merchant: {
            businessName: { contains: search, mode: 'insensitive' }
          }
        },
        {
          merchant: {
            businessType: { contains: search, mode: 'insensitive' }
          }
        }
      ];
    }

    // Get applications with pagination
    const applications = await prisma.application.findMany({
      where,
      include: {
        merchant: {
          select: {
            businessName: true,
            businessType: true,
            businessCity: true,
            businessState: true,
            createdAt: true
          }
        },
        documents: {
          select: {
            status: true
          }
        },
        workflowSteps: {
          select: {
            isCompleted: true
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip: offset,
      take: limit
    });

    // Get total count for pagination
    const total = await prisma.application.count({ where });
    const totalPages = Math.ceil(total / limit);

    res.json({
      applications,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems: total,
        itemsPerPage: limit,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });

  } catch (error) {
    console.error('Get applications error:', error);
    res.status(500).json({ error: 'Failed to retrieve applications' });
  }
});

// Get application details
router.get('/applications/:applicationId', async (req, res) => {
  try {
    const { applicationId } = req.params;

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        merchant: {
          include: {
            user: {
              select: {
                email: true,
                firstName: true,
                lastName: true,
                phone: true
              }
            }
          }
        },
        documents: {
          include: {
            uploadedByUser: {
              select: {
                firstName: true,
                lastName: true
              }
            },
            verifiedByUser: {
              select: {
                firstName: true,
                lastName: true
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        },
        workflowSteps: {
          include: {
            actions: {
              include: {
                user: {
                  select: {
                    firstName: true,
                    lastName: true,
                    role: true
                  }
                }
              },
              orderBy: { createdAt: 'desc' }
            }
          },
          orderBy: { stepNumber: 'asc' }
        },
        verifications: {
          include: {
            verifier: {
              select: {
                firstName: true,
                lastName: true
              }
            }
          },
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    res.json({ application });

  } catch (error) {
    console.error('Get application details error:', error);
    res.status(500).json({ error: 'Failed to retrieve application details' });
  }
});

// Update application status
router.patch('/applications/:applicationId/status', [
  body('status').isIn(['DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'VERIFICATION_IN_PROGRESS', 'VERIFICATION_COMPLETED', 'APPROVED', 'REJECTED', 'ONBOARDED']),
  body('notes').optional().isString().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { applicationId } = req.params;
    const { status, notes } = req.body;
    const adminId = req.user.id;

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        merchant: {
          select: {
            userId: true,
            businessName: true
          }
        }
      }
    });

    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    // Update application status
    const updatedApplication = await prisma.application.update({
      where: { id: applicationId },
      data: {
        status,
        notes: notes || application.notes
      }
    });

    // Send notification to merchant
    await sendNotification({
      userId: application.merchant.userId,
      title: 'Application Status Updated',
      message: `Your application status has been updated to: ${status}`,
      type: 'STATUS_UPDATE'
    });

    res.json({
      message: 'Application status updated successfully',
      application: updatedApplication
    });

  } catch (error) {
    console.error('Update application status error:', error);
    res.status(500).json({ error: 'Failed to update application status' });
  }
});

// Get all users with filtering
router.get('/users', [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('role').optional().isIn(['MERCHANT', 'ADMIN', 'VERIFIER', 'APPROVER']),
  query('search').optional().isString().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const { role, search } = req.query;

    // Build where clause
    const where = {};
    if (role) where.role = role;
    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } }
      ];
    }

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        isActive: true,
        emailVerified: true,
        createdAt: true,
        merchantProfile: {
          select: {
            businessName: true,
            businessType: true
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip: offset,
      take: limit
    });

    const total = await prisma.user.count({ where });
    const totalPages = Math.ceil(total / limit);

    res.json({
      users,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems: total,
        itemsPerPage: limit,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });

  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ error: 'Failed to retrieve users' });
  }
});

// Update user status
router.patch('/users/:userId/status', [
  body('isActive').isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { userId } = req.params;
    const { isActive } = req.body;

    const user = await prisma.user.findUnique({
      where: { id: userId }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { isActive }
    });

    res.json({
      message: 'User status updated successfully',
      user: updatedUser
    });

  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({ error: 'Failed to update user status' });
  }
});

// Get system configuration
router.get('/config', async (req, res) => {
  try {
    const configs = await prisma.systemConfig.findMany({
      where: { isActive: true },
      orderBy: { key: 'asc' }
    });

    res.json({ configs });

  } catch (error) {
    console.error('Get system config error:', error);
    res.status(500).json({ error: 'Failed to retrieve system configuration' });
  }
});

// Update system configuration
router.patch('/config/:key', [
  body('value').isString().trim(),
  body('description').optional().isString().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { key } = req.params;
    const { value, description } = req.body;

    const config = await prisma.systemConfig.findUnique({
      where: { key }
    });

    if (!config) {
      return res.status(404).json({ error: 'Configuration key not found' });
    }

    const updatedConfig = await prisma.systemConfig.update({
      where: { key },
      data: {
        value,
        description: description || config.description
      }
    });

    res.json({
      message: 'Configuration updated successfully',
      config: updatedConfig
    });

  } catch (error) {
    console.error('Update system config error:', error);
    res.status(500).json({ error: 'Failed to update system configuration' });
  }
});

// Get system logs/audit trail
router.get('/audit-logs', [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('action').optional().isString().trim(),
  query('userId').optional().isUUID()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const { action, userId } = req.query;

    // Build where clause for workflow actions
    const where = {};
    if (action) where.action = { contains: action, mode: 'insensitive' };
    if (userId) where.userId = userId;

    const auditLogs = await prisma.workflowAction.findMany({
      where,
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            role: true
          }
        },
        workflowStep: {
          include: {
            application: {
              include: {
                merchant: {
                  select: {
                    businessName: true
                  }
                }
              }
            }
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      skip: offset,
      take: limit
    });

    const total = await prisma.workflowAction.count({ where });
    const totalPages = Math.ceil(total / limit);

    res.json({
      auditLogs,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems: total,
        itemsPerPage: limit,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });

  } catch (error) {
    console.error('Get audit logs error:', error);
    res.status(500).json({ error: 'Failed to retrieve audit logs' });
  }
});

module.exports = router;
