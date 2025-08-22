import React, { useState, useEffect } from 'react';
import {
  Container,
  Paper,
  TextField,
  Button,
  Typography,
  Box,
  Grid,
  Alert,
  CircularProgress,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  Chip,
  OutlinedInput,
  InputAdornment,
  LinearProgress,
} from '@mui/material';
import { CloudUpload, VideoLibrary, AttachMoney } from '@mui/icons-material';
import { useFormik } from 'formik';
import * as yup from 'yup';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '../store/store';
import { videosAPI } from '../services/api';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';

const validationSchema = yup.object({
  title: yup.string().min(3, 'Title must be at least 3 characters').required('Title is required'),
  description: yup.string().min(10, 'Description must be at least 10 characters').required('Description is required'),
  category: yup.string().required('Category is required'),
  tags: yup.array().min(1, 'At least one tag is required'),
  visibility: yup.string().required('Visibility is required'),
  monetizationType: yup.string().required('Monetization type is required'),
});

const categories = [
  { value: 'entertainment', label: 'Entertainment' },
  { value: 'education', label: 'Education' },
  { value: 'documentary', label: 'Documentary' },
  { value: 'music', label: 'Music' },
  { value: 'sports', label: 'Sports' },
  { value: 'news', label: 'News' },
  { value: 'technology', label: 'Technology' },
  { value: 'lifestyle', label: 'Lifestyle' },
];

const UploadVideoPage: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state: RootState) => state.auth);
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [tagInput, setTagInput] = useState('');

  useEffect(() => {
    // Check if user is a creator
    if (user?.role !== 'creator' && user?.role !== 'admin') {
      toast.error('Only filmmakers can upload videos');
      navigate('/');
    }
  }, [user, navigate]);

  const formik = useFormik({
    initialValues: {
      title: '',
      description: '',
      category: '',
      tags: [] as string[],
      visibility: 'public',
      monetizationType: 'free',
      subscriptionTier: '',
      adRevenue: true,
    },
    validationSchema,
    onSubmit: async (values) => {
      if (!selectedFile) {
        toast.error('Please select a video file');
        return;
      }

      setUploading(true);
      setUploadProgress(0);

      try {
        const formData = new FormData();
        formData.append('video', selectedFile);
        formData.append('title', values.title);
        formData.append('description', values.description);
        formData.append('category', values.category);
        formData.append('tags', JSON.stringify(values.tags));
        formData.append('visibility', values.visibility);
        
        const monetization = {
          type: values.monetizationType,
          subscriptionTier: values.subscriptionTier || undefined,
          adRevenue: values.adRevenue,
        };
        formData.append('monetization', JSON.stringify(monetization));

        // Simulate upload progress
        const progressInterval = setInterval(() => {
          setUploadProgress(prev => {
            if (prev >= 90) {
              clearInterval(progressInterval);
              return prev;
            }
            return prev + Math.random() * 10;
          });
        }, 500);

        const response = await videosAPI.uploadVideo(formData);
        
        clearInterval(progressInterval);
        setUploadProgress(100);
        
        toast.success('Video uploaded successfully! Processing will begin shortly.');
        navigate('/my-videos');
        
      } catch (error: any) {
        console.error('Upload error:', error);
        toast.error(error.response?.data?.message || 'Upload failed');
      } finally {
        setUploading(false);
        setUploadProgress(0);
      }
    },
  });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      const allowedTypes = ['video/mp4', 'video/mov', 'video/avi', 'video/mkv', 'video/webm'];
      if (!allowedTypes.includes(file.type)) {
        toast.error('Please select a valid video file (MP4, MOV, AVI, MKV, WebM)');
        return;
      }

      // Validate file size (2GB max)
      const maxSize = 2 * 1024 * 1024 * 1024; // 2GB
      if (file.size > maxSize) {
        toast.error('File size must be less than 2GB');
        return;
      }

      setSelectedFile(file);
      
      // Create preview URL
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !formik.values.tags.includes(tagInput.trim())) {
      formik.setFieldValue('tags', [...formik.values.tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    formik.setFieldValue('tags', formik.values.tags.filter(tag => tag !== tagToRemove));
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <>
      <Helmet>
        <title>Upload Video - AVScope</title>
        <meta name="description" content="Upload and distribute your video content" />
      </Helmet>
      
      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 }, px: { xs: 1, md: 3 } }}>
        <Typography
          variant="h4"
          sx={{
            mb: { xs: 2, md: 4 },
            fontWeight: 'bold',
            fontSize: { xs: '1.75rem', md: '2.125rem' },
            textAlign: { xs: 'center', md: 'left' },
            background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          <VideoLibrary sx={{ mr: 2, verticalAlign: 'middle' }} />
          Upload Video for Distribution
        </Typography>

        <Grid container spacing={{ xs: 2, md: 4 }}>
          {/* File Upload Section */}
          <Grid item xs={12} lg={6}>
            <Paper sx={{ p: { xs: 2, md: 3 }, height: 'fit-content' }}>
              <Typography variant="h6" gutterBottom>
                Select Video File
              </Typography>
              
              <Box
                sx={{
                  border: '2px dashed',
                  borderColor: selectedFile ? 'primary.main' : 'grey.500',
                  borderRadius: 2,
                  p: 4,
                  textAlign: 'center',
                  cursor: 'pointer',
                  backgroundColor: selectedFile ? 'action.hover' : 'transparent',
                  transition: 'all 0.3s ease',
                  '&:hover': {
                    borderColor: 'primary.main',
                    backgroundColor: 'action.hover',
                  },
                }}
                component="label"
              >
                <input
                  type="file"
                  hidden
                  accept="video/*"
                  onChange={handleFileSelect}
                  disabled={uploading}
                />
                
                <CloudUpload sx={{ fontSize: 48, color: 'primary.main', mb: 2 }} />
                
                {selectedFile ? (
                  <Box>
                    <Typography variant="h6" gutterBottom>
                      {selectedFile.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {formatFileSize(selectedFile.size)}
                    </Typography>
                    {previewUrl && (
                      <video
                        src={previewUrl}
                        controls
                        style={{
                          width: '100%',
                          maxHeight: '200px',
                          marginTop: '16px',
                          borderRadius: '8px',
                        }}
                      />
                    )}
                  </Box>
                ) : (
                  <Box>
                    <Typography variant="h6" gutterBottom>
                      Drop your video here or click to browse
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Supports: MP4, MOV, AVI, MKV, WebM (Max 2GB)
                    </Typography>
                  </Box>
                )}
              </Box>

              {uploading && (
                <Box sx={{ mt: 2 }}>
                  <Typography variant="body2" gutterBottom>
                    Uploading... {Math.round(uploadProgress)}%
                  </Typography>
                  <LinearProgress variant="determinate" value={uploadProgress} />
                </Box>
              )}
            </Paper>
          </Grid>

          {/* Video Details Form */}
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Video Details
              </Typography>

              <Box component="form" onSubmit={formik.handleSubmit}>
                <TextField
                  fullWidth
                  id="title"
                  name="title"
                  label="Video Title"
                  value={formik.values.title}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  error={formik.touched.title && Boolean(formik.errors.title)}
                  helperText={formik.touched.title && formik.errors.title}
                  sx={{ mb: 2 }}
                />

                <TextField
                  fullWidth
                  id="description"
                  name="description"
                  label="Description"
                  multiline
                  rows={4}
                  value={formik.values.description}
                  onChange={formik.handleChange}
                  onBlur={formik.handleBlur}
                  error={formik.touched.description && Boolean(formik.errors.description)}
                  helperText={formik.touched.description && formik.errors.description}
                  sx={{ mb: 2 }}
                />

                <FormControl fullWidth sx={{ mb: 2 }}>
                  <InputLabel>Category</InputLabel>
                  <Select
                    name="category"
                    value={formik.values.category}
                    onChange={formik.handleChange}
                    label="Category"
                  >
                    {categories.map((category) => (
                      <MenuItem key={category.value} value={category.value}>
                        {category.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                {/* Tags Input */}
                <Box sx={{ mb: 2 }}>
                  <TextField
                    fullWidth
                    label="Add Tags"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddTag();
                      }
                    }}
                    InputProps={{
                      endAdornment: (
                        <InputAdornment position="end">
                          <Button onClick={handleAddTag} size="small">
                            Add
                          </Button>
                        </InputAdornment>
                      ),
                    }}
                    helperText="Press Enter or click Add to add tags"
                  />
                  
                  <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    {formik.values.tags.map((tag) => (
                      <Chip
                        key={tag}
                        label={tag}
                        onDelete={() => handleRemoveTag(tag)}
                        color="primary"
                        variant="outlined"
                      />
                    ))}
                  </Box>
                </Box>

                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth>
                      <InputLabel>Visibility</InputLabel>
                      <Select
                        name="visibility"
                        value={formik.values.visibility}
                        onChange={formik.handleChange}
                        label="Visibility"
                      >
                        <MenuItem value="public">Public</MenuItem>
                        <MenuItem value="unlisted">Unlisted</MenuItem>
                        <MenuItem value="private">Private</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth>
                      <InputLabel>Monetization</InputLabel>
                      <Select
                        name="monetizationType"
                        value={formik.values.monetizationType}
                        onChange={formik.handleChange}
                        label="Monetization"
                      >
                        <MenuItem value="free">Free with Ads</MenuItem>
                        <MenuItem value="subscription">Subscription Only</MenuItem>
                        <MenuItem value="ad-supported">Ad-Supported</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                </Grid>

                {formik.values.monetizationType === 'subscription' && (
                  <FormControl fullWidth sx={{ mt: 2 }}>
                    <InputLabel>Subscription Tier</InputLabel>
                    <Select
                      name="subscriptionTier"
                      value={formik.values.subscriptionTier}
                      onChange={formik.handleChange}
                      label="Subscription Tier"
                    >
                      <MenuItem value="basic">Basic Plan</MenuItem>
                      <MenuItem value="premium">Premium Plan</MenuItem>
                    </Select>
                  </FormControl>
                )}

                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  size="large"
                  disabled={uploading || !selectedFile}
                  sx={{
                    mt: 3,
                    py: 1.5,
                    background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
                    '&:hover': {
                      background: 'linear-gradient(45deg, #e55555, #3baea0)',
                    },
                  }}
                >
                  {uploading ? (
                    <>
                      <CircularProgress size={24} sx={{ mr: 1 }} />
                      Uploading...
                    </>
                  ) : (
                    'Upload Video'
                  )}
                </Button>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </>
  );
};

export default UploadVideoPage;