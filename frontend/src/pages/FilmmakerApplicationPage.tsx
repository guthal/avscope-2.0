import React, { useState } from 'react';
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
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
  OutlinedInput,
  InputAdornment,
  FormControlLabel,
  Checkbox,
  Divider,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
} from '@mui/material';
import {
  MovieCreation,
  VideoLibrary,
  MonetizationOn,
  Analytics,
  CloudUpload,
  Security,
  Support,
  CheckCircle,
} from '@mui/icons-material';
import { useFormik } from 'formik';
import * as yup from 'yup';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '../store/store';
import { authAPI } from '../services/api';
import { setCredentials } from '../store/slices/authSlice';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';

const validationSchema = yup.object({
  companyName: yup.string().min(2, 'Company name must be at least 2 characters'),
  portfolioUrl: yup.string().url('Please enter a valid URL'),
  experience: yup.string().required('Experience level is required'),
  genres: yup.array().min(1, 'Please select at least one genre'),
  equipment: yup.array(),
  previousWork: yup.string().min(20, 'Please provide more details about your previous work'),
  motivation: yup.string().min(50, 'Please tell us more about your motivation (minimum 50 characters)').required('Motivation is required'),
  agreesToTerms: yup.boolean().oneOf([true], 'You must agree to the terms and conditions'),
});

const genres = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Horror', 
  'Mystery', 'Romance', 'Sci-Fi', 'Thriller', 'Documentary', 
  'Animation', 'Biography', 'Crime', 'Family', 'History', 
  'Music', 'Sport', 'War', 'Western'
];

const equipmentOptions = [
  'Professional Camera', 'DSLR Camera', 'Smartphone', 'Drone', 
  'Professional Audio Equipment', 'Basic Audio Equipment', 
  'Lighting Kit', 'Editing Software', 'Color Grading Tools', 'Tripods', 'Stabilizers'
];

const FilmmakerApplicationPage: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user, loading } = useSelector((state: RootState) => state.auth);
  
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    if (user?.role === 'creator') {
      navigate('/my-videos');
    }
  }, [user, navigate]);

  const formik = useFormik({
    initialValues: {
      companyName: '',
      portfolioUrl: '',
      experience: '',
      genres: [] as string[],
      equipment: [] as string[],
      previousWork: '',
      motivation: '',
      agreesToTerms: false,
    },
    validationSchema,
    onSubmit: async (values) => {
      setSubmitting(true);
      try {
        const response = await authAPI.applyForFilmmaker(values);
        
        // Update the user in Redux store
        const updatedUser = response.data.data.user;
        dispatch(setCredentials({
          user: updatedUser,
          tokens: {
            accessToken: localStorage.getItem('accessToken') || '',
            refreshToken: localStorage.getItem('refreshToken') || '',
          }
        }));

        toast.success(response.data.message);
        navigate('/upload');
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Application failed');
      } finally {
        setSubmitting(false);
      }
    },
  });

  const handleGenreChange = (event: any) => {
    const value = event.target.value;
    formik.setFieldValue('genres', typeof value === 'string' ? value.split(',') : value);
  };

  const handleEquipmentChange = (event: any) => {
    const value = event.target.value;
    formik.setFieldValue('equipment', typeof value === 'string' ? value.split(',') : value);
  };

  return (
    <>
      <Helmet>
        <title>Become a Filmmaker - AVScope</title>
        <meta name="description" content="Apply to become a verified filmmaker on AVScope" />
      </Helmet>
      
      <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 }, px: { xs: 1, md: 3 } }}>
        <Grid container spacing={{ xs: 2, md: 4 }}>
          {/* Left Side - Benefits */}
          <Grid item xs={12} md={4}>
            <Box sx={{ position: { xs: 'static', md: 'sticky' }, top: 100 }}>
              <Typography
                variant="h4"
                sx={{
                  mb: 3,
                  fontWeight: 'bold',
                  fontSize: { xs: '1.75rem', md: '2.125rem' },
                  textAlign: { xs: 'center', md: 'left' },
                  background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
                  backgroundClip: 'text',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                <MovieCreation sx={{ mr: 2, verticalAlign: 'middle' }} />
                Become a Filmmaker
              </Typography>

              <Card sx={{ mb: 3 }}>
                <CardContent>
                  <Typography variant="h6" gutterBottom color="primary">
                    Why Join AVScope?
                  </Typography>
                  <List dense>
                    <ListItem disablePadding>
                      <ListItemIcon>
                        <VideoLibrary color="primary" />
                      </ListItemIcon>
                      <ListItemText 
                        primary="Upload unlimited videos"
                        secondary="Share your creative content with global audience"
                      />
                    </ListItem>
                    <ListItem disablePadding>
                      <ListItemIcon>
                        <MonetizationOn color="primary" />
                      </ListItemIcon>
                      <ListItemText 
                        primary="Multiple monetization options"
                        secondary="Ads revenue, subscriptions, and premium content"
                      />
                    </ListItem>
                    <ListItem disablePadding>
                      <ListItemIcon>
                        <Analytics color="primary" />
                      </ListItemIcon>
                      <ListItemText 
                        primary="Detailed analytics"
                        secondary="Track views, engagement, and revenue"
                      />
                    </ListItem>
                    <ListItem disablePadding>
                      <ListItemIcon>
                        <Security color="primary" />
                      </ListItemIcon>
                      <ListItemText 
                        primary="DRM protection"
                        secondary="Secure your content with VdoCipher DRM"
                      />
                    </ListItem>
                    <ListItem disablePadding>
                      <ListItemIcon>
                        <Support color="primary" />
                      </ListItemIcon>
                      <ListItemText 
                        primary="Creator support"
                        secondary="Dedicated support team for filmmakers"
                      />
                    </ListItem>
                  </List>
                </CardContent>
              </Card>

              <Alert severity="info" sx={{ mb: 2 }}>
                <Typography variant="body2">
                  <strong>Quick Approval:</strong> Most applications are reviewed and approved within 24 hours.
                </Typography>
              </Alert>
            </Box>
          </Grid>

          {/* Right Side - Application Form */}
          <Grid item xs={12} md={8}>
            <Paper elevation={3} sx={{ p: { xs: 2, md: 4 } }}>
              <Typography 
                variant="h5" 
                gutterBottom
                sx={{
                  fontSize: { xs: '1.25rem', md: '1.5rem' },
                  textAlign: { xs: 'center', md: 'left' },
                  fontWeight: 'bold'
                }}
              >
                Filmmaker Application
              </Typography>
              
              <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
                Tell us about yourself and your creative work. This helps us understand 
                your background and provide you with the best tools for content creation.
              </Typography>

              <Box component="form" onSubmit={formik.handleSubmit}>
                <Grid container spacing={3}>
                  {/* Basic Information */}
                  <Grid item xs={12}>
                    <Typography variant="h6" gutterBottom>
                      Basic Information
                    </Typography>
                    <Divider sx={{ mb: 2 }} />
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      id="companyName"
                      name="companyName"
                      label="Company/Brand Name (Optional)"
                      value={formik.values.companyName}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      error={formik.touched.companyName && Boolean(formik.errors.companyName)}
                      helperText={formik.touched.companyName && formik.errors.companyName}
                    />
                  </Grid>

                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      id="portfolioUrl"
                      name="portfolioUrl"
                      label="Portfolio/Website URL (Optional)"
                      value={formik.values.portfolioUrl}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      error={formik.touched.portfolioUrl && Boolean(formik.errors.portfolioUrl)}
                      helperText={formik.touched.portfolioUrl && formik.errors.portfolioUrl}
                      placeholder="https://yourwebsite.com"
                    />
                  </Grid>

                  <Grid item xs={12}>
                    <FormControl fullWidth>
                      <InputLabel>Experience Level *</InputLabel>
                      <Select
                        name="experience"
                        value={formik.values.experience}
                        onChange={formik.handleChange}
                        label="Experience Level *"
                        error={formik.touched.experience && Boolean(formik.errors.experience)}
                      >
                        <MenuItem value="beginner">Beginner (0-2 years)</MenuItem>
                        <MenuItem value="intermediate">Intermediate (2-5 years)</MenuItem>
                        <MenuItem value="professional">Professional (5+ years)</MenuItem>
                        <MenuItem value="expert">Expert/Industry Veteran (10+ years)</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>

                  {/* Creative Details */}
                  <Grid item xs={12}>
                    <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                      Creative Details
                    </Typography>
                    <Divider sx={{ mb: 2 }} />
                  </Grid>

                  <Grid item xs={12}>
                    <FormControl fullWidth>
                      <InputLabel>Preferred Genres *</InputLabel>
                      <Select
                        multiple
                        name="genres"
                        value={formik.values.genres}
                        onChange={handleGenreChange}
                        input={<OutlinedInput label="Preferred Genres *" />}
                        renderValue={(selected) => (
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                            {selected.map((value) => (
                              <Chip key={value} label={value} size="small" />
                            ))}
                          </Box>
                        )}
                        error={formik.touched.genres && Boolean(formik.errors.genres)}
                      >
                        {genres.map((genre) => (
                          <MenuItem key={genre} value={genre}>
                            {genre}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>

                  <Grid item xs={12}>
                    <FormControl fullWidth>
                      <InputLabel>Available Equipment</InputLabel>
                      <Select
                        multiple
                        name="equipment"
                        value={formik.values.equipment}
                        onChange={handleEquipmentChange}
                        input={<OutlinedInput label="Available Equipment" />}
                        renderValue={(selected) => (
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                            {selected.map((value) => (
                              <Chip key={value} label={value} size="small" />
                            ))}
                          </Box>
                        )}
                      >
                        {equipmentOptions.map((equipment) => (
                          <MenuItem key={equipment} value={equipment}>
                            {equipment}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  </Grid>

                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      id="previousWork"
                      name="previousWork"
                      label="Previous Work & Experience"
                      multiline
                      rows={4}
                      value={formik.values.previousWork}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      error={formik.touched.previousWork && Boolean(formik.errors.previousWork)}
                      helperText={formik.touched.previousWork && formik.errors.previousWork}
                      placeholder="Tell us about your previous projects, collaborations, or any relevant experience..."
                    />
                  </Grid>

                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      id="motivation"
                      name="motivation"
                      label="Why do you want to join AVScope? *"
                      multiline
                      rows={4}
                      value={formik.values.motivation}
                      onChange={formik.handleChange}
                      onBlur={formik.handleBlur}
                      error={formik.touched.motivation && Boolean(formik.errors.motivation)}
                      helperText={formik.touched.motivation && formik.errors.motivation}
                      placeholder="Share your goals, what type of content you plan to create, and how AVScope can help you achieve your vision..."
                    />
                  </Grid>

                  {/* Terms and Conditions */}
                  <Grid item xs={12}>
                    <Typography variant="h6" gutterBottom sx={{ mt: 2 }}>
                      Terms & Agreement
                    </Typography>
                    <Divider sx={{ mb: 2 }} />
                  </Grid>

                  <Grid item xs={12}>
                    <FormControlLabel
                      control={
                        <Checkbox
                          name="agreesToTerms"
                          checked={formik.values.agreesToTerms}
                          onChange={formik.handleChange}
                          color="primary"
                        />
                      }
                      label={
                        <Typography variant="body2">
                          I agree to the <strong>Filmmaker Terms & Conditions</strong> and 
                          understand that my content must comply with AVScope's community guidelines. 
                          I confirm that I own the rights to all content I will upload.
                        </Typography>
                      }
                    />
                    {formik.touched.agreesToTerms && formik.errors.agreesToTerms && (
                      <Typography variant="caption" color="error" display="block">
                        {formik.errors.agreesToTerms}
                      </Typography>
                    )}
                  </Grid>

                  <Grid item xs={12}>
                    <Button
                      type="submit"
                      fullWidth
                      variant="contained"
                      size="large"
                      disabled={submitting}
                      sx={{
                        py: 1.5,
                        background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
                        '&:hover': {
                          background: 'linear-gradient(45deg, #e55555, #3baea0)',
                        },
                      }}
                    >
                      {submitting ? (
                        <>
                          <CircularProgress size={24} sx={{ mr: 1 }} />
                          Processing Application...
                        </>
                      ) : (
                        <>
                          <CheckCircle sx={{ mr: 1 }} />
                          Submit Application
                        </>
                      )}
                    </Button>
                  </Grid>
                </Grid>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </>
  );
};

export default FilmmakerApplicationPage;