const express = require('express');
const { body, validationResult } = require('express-validator');
const { PrismaClient } = require('@prisma/client');
const { checkRole } = require('../middleware/auth');
const { sendNotification } = require('../services/notificationService');

const router = express.Router();
const prisma = new PrismaClient();

// Get workflow steps for an application
router.get('/application/:applicationId', async (req, res) => {
  try {
    const { applicationId } = req.params;
    const userId = req.user.id;

    // Verify access to application
    const application = await prisma.application.findFirst({
      where: {
        id: applicationId,
        merchant: {
          userId: userId
        }
      }
    });

    if (!application) {
      return res.status(404).json({ error: 'Application not found' });
    }

    const workflowSteps = await prisma.workflowStep.findMany({
      where: { applicationId },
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
    });

    res.json({ workflowSteps });

  } catch (error) {
    console.error('Get workflow steps error:', error);
    res.status(500).json({ error: 'Failed to retrieve workflow steps' });
  }
});

// Create workflow steps for a new application
router.post('/application/:applicationId/steps', 
  checkRole(['ADMIN']),
  async (req, res) => {
    try {
      const { applicationId } = req.params;

      // Check if application exists
      const application = await prisma.application.findUnique({
        where: { id: applicationId }
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      // Define default workflow steps
      const defaultSteps = [
        {
          stepNumber: 1,
          stepType: 'DOCUMENT_UPLOAD',
          title: 'Business Information',
          description: 'Upload business registration and license documents',
          isRequired: true
        },
        {
          stepNumber: 2,
          stepType: 'DOCUMENT_UPLOAD',
          title: 'Financial Documents',
          description: 'Upload financial statements and bank documents',
          isRequired: true
        },
        {
          stepNumber: 3,
          stepType: 'VERIFICATION',
          title: 'Document Verification',
          description: 'Documents are being verified by our team',
          isRequired: true
        },
        {
          stepNumber: 4,
          stepType: 'VERIFICATION',
          title: 'Business Verification',
          description: 'Business information is being verified',
          isRequired: true
        },
        {
          stepNumber: 5,
          stepType: 'APPROVAL',
          title: 'Final Review',
          description: 'Application is under final review',
          isRequired: true
        },
        {
          stepNumber: 6,
          stepType: 'NOTIFICATION',
          title: 'Onboarding Complete',
          description: 'Merchant onboarding process completed',
          isRequired: true
        }
      ];

      // Create workflow steps
      const createdSteps = await Promise.all(
        defaultSteps.map(step =>
          prisma.workflowStep.create({
            data: {
              ...step,
              applicationId
            }
          })
        )
      );

      res.status(201).json({
        message: 'Workflow steps created successfully',
        steps: createdSteps
      });

    } catch (error) {
      console.error('Create workflow steps error:', error);
      res.status(500).json({ error: 'Failed to create workflow steps' });
    }
  }
);

// Complete a workflow step
router.patch('/step/:stepId/complete',
  [
    body('notes').optional().isString().trim(),
    body('action').isString().trim()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { stepId } = req.params;
      const { notes, action } = req.body;
      const userId = req.user.id;

      // Get the workflow step
      const workflowStep = await prisma.workflowStep.findUnique({
        where: { id: stepId },
        include: {
          application: {
            include: {
              merchant: {
                select: {
                  userId: true,
                  businessName: true
                }
              }
            }
          }
        }
      });

      if (!workflowStep) {
        return res.status(404).json({ error: 'Workflow step not found' });
      }

      // Check if user has access to this application
      if (workflowStep.application.merchant.userId !== userId && 
          !['ADMIN', 'VERIFIER', 'APPROVER'].includes(req.user.role)) {
        return res.status(403).json({ error: 'Access denied' });
      }

      // Update workflow step
      const updatedStep = await prisma.workflowStep.update({
        where: { id: stepId },
        data: {
          isCompleted: true,
          completedAt: new Date()
        }
      });

      // Record the action
      await prisma.workflowAction.create({
        data: {
          workflowStepId: stepId,
          userId,
          action,
          details: notes
        }
      });

      // Check if all steps are completed
      const allSteps = await prisma.workflowStep.findMany({
        where: { applicationId: workflowStep.applicationId }
      });

      const completedSteps = allSteps.filter(step => step.isCompleted).length;
      const totalSteps = allSteps.length;

      // Update application status
      let newStatus = workflowStep.application.status;
      if (completedSteps === totalSteps) {
        newStatus = 'VERIFICATION_COMPLETED';
      } else if (completedSteps >= 3) {
        newStatus = 'VERIFICATION_IN_PROGRESS';
      }

      if (newStatus !== workflowStep.application.status) {
        await prisma.application.update({
          where: { id: workflowStep.applicationId },
          data: { status: newStatus }
        });
      }

      // Send notification to merchant
      await sendNotification({
        userId: workflowStep.application.merchant.userId,
        title: 'Workflow Step Completed',
        message: `Step "${workflowStep.title}" has been completed.`,
        type: 'WORKFLOW_UPDATE'
      });

      res.json({
        message: 'Workflow step completed successfully',
        step: updatedStep,
        applicationStatus: newStatus,
        progress: {
          completed: completedSteps,
          total: totalSteps,
          percentage: Math.round((completedSteps / totalSteps) * 100)
        }
      });

    } catch (error) {
      console.error('Complete workflow step error:', error);
      res.status(500).json({ error: 'Failed to complete workflow step' });
    }
  }
);

// Move application to next step
router.post('/application/:applicationId/next-step',
  checkRole(['ADMIN', 'VERIFIER', 'APPROVER']),
  async (req, res) => {
    try {
      const { applicationId } = req.params;
      const { notes, action } = req.body;
      const userId = req.user.id;

      // Get current application
      const application = await prisma.application.findUnique({
        where: { id: applicationId },
        include: {
          workflowSteps: {
            orderBy: { stepNumber: 'asc' }
          }
        }
      });

      if (!application) {
        return res.status(404).json({ error: 'Application not found' });
      }

      // Find current step
      const currentStep = application.workflowSteps.find(step => 
        step.stepNumber === application.currentStep
      );

      if (!currentStep) {
        return res.status(400).json({ error: 'Current workflow step not found' });
      }

      // Complete current step
      await prisma.workflowStep.update({
        where: { id: currentStep.id },
        data: {
          isCompleted: true,
          completedAt: new Date()
        }
      });

      // Record action
      await prisma.workflowAction.create({
        data: {
          workflowStepId: currentStep.id,
          userId,
          action: action || 'STEP_COMPLETED',
          details: notes
        }
      });

      // Move to next step
      const nextStepNumber = application.currentStep + 1;
      const nextStep = application.workflowSteps.find(step => 
        step.stepNumber === nextStepNumber
      );

      if (nextStep) {
        await prisma.application.update({
          where: { id: applicationId },
          data: { currentStep: nextStepNumber }
        });

        // Send notification
        await sendNotification({
          userId: application.merchantId,
          title: 'Application Progress',
          message: `Your application has moved to step ${nextStepNumber}: ${nextStep.title}`,
          type: 'WORKFLOW_UPDATE'
        });

        res.json({
          message: 'Application moved to next step successfully',
          currentStep: nextStepNumber,
          nextStep: nextStep
        });
      } else {
        // All steps completed
        await prisma.application.update({
          where: { id: applicationId },
          data: { 
            currentStep: nextStepNumber,
            status: 'VERIFICATION_COMPLETED'
          }
        });

        res.json({
          message: 'All workflow steps completed',
          status: 'VERIFICATION_COMPLETED'
        });
      }

    } catch (error) {
      console.error('Move to next step error:', error);
      res.status(500).json({ error: 'Failed to move application to next step' });
    }
  }
);

// Get workflow statistics
router.get('/stats/overview', checkRole(['ADMIN', 'VERIFIER']), async (req, res) => {
  try {
    const totalApplications = await prisma.application.count();
    const applicationsInProgress = await prisma.application.count({
      where: {
        status: {
          in: ['UNDER_REVIEW', 'VERIFICATION_IN_PROGRESS']
        }
      }
    });

    const completedApplications = await prisma.application.count({
      where: {
        status: 'VERIFICATION_COMPLETED'
      }
    });

    const workflowSteps = await prisma.workflowStep.groupBy({
      by: ['isCompleted'],
      _count: {
        isCompleted: true
      }
    });

    const completedSteps = workflowSteps.find(s => s.isCompleted)?._count?.isCompleted || 0;
    const pendingSteps = workflowSteps.find(s => !s.isCompleted)?._count?.isCompleted || 0;

    res.json({
      totalApplications,
      applicationsInProgress,
      completedApplications,
      workflowProgress: {
        completedSteps,
        pendingSteps,
        totalSteps: completedSteps + pendingSteps,
        completionRate: totalApplications > 0 ? Math.round((completedApplications / totalApplications) * 100) : 0
      }
    });

  } catch (error) {
    console.error('Get workflow stats error:', error);
    res.status(500).json({ error: 'Failed to retrieve workflow statistics' });
  }
});

// Get workflow actions for an application
router.get('/application/:applicationId/actions', async (req, res) => {
  try {
    const { applicationId } = req.params;
    const userId = req.user.id;

    // Verify access
    const application = await prisma.application.findFirst({
      where: {
        id: applicationId,
        merchant: {
          userId: userId
        }
      }
    });

    if (!application && !['ADMIN', 'VERIFIER', 'APPROVER'].includes(req.user.role)) {
      return res.status(404).json({ error: 'Application not found' });
    }

    const actions = await prisma.workflowAction.findMany({
      where: {
        workflowStep: {
          applicationId
        }
      },
      include: {
        user: {
          select: {
            firstName: true,
            lastName: true,
            role: true
          }
        },
        workflowStep: {
          select: {
            title: true,
            stepNumber: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ actions });

  } catch (error) {
    console.error('Get workflow actions error:', error);
    res.status(500).json({ error: 'Failed to retrieve workflow actions' });
  }
});

module.exports = router;
