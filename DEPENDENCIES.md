# Dependencies Documentation

This document provides a comprehensive overview of all dependencies used in the Merchant Onboarding System.

## Backend Dependencies (Node.js)

### Core Framework
- **express** `^4.18.2` - Web application framework for Node.js
- **cors** `^2.8.5` - Cross-Origin Resource Sharing middleware
- **helmet** `^7.1.0` - Security middleware for Express
- **morgan** `^1.10.0` - HTTP request logger middleware

### Environment & Configuration
- **dotenv** `^16.3.1` - Load environment variables from .env file

### Authentication & Security
- **jsonwebtoken** `^9.0.2` - JWT implementation for authentication
- **bcryptjs** `^2.4.3` - Password hashing library
- **express-rate-limit** `^7.1.5` - Rate limiting middleware
- **express-validator** `^7.0.1` - Input validation middleware

### File Handling & Storage
- **multer** `^1.4.5-lts.1` - Multipart form data handling
- **aws-sdk** `^2.1490.0` - AWS SDK for S3 file storage
- **pdf-parse** `^1.1.1` - PDF parsing library
- **sharp** `^0.32.6` - Image processing library

### Database & ORM
- **prisma** `^5.6.0` - Database toolkit and ORM
- **@prisma/client** `^5.6.0` - Prisma client for database operations

### Validation & Utilities
- **joi** `^17.11.0` - Schema validation library
- **uuid** `^9.0.1` - UUID generation library

### Communication & Scheduling
- **nodemailer** `^6.9.7` - Email sending library
- **cron** `^3.1.6` - Cron job scheduling library

### Development Dependencies
- **nodemon** `^3.0.1` - Development server with auto-restart
- **jest** `^29.7.0` - Testing framework
- **supertest** `^6.3.3` - HTTP testing library
- **eslint** `^8.54.0` - Code linting
- **eslint-config-standard** `^17.1.0` - ESLint standard configuration
- **eslint-plugin-import** `^2.29.0` - ESLint import plugin
- **eslint-plugin-node** `^11.1.0` - ESLint Node.js plugin
- **eslint-plugin-promise** `^6.1.1` - ESLint promise plugin

## Frontend Dependencies (React)

### Core React
- **react** `^18.2.0` - React library
- **react-dom** `^18.2.0` - React DOM rendering
- **react-scripts** `5.0.1` - Create React App scripts

### UI Framework
- **@mui/material** `^5.14.20` - Material-UI component library
- **@emotion/react** `^11.11.1` - CSS-in-JS library
- **@emotion/styled** `^11.11.0` - Styled components for Emotion
- **@mui/icons-material** `^5.14.19` - Material-UI icons
- **@mui/x-data-grid** `^6.18.2` - Data grid component
- **@mui/x-date-pickers** `^6.18.2` - Date picker component

### State Management
- **@reduxjs/toolkit** `^1.9.7` - Redux Toolkit for state management
- **react-redux** `^8.1.3` - React bindings for Redux

### Routing
- **react-router-dom** `^6.20.1` - React routing library

### Forms & Validation
- **formik** `^2.4.5` - Form handling library
- **yup** `^1.3.3` - Schema validation library

### File Handling
- **react-dropzone** `^14.2.3` - Drag and drop file upload

### HTTP Client
- **axios** `^1.6.2` - HTTP client library

### Utilities
- **date-fns** `^2.30.0` - Date utility library
- **recharts** `^2.8.0` - Chart library for React

## Database Dependencies

### PostgreSQL
- **PostgreSQL** `15+` - Primary database
- **Prisma** - Database ORM and migration tool

## Infrastructure Dependencies

### Containerization
- **Docker** - Container platform
- **Docker Compose** - Multi-container orchestration

### Caching & Sessions
- **Redis** - In-memory data structure store

### File Storage
- **AWS S3** - Cloud file storage service

## Installation Commands

### Backend
```bash
cd backend
npm install
```

### Frontend
```bash
cd frontend
npm install
```

### Database Setup
```bash
# Using Docker
docker-compose up -d postgres

# Manual PostgreSQL installation
# Follow PostgreSQL installation guide for your OS
```

## Version Compatibility

- **Node.js**: 18.x or higher
- **npm**: 8.x or higher
- **PostgreSQL**: 15.x or higher
- **Redis**: 6.x or higher

## Security Notes

- All dependencies are regularly updated to latest stable versions
- Security vulnerabilities are monitored and patched promptly
- Production deployments should use exact version pinning
- Regular `npm audit` checks are recommended

## Alternative Package Managers

This project uses npm by default, but you can also use:

- **Yarn**: `yarn install` instead of `npm install`
- **pnpm**: `pnpm install` instead of `npm install`

## Dependency Updates

To update dependencies:

```bash
# Backend
cd backend
npm update
npm audit fix

# Frontend
cd frontend
npm update
npm audit fix
```

## Production Considerations

- Use `npm ci` instead of `npm install` in production
- Pin exact versions in production (remove ^ from package.json)
- Regular security audits and updates
- Monitor for breaking changes in major version updates
