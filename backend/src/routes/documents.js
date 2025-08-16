const express = require('express');
const multer = require('multer');
const { body, validationResult } = require('express-validator');
const { PrismaClient } = require('@prisma/client');
const { uploadToS3, deleteFromS3 } = require('../services/s3Service');
const { processDocument } = require('../services/documentService');
const { checkRole } = require('../middleware/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    // Allow only specific file types
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/jpg',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, images, and Word documents are allowed.'), false);
    }
  }
});

// Upload document
router.post('/upload', 
  upload.single('document'),
  [
    body('applicationId').isUUID().notEmpty(),
    body('documentType').isIn(['BUSINESS_LICENSE', 'TAX_CERTIFICATE', 'IDENTITY_DOCUMENT', 'BANK_STATEMENT', 'FINANCIAL_STATEMENT', 'INSURANCE_CERTIFICATE', 'OTHER']),
    body('expiresAt').optional().isISO8601()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const { applicationId, documentType, expiresAt } = req.body;
      const userId = req.user.id;

      // Verify application exists and belongs to user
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

      // Generate unique filename
      const fileExtension = req.file.originalname.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExtension}`;

      // Upload to S3
      const uploadResult = await uploadToS3(req.file.buffer, fileName, req.file.mimetype);

      // Create document record
      const document = await prisma.document.create({
        data: {
          applicationId,
          uploadedBy: userId,
          documentType,
          fileName,
          originalFileName: req.file.originalname,
          fileSize: req.file.size,
          mimeType: req.file.mimetype,
          fileUrl: uploadResult.Location,
          expiresAt: expiresAt ? new Date(expiresAt) : null
        }
      });

      // Process document for verification
      await processDocument(document.id);

      res.status(201).json({
        message: 'Document uploaded successfully',
        document: {
          id: document.id,
          fileName: document.fileName,
          documentType: document.documentType,
          status: document.status,
          uploadedAt: document.createdAt
        }
      });

    } catch (error) {
      console.error('Document upload error:', error);
      res.status(500).json({ error: 'Failed to upload document' });
    }
  }
);

// Get documents for an application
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

    const documents = await prisma.document.findMany({
      where: { applicationId },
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
    });

    res.json({ documents });

  } catch (error) {
    console.error('Get documents error:', error);
    res.status(500).json({ error: 'Failed to retrieve documents' });
  }
});

// Get document by ID
router.get('/:documentId', async (req, res) => {
  try {
    const { documentId } = req.params;
    const userId = req.user.id;

    const document = await prisma.document.findFirst({
      where: {
        id: documentId,
        application: {
          merchant: {
            userId: userId
          }
        }
      },
      include: {
        application: {
          include: {
            merchant: {
              select: {
                businessName: true
              }
            }
          }
        },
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
      }
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    res.json({ document });

  } catch (error) {
    console.error('Get document error:', error);
    res.status(500).json({ error: 'Failed to retrieve document' });
  }
});

// Delete document
router.delete('/:documentId', async (req, res) => {
  try {
    const { documentId } = req.params;
    const userId = req.user.id;

    const document = await prisma.document.findFirst({
      where: {
        id: documentId,
        application: {
          merchant: {
            userId: userId
          }
        }
      }
    });

    if (!document) {
      return res.status(404).json({ error: 'Document not found' });
    }

    // Delete from S3
    await deleteFromS3(document.fileName);

    // Delete from database
    await prisma.document.delete({
      where: { id: documentId }
    });

    res.json({ message: 'Document deleted successfully' });

  } catch (error) {
    console.error('Delete document error:', error);
    res.status(500).json({ error: 'Failed to delete document' });
  }
});

// Admin/Verifier: Update document status
router.patch('/:documentId/status',
  checkRole(['ADMIN', 'VERIFIER']),
  [
    body('status').isIn(['PENDING', 'VERIFIED', 'REJECTED', 'EXPIRED']),
    body('verificationNotes').optional().isString().trim()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { documentId } = req.params;
      const { status, verificationNotes } = req.body;
      const verifierId = req.user.id;

      const document = await prisma.document.findUnique({
        where: { id: documentId }
      });

      if (!document) {
        return res.status(404).json({ error: 'Document not found' });
      }

      const updatedDocument = await prisma.document.update({
        where: { id: documentId },
        data: {
          status,
          verificationNotes,
          verifiedBy: verifierId,
          verifiedAt: status === 'VERIFIED' ? new Date() : null
        }
      });

      res.json({
        message: 'Document status updated successfully',
        document: updatedDocument
      });

    } catch (error) {
      console.error('Update document status error:', error);
      res.status(500).json({ error: 'Failed to update document status' });
    }
  }
);

// Get document statistics
router.get('/stats/overview', checkRole(['ADMIN', 'VERIFIER']), async (req, res) => {
  try {
    const stats = await prisma.document.groupBy({
      by: ['status'],
      _count: {
        status: true
      }
    });

    const totalDocuments = await prisma.document.count();
    const pendingVerification = await prisma.document.count({
      where: { status: 'PENDING' }
    });

    res.json({
      totalDocuments,
      pendingVerification,
      statusBreakdown: stats
    });

  } catch (error) {
    console.error('Get document stats error:', error);
    res.status(500).json({ error: 'Failed to retrieve document statistics' });
  }
});

module.exports = router;
