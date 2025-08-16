import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  Chip,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemSecondaryAction,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  CircularProgress,
  Paper,
  Divider
} from '@mui/material';
import {
  CloudUpload as UploadIcon,
  Description as DocumentIcon,
  Delete as DeleteIcon,
  Visibility as ViewIcon,
  CheckCircle as VerifiedIcon,
  Pending as PendingIcon,
  Error as RejectedIcon,
  Schedule as ExpiredIcon,
  Add as AddIcon
} from '@mui/icons-material';
import { useDropzone } from 'react-dropzone';
import { useFormik } from 'formik';
import * as yup from 'yup';
import { format } from 'date-fns';

const DocumentUpload = () => {
  const [documents, setDocuments] = useState([]);
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedApplication, setSelectedApplication] = useState('');

  // Validation schema
  const validationSchema = yup.object({
    applicationId: yup.string().required('Application is required'),
    documentType: yup.string().required('Document type is required'),
    expiresAt: yup.date().min(new Date(), 'Expiry date must be in the future').optional()
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      // Fetch user's applications
      const applicationsResponse = await fetch('/api/applications', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (applicationsResponse.ok) {
        const applicationsData = await applicationsResponse.json();
        setApplications(applicationsData.applications);
        
        // Fetch documents for the first application if available
        if (applicationsData.applications.length > 0) {
          const firstAppId = applicationsData.applications[0].id;
          setSelectedApplication(firstAppId);
          fetchDocuments(firstAppId);
        }
      }
      
    } catch (err) {
      setError('Failed to fetch data');
    } finally {
      setLoading(false);
    }
  };

  const fetchDocuments = async (applicationId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/documents/application/${applicationId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setDocuments(data.documents);
      }
    } catch (err) {
      setError('Failed to fetch documents');
    }
  };

  const onDrop = (acceptedFiles) => {
    if (acceptedFiles.length > 0) {
      setSelectedFile(acceptedFiles[0]);
      setUploadDialogOpen(true);
    }
  };

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/*': ['.jpeg', '.jpg', '.png'],
      'application/msword': ['.doc'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
    },
    maxSize: 10 * 1024 * 1024, // 10MB
    multiple: false
  });

  const formik = useFormik({
    initialValues: {
      applicationId: selectedApplication,
      documentType: '',
      expiresAt: ''
    },
    validationSchema,
    onSubmit: async (values) => {
      if (!selectedFile) return;
      
      try {
        setUploading(true);
        setError(null);
        
        const formData = new FormData();
        formData.append('document', selectedFile);
        formData.append('applicationId', values.applicationId);
        formData.append('documentType', values.documentType);
        if (values.expiresAt) {
          formData.append('expiresAt', values.expiresAt);
        }
        
        const token = localStorage.getItem('token');
        const response = await fetch('/api/documents/upload', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          },
          body: formData
        });
        
        if (response.ok) {
          const result = await response.json();
          setSuccess('Document uploaded successfully!');
          setUploadDialogOpen(false);
          setSelectedFile(null);
          formik.resetForm();
          
          // Refresh documents list
          fetchDocuments(values.applicationId);
        } else {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Upload failed');
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setUploading(false);
      }
    }
  });

  const handleDeleteDocument = async (documentId) => {
    if (!window.confirm('Are you sure you want to delete this document?')) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/documents/${documentId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        setSuccess('Document deleted successfully!');
        fetchDocuments(selectedApplication);
      } else {
        throw new Error('Failed to delete document');
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'VERIFIED':
        return <VerifiedIcon color="success" />;
      case 'PENDING':
        return <PendingIcon color="warning" />;
      case 'REJECTED':
        return <RejectedIcon color="error" />;
      case 'EXPIRED':
        return <ExpiredIcon color="error" />;
      default:
        return <PendingIcon color="disabled" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'VERIFIED':
        return 'success';
      case 'PENDING':
        return 'warning';
      case 'REJECTED':
        return 'error';
      case 'EXPIRED':
        return 'error';
      default:
        return 'default';
    }
  };

  const getDocumentTypeLabel = (type) => {
    return type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Document Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setUploadDialogOpen(true)}
        >
          Upload Document
        </Button>
      </Box>

      {/* Alerts */}
      {error && (
        <Alert severity="error" sx={{ mb: 3 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}
      
      {success && (
        <Alert severity="success" sx={{ mb: 3 }} onClose={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Upload Area */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Upload New Document
              </Typography>
              
              <Box
                {...getRootProps()}
                sx={{
                  border: '2px dashed',
                  borderColor: isDragActive ? 'primary.main' : 'grey.300',
                  borderRadius: 2,
                  p: 4,
                  textAlign: 'center',
                  cursor: 'pointer',
                  backgroundColor: isDragActive ? 'primary.50' : 'grey.50',
                  '&:hover': {
                    borderColor: 'primary.main',
                    backgroundColor: 'primary.50'
                  }
                }}
              >
                <input {...getInputProps()} />
                <UploadIcon sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
                <Typography variant="h6" gutterBottom>
                  {isDragActive ? 'Drop the file here' : 'Drag & drop a file here'}
                </Typography>
                <Typography color="textSecondary">
                  or click to select a file
                </Typography>
                <Typography variant="caption" display="block" sx={{ mt: 1 }}>
                  Supported formats: PDF, Images, Word documents (max 10MB)
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* Document List */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Your Documents
              </Typography>
              
              {documents.length === 0 ? (
                <Box textAlign="center" py={3}>
                  <DocumentIcon sx={{ fontSize: 48, color: 'grey.400', mb: 2 }} />
                  <Typography color="textSecondary">
                    No documents uploaded yet
                  </Typography>
                </Box>
              ) : (
                <List>
                  {documents.map((doc, index) => (
                    <React.Fragment key={doc.id}>
                      <ListItem>
                        <ListItemIcon>
                          {getStatusIcon(doc.status)}
                        </ListItemIcon>
                        <ListItemText
                          primary={doc.originalFileName}
                          secondary={
                            <Box>
                              <Typography variant="caption" display="block">
                                Type: {getDocumentTypeLabel(doc.documentType)}
                              </Typography>
                              <Typography variant="caption" display="block">
                                Uploaded: {format(new Date(doc.createdAt), 'MMM dd, yyyy')}
                              </Typography>
                              {doc.expiresAt && (
                                <Typography variant="caption" display="block">
                                  Expires: {format(new Date(doc.expiresAt), 'MMM dd, yyyy')}
                                </Typography>
                              )}
                            </Box>
                          }
                        />
                        <ListItemSecondaryAction>
                          <Box display="flex" gap={1}>
                            <Chip
                              label={getDocumentTypeLabel(doc.status)}
                              color={getStatusColor(doc.status)}
                              size="small"
                            />
                            <IconButton
                              size="small"
                              onClick={() => window.open(doc.fileUrl, '_blank')}
                            >
                              <ViewIcon />
                            </IconButton>
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => handleDeleteDocument(doc.id)}
                            >
                              <DeleteIcon />
                            </IconButton>
                          </Box>
                        </ListItemSecondaryAction>
                      </ListItem>
                      {index < documents.length - 1 && <Divider />}
                    </React.Fragment>
                  ))}
                </List>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Upload Dialog */}
      <Dialog open={uploadDialogOpen} onClose={() => setUploadDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Upload Document</DialogTitle>
        <form onSubmit={formik.handleSubmit}>
          <DialogContent>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Application</InputLabel>
                  <Select
                    name="applicationId"
                    value={formik.values.applicationId}
                    onChange={formik.handleChange}
                    error={formik.touched.applicationId && Boolean(formik.errors.applicationId)}
                  >
                    {applications.map((app) => (
                      <MenuItem key={app.id} value={app.id}>
                        {app.merchant?.businessName || `Application ${app.id}`}
                      </MenuItem>
                    ))}
                  </Select>
                  {formik.touched.applicationId && formik.errors.applicationId && (
                    <Typography color="error" variant="caption">
                      {formik.errors.applicationId}
                    </Typography>
                  )}
                </FormControl>
              </Grid>
              
              <Grid item xs={12}>
                <FormControl fullWidth>
                  <InputLabel>Document Type</InputLabel>
                  <Select
                    name="documentType"
                    value={formik.values.documentType}
                    onChange={formik.handleChange}
                    error={formik.touched.documentType && Boolean(formik.errors.documentType)}
                  >
                    <MenuItem value="BUSINESS_LICENSE">Business License</MenuItem>
                    <MenuItem value="TAX_CERTIFICATE">Tax Certificate</MenuItem>
                    <MenuItem value="IDENTITY_DOCUMENT">Identity Document</MenuItem>
                    <MenuItem value="BANK_STATEMENT">Bank Statement</MenuItem>
                    <MenuItem value="FINANCIAL_STATEMENT">Financial Statement</MenuItem>
                    <MenuItem value="INSURANCE_CERTIFICATE">Insurance Certificate</MenuItem>
                    <MenuItem value="OTHER">Other</MenuItem>
                  </Select>
                  {formik.touched.documentType && formik.errors.documentType && (
                    <Typography color="error" variant="caption">
                      {formik.errors.documentType}
                    </Typography>
                  )}
                </FormControl>
              </Grid>
              
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  type="date"
                  name="expiresAt"
                  label="Expiry Date (Optional)"
                  value={formik.values.expiresAt}
                  onChange={formik.handleChange}
                  error={formik.touched.expiresAt && Boolean(formik.errors.expiresAt)}
                  helperText={formik.touched.expiresAt && formik.errors.expiresAt}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              
              {selectedFile && (
                <Grid item xs={12}>
                  <Paper sx={{ p: 2, backgroundColor: 'grey.50' }}>
                    <Typography variant="subtitle2" gutterBottom>
                      Selected File:
                    </Typography>
                    <Typography variant="body2">
                      {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                    </Typography>
                  </Paper>
                </Grid>
              )}
            </Grid>
          </DialogContent>
          
          <DialogActions>
            <Button onClick={() => setUploadDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={uploading || !selectedFile}
              startIcon={uploading ? <CircularProgress size={20} /> : <UploadIcon />}
            >
              {uploading ? 'Uploading...' : 'Upload'}
            </Button>
          </DialogActions>
        </form>
      </Dialog>
    </Container>
  );
};

export default DocumentUpload;
