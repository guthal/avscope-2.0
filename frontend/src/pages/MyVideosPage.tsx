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
  IconButton,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Fab,
} from '@mui/material';
import {
  VideoLibrary,
  Add,
  MoreVert,
  Edit,
  Delete,
  Visibility,
  Analytics,
  PlayArrow,
} from '@mui/icons-material';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { RootState } from '../store/store';
import { fetchVideos } from '../store/slices/videoSlice';
import { videosAPI } from '../services/api';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';

const MyVideosPage: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { videos, loading } = useSelector((state: RootState) => state.videos);
  const { user } = useSelector((state: RootState) => state.auth);
  
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedVideo, setSelectedVideo] = useState<any>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  useEffect(() => {
    // Check if user is a creator
    if (user?.role !== 'creator' && user?.role !== 'admin') {
      toast.error('Access denied');
      navigate('/');
      return;
    }

    // Fetch user's videos
    fetchUserVideos();
  }, [user, navigate]);

  const fetchUserVideos = () => {
    // This would need to be implemented in the backend - fetch videos by current user
    dispatch(fetchVideos({ createdBy: user?._id, limit: 50 }) as any);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, video: any) => {
    setAnchorEl(event.currentTarget);
    setSelectedVideo(video);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedVideo(null);
  };

  const handleDeleteClick = () => {
    setDeleteDialogOpen(true);
    handleMenuClose();
  };

  const handleDeleteConfirm = async () => {
    if (!selectedVideo) return;

    try {
      await videosAPI.deleteVideo(selectedVideo._id);
      toast.success('Video deleted successfully');
      fetchUserVideos(); // Refresh the list
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to delete video');
    } finally {
      setDeleteDialogOpen(false);
      setSelectedVideo(null);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'published': return 'success';
      case 'processing': return 'warning';
      case 'draft': return 'default';
      case 'rejected': return 'error';
      default: return 'default';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'published': return 'Live';
      case 'processing': return 'Processing';
      case 'draft': return 'Draft';
      case 'rejected': return 'Rejected';
      default: return status;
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
    <>
      <Helmet>
        <title>My Videos - AVScope</title>
        <meta name="description" content="Manage your uploaded video content" />
      </Helmet>
      
      <Container maxWidth="xl" sx={{ py: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
          <Typography
            variant="h4"
            sx={{
              fontWeight: 'bold',
              background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            <VideoLibrary sx={{ mr: 2, verticalAlign: 'middle' }} />
            My Videos ({videos.length})
          </Typography>

          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => navigate('/upload')}
            sx={{
              background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
              '&:hover': {
                background: 'linear-gradient(45deg, #e55555, #3baea0)',
              },
            }}
          >
            Upload New Video
          </Button>
        </Box>

        {videos.length === 0 ? (
          <Box
            sx={{
              textAlign: 'center',
              py: 8,
              border: '2px dashed',
              borderColor: 'grey.500',
              borderRadius: 2,
            }}
          >
            <VideoLibrary sx={{ fontSize: 64, color: 'grey.500', mb: 2 }} />
            <Typography variant="h6" gutterBottom>
              No videos uploaded yet
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Start building your content library by uploading your first video
            </Typography>
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => navigate('/upload')}
              sx={{
                background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
              }}
            >
              Upload Your First Video
            </Button>
          </Box>
        ) : (
          <Grid container spacing={3}>
            {videos.map((video) => (
              <Grid item xs={12} sm={6} md={4} lg={3} key={video._id}>
                <Card
                  sx={{
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    transition: 'all 0.3s ease',
                    '&:hover': {
                      transform: 'translateY(-4px)',
                      boxShadow: '0 8px 24px rgba(0,0,0,0.3)',
                    },
                  }}
                >
                  <Box sx={{ position: 'relative' }}>
                    <CardMedia
                      component="img"
                      height="200"
                      image={video.thumbnail || '/placeholder-video.jpg'}
                      alt={video.title}
                      sx={{ objectFit: 'cover' }}
                    />
                    
                    {/* Status Badge */}
                    <Chip
                      label={getStatusLabel(video.status)}
                      color={getStatusColor(video.status) as any}
                      size="small"
                      sx={{
                        position: 'absolute',
                        top: 8,
                        left: 8,
                        backgroundColor: 'rgba(0,0,0,0.7)',
                      }}
                    />

                    {/* Duration */}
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

                    {/* Menu Button */}
                    <IconButton
                      sx={{
                        position: 'absolute',
                        bottom: 8,
                        right: 8,
                        bgcolor: 'rgba(0,0,0,0.7)',
                        color: 'white',
                        '&:hover': {
                          bgcolor: 'rgba(0,0,0,0.9)',
                        },
                      }}
                      onClick={(e) => handleMenuOpen(e, video)}
                    >
                      <MoreVert />
                    </IconButton>

                    {/* Play Button Overlay */}
                    <Box
                      sx={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        opacity: 0,
                        transition: 'opacity 0.3s',
                        cursor: 'pointer',
                        '&:hover': { opacity: 1 },
                      }}
                      onClick={() => navigate(`/video/${video._id}`)}
                    >
                      <PlayArrow sx={{ fontSize: 48, color: 'white' }} />
                    </Box>
                  </Box>
                  
                  <CardContent sx={{ flexGrow: 1, p: 2 }}>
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
                      }}
                    >
                      {video.title}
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
                        sx={{ mb: 1 }}
                      />
                    )}

                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                      }}
                    >
                      {video.description}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}

        {/* Video Actions Menu */}
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
        >
          <MenuItem onClick={() => {
            navigate(`/video/${selectedVideo?._id}`);
            handleMenuClose();
          }}>
            <PlayArrow sx={{ mr: 1 }} />
            Watch
          </MenuItem>
          <MenuItem onClick={() => {
            navigate(`/video/${selectedVideo?._id}/edit`);
            handleMenuClose();
          }}>
            <Edit sx={{ mr: 1 }} />
            Edit
          </MenuItem>
          <MenuItem onClick={() => {
            navigate(`/video/${selectedVideo?._id}/analytics`);
            handleMenuClose();
          }}>
            <Analytics sx={{ mr: 1 }} />
            Analytics
          </MenuItem>
          <MenuItem onClick={handleDeleteClick} sx={{ color: 'error.main' }}>
            <Delete sx={{ mr: 1 }} />
            Delete
          </MenuItem>
        </Menu>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
          <DialogTitle>Delete Video</DialogTitle>
          <DialogContent>
            <Typography>
              Are you sure you want to delete "{selectedVideo?.title}"? This action cannot be undone.
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleDeleteConfirm} color="error" variant="contained">
              Delete
            </Button>
          </DialogActions>
        </Dialog>

        {/* Floating Action Button */}
        <Fab
          color="primary"
          aria-label="upload video"
          sx={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
            '&:hover': {
              background: 'linear-gradient(45deg, #e55555, #3baea0)',
            },
          }}
          onClick={() => navigate('/upload')}
        >
          <Add />
        </Fab>
      </Container>
    </>
  );
};

export default MyVideosPage;