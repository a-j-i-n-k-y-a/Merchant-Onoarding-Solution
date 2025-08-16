# Merchant Onboarding System API Documentation

## Overview

The Merchant Onboarding System provides a comprehensive REST API for managing merchant applications, document verification, and workflow management. This API is built with Node.js, Express, and Prisma ORM.

## Base URL

```
Development: http://localhost:3001
Production: https://api.merchantonboarding.com
```

## Authentication

All API endpoints (except authentication) require a valid JWT token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

## API Endpoints

### Authentication

#### POST /api/auth/login
Authenticate a user and receive a JWT token.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "user_id",
    "email": "user@example.com",
    "firstName": "John",
    "lastName": "Doe",
    "role": "MERCHANT"
  }
}
```

#### POST /api/auth/register
Register a new merchant user.

**Request Body:**
```json
{
  "email": "merchant@example.com",
  "password": "password123",
  "firstName": "John",
  "lastName": "Doe",
  "businessName": "Example Business",
  "businessType": "Retail",
  "industry": "E-commerce"
}
```

### Documents

#### POST /api/documents/upload
Upload a new document for verification.

**Request:**
- Method: `POST`
- Content-Type: `multipart/form-data`
- Body:
  - `document`: File (PDF, Image, Word)
  - `applicationId`: String (UUID)
  - `documentType`: String (enum)
  - `expiresAt`: String (ISO date, optional)

**Response:**
```json
{
  "message": "Document uploaded successfully",
  "document": {
    "id": "doc_id",
    "fileName": "filename.pdf",
    "documentType": "BUSINESS_LICENSE",
    "status": "PENDING",
    "uploadedAt": "2024-01-15T10:30:00Z"
  }
}
```

#### GET /api/documents/application/:applicationId
Get all documents for a specific application.

**Response:**
```json
{
  "documents": [
    {
      "id": "doc_id",
      "documentType": "BUSINESS_LICENSE",
      "fileName": "filename.pdf",
      "status": "VERIFIED",
      "uploadedAt": "2024-01-15T10:30:00Z",
      "verifiedAt": "2024-01-16T14:20:00Z"
    }
  ]
}
```

#### PATCH /api/documents/:documentId/status
Update document verification status (Admin/Verifier only).

**Request Body:**
```json
{
  "status": "VERIFIED",
  "verificationNotes": "Document verified successfully"
}
```

### Applications

#### GET /api/applications
Get user's applications with pagination.

**Query Parameters:**
- `page`: Number (default: 1)
- `limit`: Number (default: 20, max: 100)
- `status`: String (enum)
- `search`: String

**Response:**
```json
{
  "applications": [
    {
      "id": "app_id",
      "status": "UNDER_REVIEW",
      "currentStep": 3,
      "totalSteps": 6,
      "createdAt": "2024-01-15T10:30:00Z",
      "merchant": {
        "businessName": "Example Business",
        "businessType": "Retail"
      }
    }
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 5,
    "totalItems": 100,
    "itemsPerPage": 20
  }
}
```

#### POST /api/applications
Create a new application.

**Request Body:**
```json
{
  "businessName": "Example Business",
  "businessType": "Retail",
  "industry": "E-commerce",
  "businessAddress": "123 Main St",
  "businessCity": "New York",
  "businessState": "NY",
  "businessZipCode": "10001"
}
```

### Workflow Management

#### GET /api/workflow/application/:applicationId
Get workflow steps for an application.

**Response:**
```json
{
  "workflowSteps": [
    {
      "id": "step_id",
      "stepNumber": 1,
      "title": "Business Information",
      "description": "Upload business registration documents",
      "isCompleted": true,
      "stepType": "DOCUMENT_UPLOAD"
    }
  ]
}
```

#### PATCH /api/workflow/step/:stepId/complete
Complete a workflow step.

**Request Body:**
```json
{
  "action": "STEP_COMPLETED",
  "notes": "Documents uploaded successfully"
}
```

#### POST /api/workflow/application/:applicationId/next-step
Move application to next workflow step (Admin/Verifier only).

**Request Body:**
```json
{
  "action": "APPROVE_STEP",
  "notes": "Step approved, moving to next phase"
}
```

### Admin Dashboard

#### GET /api/admin/dashboard/overview
Get dashboard overview statistics (Admin only).

**Response:**
```json
{
  "overview": {
    "applications": {
      "total": 150,
      "pending": 25,
      "underReview": 30,
      "completed": 95
    },
    "users": {
      "total": 200,
      "active": 180,
      "newThisMonth": 15
    },
    "documents": {
      "total": 450,
      "pending": 75,
      "verified": 350
    }
  }
}
```

#### GET /api/admin/applications
Get all applications with filtering (Admin only).

**Query Parameters:**
- `page`: Number
- `limit`: Number
- `status`: String
- `search`: String

#### PATCH /api/admin/applications/:applicationId/status
Update application status (Admin only).

**Request Body:**
```json
{
  "status": "APPROVED",
  "notes": "Application approved after review"
}
```

#### GET /api/admin/users
Get all users with filtering (Admin only).

**Query Parameters:**
- `page`: Number
- `limit`: Number
- `role`: String
- `search`: String

## Data Models

### User
```typescript
interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'MERCHANT' | 'ADMIN' | 'VERIFIER' | 'APPROVER';
  isActive: boolean;
  emailVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

### Application
```typescript
interface Application {
  id: string;
  merchantId: string;
  status: 'DRAFT' | 'SUBMITTED' | 'UNDER_REVIEW' | 'VERIFICATION_IN_PROGRESS' | 'VERIFICATION_COMPLETED' | 'APPROVED' | 'REJECTED' | 'ONBOARDED';
  currentStep: number;
  totalSteps: number;
  submittedAt?: Date;
  completedAt?: Date;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### Document
```typescript
interface Document {
  id: string;
  applicationId: string;
  uploadedBy: string;
  documentType: 'BUSINESS_LICENSE' | 'TAX_CERTIFICATE' | 'IDENTITY_DOCUMENT' | 'BANK_STATEMENT' | 'FINANCIAL_STATEMENT' | 'INSURANCE_CERTIFICATE' | 'OTHER';
  fileName: string;
  originalFileName: string;
  fileSize: number;
  mimeType: string;
  fileUrl: string;
  status: 'PENDING' | 'VERIFIED' | 'REJECTED' | 'EXPIRED';
  verificationNotes?: string;
  verifiedBy?: string;
  verifiedAt?: Date;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

### WorkflowStep
```typescript
interface WorkflowStep {
  id: string;
  applicationId: string;
  stepNumber: number;
  stepType: 'DOCUMENT_UPLOAD' | 'VERIFICATION' | 'APPROVAL' | 'NOTIFICATION';
  title: string;
  description?: string;
  isCompleted: boolean;
  isRequired: boolean;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

## Error Handling

All API endpoints return consistent error responses:

```json
{
  "error": "Error message description",
  "code": "ERROR_CODE",
  "details": "Additional error details"
}
```

**Common HTTP Status Codes:**
- `200`: Success
- `201`: Created
- `400`: Bad Request
- `401`: Unauthorized
- `403`: Forbidden
- `404`: Not Found
- `422`: Validation Error
- `500`: Internal Server Error

## Rate Limiting

API endpoints are rate-limited to prevent abuse:
- **Window**: 15 minutes
- **Limit**: 100 requests per IP address
- **Headers**: Rate limit information is included in response headers

## File Upload Limits

- **Maximum file size**: 10MB
- **Supported formats**: PDF, JPEG, PNG, DOC, DOCX
- **Storage**: AWS S3 (configurable)

## Pagination

List endpoints support pagination with the following parameters:
- `page`: Page number (1-based)
- `limit`: Items per page (max 100)

Response includes pagination metadata:
```json
{
  "pagination": {
    "currentPage": 1,
    "totalPages": 5,
    "totalItems": 100,
    "itemsPerPage": 20,
    "hasNext": true,
    "hasPrev": false
  }
}
```

## Webhooks (Future Feature)

The system will support webhooks for real-time notifications:
- Application status changes
- Document verification updates
- Workflow step completions

## SDKs and Libraries

Official client libraries will be available for:
- JavaScript/TypeScript
- Python
- Java
- .NET

## Support

For API support and questions:
- **Email**: api-support@merchantonboarding.com
- **Documentation**: https://docs.merchantonboarding.com
- **Status Page**: https://status.merchantonboarding.com
