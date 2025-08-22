import React, { useEffect, useState } from 'react';
import {
  Container,
  Typography,
  Box,
  Grid,
  Card,
  CardMedia,
  CardContent,
  Button,
  Chip,
  CircularProgress,
} from '@mui/material';
import { PlayArrow, Visibility } from '@mui/icons-material';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '../store/store';
import { fetchVideos } from '../store/slices/videoSlice';
import { adsAPI } from '../services/api';

const HomePage: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { videos, loading } = useSelector((state: RootState) => state.videos);
  const { isAuthenticated } = useSelector((state: RootState) => state.auth);
  
  const [bannerAds, setBannerAds] = useState<any[]>([]);
  const [sessionId] = useState(`session_${Date.now()}_${Math.random()}`);

  useEffect(() => {
    // Fetch featured videos
    dispatch(fetchVideos({ limit: 12, sortBy: 'views', sortOrder: 'desc' }) as any);
    
    // Fetch banner ads for home page
    fetchBannerAds();
  }, [dispatch]);

  const fetchBannerAds = async () => {
    try {
      const response = await adsAPI.getBannerAds({
        pageType: 'home',
        sessionId,
      });
      setBannerAds(response.data.data.ads);
    } catch (error) {
      console.error('Failed to fetch banner ads:', error);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatViews = (views: number) => {
    if (views >= 1000000) {
      return `${(views / 1000000).toFixed(1)}M`;
    } else if (views >= 1000) {
      return `${(views / 1000).toFixed(1)}K`;
    }
    return views.toString();
  };

  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '60vh',
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      {/* Hero Section */}
      <Box
        sx={{
          textAlign: 'center',
          py: { xs: 4, md: 8 },
          mb: { xs: 4, md: 6 },
          px: { xs: 2, md: 4 },
          background: 'linear-gradient(45deg, rgba(255, 107, 107, 0.1), rgba(78, 205, 196, 0.1))',
          borderRadius: 2,
        }}
      >
        <Typography
          variant="h2"
          component="h1"
          sx={{
            fontWeight: 'bold',
            mb: 2,
            fontSize: { xs: '2rem', sm: '2.5rem', md: '3rem' },
            background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          Welcome to AVScope
        </Typography>
        <Typography 
          variant="h5" 
          sx={{ 
            mb: 4, 
            color: 'text.secondary',
            fontSize: { xs: '1rem', sm: '1.25rem', md: '1.5rem' },
            px: { xs: 1, md: 0 }
          }}
        >
          Premium video streaming with DRM protection and smart advertisements
        </Typography>
        {!isAuthenticated && (
          <Box sx={{ 
            display: 'flex', 
            gap: { xs: 1, md: 2 }, 
            justifyContent: 'center',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: 'center',
            maxWidth: { xs: '300px', sm: 'none' },
            mx: 'auto'
          }}>
            <Button
              variant="contained"
              size="large"
              onClick={() => navigate('/register')}
              sx={{
                background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
                px: { xs: 3, md: 4 },
                py: 1.5,
                width: { xs: '100%', sm: 'auto' },
                fontSize: { xs: '0.9rem', md: '1rem' }
              }}
            >
              Get Started
            </Button>
            <Button
              variant="outlined"
              size="large"
              onClick={() => navigate('/login')}
              sx={{ 
                px: { xs: 3, md: 4 }, 
                py: 1.5,
                width: { xs: '100%', sm: 'auto' },
                fontSize: { xs: '0.9rem', md: '1rem' }
              }}
            >
              Sign In
            </Button>
          </Box>
        )}
      </Box>

      {/* Banner Ad */}
      {bannerAds.length > 0 && (
        <Box sx={{ mb: 4, textAlign: 'center' }}>
          <div className="ad-banner">
            {/* Banner ad content would go here */}
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              Advertisement
            </Typography>
          </div>
        </Box>
      )}

      {/* Featured Videos */}
      <Typography variant="h4" sx={{ mb: 3, fontWeight: 'bold' }}>
        Featured Videos
      </Typography>
      
      <Grid container spacing={{ xs: 2, md: 3 }}>
        {videos.map((video) => (
          <Grid item xs={12} sm={6} md={4} xl={3} key={video._id}>
            <Card
              sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                cursor: 'pointer',
                transition: 'all 0.3s ease',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                },
              }}
              onClick={() => navigate(`/video/${video._id}`)}
            >
              <Box sx={{ position: 'relative' }}>
                <CardMedia
                  component="img"
                  height="200"
                  image={video.thumbnail || '/placeholder-video.jpg'}
                  alt={video.title}
                  sx={{ 
                    objectFit: 'cover',
                    height: { xs: 180, sm: 200 }
                  }}
                />
                <Box
                  sx={{
                    position: 'absolute',
                    top: 8,
                    right: 8,
                    bgcolor: 'rgba(0,0,0,0.7)',
                    color: 'white',
                    px: 1,
                    py: 0.5,
                    borderRadius: 1,
                    fontSize: '0.75rem',
                  }}
                >
                  {formatDuration(video.duration)}
                </Box>
                <Box
                  sx={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    opacity: 0,
                    transition: 'opacity 0.3s',
                    '&:hover': { opacity: 1 },
                  }}
                >
                  <PlayArrow sx={{ fontSize: 48, color: 'white' }} />
                </Box>
              </Box>
              
              <CardContent sx={{ flexGrow: 1, p: { xs: 1.5, md: 2 } }}>
                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 'bold',
                    mb: 1,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    fontSize: { xs: '1rem', md: '1.25rem' }
                  }}
                >
                  {video.title}
                </Typography>
                
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 2 }}
                >
                  by {video.createdBy.username}
                </Typography>
                
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                  <Visibility sx={{ fontSize: 16 }} />
                  <Typography variant="body2" color="text.secondary">
                    {formatViews(video.views)} views
                  </Typography>
                </Box>
                
                {video.monetization.type === 'subscription' && (
                  <Chip
                    label="Premium"
                    size="small"
                    className="subscription-badge"
                  />
                )}
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {videos.length === 0 && !loading && (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography variant="h6" color="text.secondary">
            No videos available at the moment.
          </Typography>
        </Box>
      )}
    </Container>
  );
};

export default HomePage;