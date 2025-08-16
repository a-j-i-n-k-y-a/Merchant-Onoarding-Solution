# Merchant Onboarding System - Setup Guide

This guide will walk you through setting up the complete Merchant Onboarding System on your local machine.

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v18 or higher)
- **PostgreSQL** (v14 or higher)
- **Git**
- **Docker** (optional, for containerized setup)
- **AWS CLI** (for S3 file storage)

## Quick Start with Docker (Recommended)

The easiest way to get started is using Docker Compose:

### 1. Clone the Repository
```bash
git clone <repository-url>
cd merchant-onboarding
```

### 2. Set Environment Variables
Create a `.env` file in the root directory:
```bash
# Copy the example environment file
cp backend/.env.example backend/.env

# Edit the file with your configuration
nano backend/.env
```

### 3. Start the System
```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### 4. Access the Application
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **Database Admin**: http://localhost:8080
- **API Health Check**: http://localhost:3001/health

## Manual Setup (Development)

If you prefer to run the services directly on your machine:

### 1. Database Setup

#### PostgreSQL Installation
```bash
# Ubuntu/Debian
sudo apt update
sudo apt install postgresql postgresql-contrib

# macOS (using Homebrew)
brew install postgresql
brew services start postgresql

# Windows
# Download from https://www.postgresql.org/download/windows/
```

#### Create Database
```bash
# Connect to PostgreSQL
sudo -u postgres psql

# Create database and user
CREATE DATABASE merchant_onboarding;
CREATE USER merchant_user WITH ENCRYPTED PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE merchant_onboarding TO merchant_user;
\q
```

### 2. Backend Setup

#### Install Dependencies
```bash
cd backend
npm install
```

#### Environment Configuration
```bash
# Copy environment file
cp .env.example .env

# Edit with your configuration
nano .env
```

Required environment variables:
```bash
DATABASE_URL="postgresql://merchant_user:your_password@localhost:5432/merchant_onboarding"
JWT_SECRET="your-super-secret-jwt-key-here"
AWS_ACCESS_KEY_ID="your-aws-access-key"
AWS_SECRET_ACCESS_KEY="your-aws-secret-key"
AWS_REGION="us-east-1"
AWS_S3_BUCKET="merchant-onboarding-documents"
```

#### Database Migration
```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Seed initial data (optional)
npm run db:seed
```

#### Start Backend
```bash
# Development mode
npm run dev

# Production mode
npm start
```

### 3. Frontend Setup

#### Install Dependencies
```bash
cd frontend
npm install
```

#### Environment Configuration
Create `.env` file:
```bash
REACT_APP_API_URL=http://localhost:3001
REACT_APP_ENVIRONMENT=development
```

#### Start Frontend
```bash
npm start
```

## AWS S3 Setup (File Storage)

### 1. Create S3 Bucket
```bash
aws s3 mb s3://merchant-onboarding-documents
```

### 2. Configure CORS
Create `cors.json`:
```json
{
  "CORSRules": [
    {
      "AllowedHeaders": ["*"],
      "AllowedMethods": ["GET", "POST", "PUT", "DELETE"],
      "AllowedOrigins": ["http://localhost:3000", "https://yourdomain.com"],
      "ExposeHeaders": ["ETag"]
    }
  ]
}
```

Apply CORS:
```bash
aws s3api put-bucket-cors --bucket merchant-onboarding-documents --cors-configuration file://cors.json
```

### 3. IAM User Setup
Create an IAM user with S3 access:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::merchant-onboarding-documents",
        "arn:aws:s3:::merchant-onboarding-documents/*"
      ]
    }
  ]
}
```

## Testing the System

### 1. Health Check
```bash
curl http://localhost:3001/health
```

Expected response:
```json
{
  "status": "OK",
  "timestamp": "2024-01-15T10:30:00Z",
  "service": "Merchant Onboarding API"
}
```

### 2. Create Test User
```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "firstName": "Test",
    "lastName": "User",
    "businessName": "Test Business",
    "businessType": "Retail",
    "industry": "E-commerce"
  }'
```

### 3. Login
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

## Development Workflow

### 1. Code Structure
```
merchant-onboarding/
├── backend/                 # Node.js API
│   ├── src/
│   │   ├── routes/         # API endpoints
│   │   ├── middleware/     # Custom middleware
│   │   ├── services/       # Business logic
│   │   └── database/       # Database operations
│   ├── prisma/             # Database schema
│   └── tests/              # Test files
├── frontend/                # React application
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── pages/          # Page components
│   │   ├── services/       # API calls
│   │   └── store/          # Redux store
│   └── public/             # Static assets
└── docs/                    # Documentation
```

### 2. Database Changes
```bash
# After modifying Prisma schema
cd backend
npm run db:generate
npm run db:migrate

# Reset database (development only)
npm run db:reset
```

### 3. API Development
```bash
# Start backend with auto-reload
cd backend
npm run dev

# Run tests
npm test

# Lint code
npm run lint
npm run lint:fix
```

### 4. Frontend Development
```bash
# Start React dev server
cd frontend
npm start

# Build for production
npm run build

# Run tests
npm test
```

## Troubleshooting

### Common Issues

#### 1. Database Connection Error
```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Verify connection
psql -h localhost -U merchant_user -d merchant_onboarding
```

#### 2. Port Already in Use
```bash
# Find process using port
lsof -i :3001

# Kill process
kill -9 <PID>
```

#### 3. S3 Upload Errors
```bash
# Verify AWS credentials
aws sts get-caller-identity

# Test S3 access
aws s3 ls s3://merchant-onboarding-documents
```

#### 4. CORS Issues
Check that your frontend URL is included in the CORS configuration and backend environment variables.

### Debug Mode

Enable debug logging:
```bash
# Backend
DEBUG=* npm run dev

# Frontend
REACT_APP_DEBUG=true npm start
```

## Production Deployment

### 1. Environment Variables
```bash
NODE_ENV=production
PORT=3001
DATABASE_URL="postgresql://user:pass@host:5432/db"
JWT_SECRET="strong-secret-key"
```

### 2. Build Commands
```bash
# Backend
cd backend
npm run build
npm start

# Frontend
cd frontend
npm run build
```

### 3. Process Management
```bash
# Using PM2
npm install -g pm2
pm2 start ecosystem.config.js

# Using Docker
docker-compose -f docker-compose.prod.yml up -d
```

## Monitoring and Logs

### 1. Application Logs
```bash
# Docker logs
docker-compose logs -f backend

# Direct logs
tail -f backend/logs/app.log
```

### 2. Database Monitoring
```bash
# Connect to database
psql -h localhost -U merchant_user -d merchant_onboarding

# View active connections
SELECT * FROM pg_stat_activity;
```

### 3. Performance Monitoring
```bash
# Check API response times
curl -w "@curl-format.txt" -o /dev/null -s "http://localhost:3001/health"
```

## Security Considerations

### 1. Environment Variables
- Never commit `.env` files to version control
- Use strong, unique secrets for JWT and sessions
- Rotate AWS credentials regularly

### 2. Database Security
- Use strong passwords for database users
- Limit database access to application servers only
- Enable SSL connections in production

### 3. API Security
- Implement rate limiting
- Validate all input data
- Use HTTPS in production
- Implement proper CORS policies

## Support and Resources

### Documentation
- [API Documentation](./docs/api.md)
- [Database Schema](./docs/database.md)
- [Workflow Management](./docs/workflow.md)

### Community
- GitHub Issues: Report bugs and request features
- Discussions: Ask questions and share solutions

### Updates
- Check for updates regularly
- Review changelog before upgrading
- Test updates in development environment first

## Next Steps

After successful setup:

1. **Explore the API**: Use the provided endpoints to test functionality
2. **Customize Workflows**: Modify workflow steps in the database
3. **Add Features**: Extend the system with additional functionality
4. **Deploy**: Move to staging/production environments
5. **Monitor**: Set up monitoring and alerting

Congratulations! You now have a fully functional Merchant Onboarding System running locally.
