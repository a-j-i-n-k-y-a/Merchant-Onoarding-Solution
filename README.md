# Merchant Onboarding System

A comprehensive system for managing merchant onboarding processes including document verification, workflow management, and administrative oversight.

## 🚀 Features

- **Document Upload & Verification**: Secure file upload with automated verification workflows
- **Application Workflow Management**: Multi-stage approval process with status tracking
- **Admin Dashboard**: Comprehensive administrative interface for managing applications
- **RESTful API**: Well-documented endpoints for system integration
- **Database Schema**: Optimized data structure for scalability and performance

## 🏗️ System Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend API   │    │   Database      │
│   (React)       │◄──►│   (Node.js)     │◄──►│   (PostgreSQL)  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         │              ┌─────────────────┐              │
         │              │   File Storage  │              │
         │              │   (AWS S3)      │              │
         └──────────────┴─────────────────┴──────────────┘
```

## 🛠️ Tech Stack

- **Frontend**: React.js, Material-UI, Redux Toolkit
- **Backend**: Node.js, Express.js, JWT Authentication
- **Database**: PostgreSQL with Prisma ORM
- **File Storage**: AWS S3
- **Document Processing**: PDF.js, Image processing libraries
- **Testing**: Jest, Supertest
- **Documentation**: Swagger/OpenAPI

## 📁 Project Structure

```
merchant-onboarding/
├── frontend/                 # React frontend application
├── backend/                  # Node.js backend API
├── database/                 # Database migrations and seeds
├── docs/                     # API documentation
├── scripts/                  # Utility scripts
└── docker/                   # Docker configuration
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Docker (optional)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd merchant-onboarding
   ```

2. **Install dependencies**
   ```bash
   # Backend
   cd backend
   npm install
   
   # Frontend
   cd ../frontend
   npm install
   ```

3. **Environment setup**
   ```bash
   cp .env.example .env
   # Configure your environment variables
   ```

4. **Database setup**
   ```bash
   cd backend
   npm run db:migrate
   npm run db:seed
   ```

5. **Start the application**
   ```bash
   # Backend
   cd backend
   npm run dev
   
   # Frontend (new terminal)
   cd frontend
   npm start
   ```

## 📚 Documentation

- [API Documentation](./docs/api.md)
- [Database Schema](./docs/database.md)
- [Workflow Management](./docs/workflow.md)
- [Admin Dashboard Guide](./docs/admin-dashboard.md)

## 🔐 Security Features

- JWT-based authentication
- Role-based access control (RBAC)
- File upload validation and sanitization
- API rate limiting
- Input validation and sanitization

## 📊 Database Schema

The system uses a normalized database design with the following core entities:
- Users (Merchants, Admins, Verifiers)
- Applications
- Documents
- Workflow Steps
- Verification Records

## 🔄 Workflow Management

The merchant onboarding process follows a configurable workflow:
1. **Application Submission**
2. **Document Upload**
3. **Initial Review**
4. **Verification Process**
5. **Approval/Rejection**
6. **Onboarding Completion**

## 🤝 Contributing

Please read [CONTRIBUTING.md](CONTRIBUTING.md) for details on our code of conduct and the process for submitting pull requests.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
