import React from 'react';
import { Box, Typography, Container, Grid, Link, Divider } from '@mui/material';

const Footer: React.FC = () => {
  return (
    <Box
      component="footer"
      sx={{
        bgcolor: '#161b22',
        color: 'text.secondary',
        py: { xs: 3, md: 4 },
        mt: 'auto',
        borderTop: '1px solid rgba(240, 246, 252, 0.1)',
      }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={{ xs: 2, md: 4 }}>
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="h6" color="text.primary" gutterBottom>
              AVScope
            </Typography>
            <Typography variant="body2">
              Premium video streaming platform with DRM protection and smart advertisement integration.
            </Typography>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="h6" color="text.primary" gutterBottom>
              Platform
            </Typography>
            <Link href="#" variant="body2" display="block" sx={{ mb: 1 }}>
              Browse Videos
            </Link>
            <Link href="#" variant="body2" display="block" sx={{ mb: 1 }}>
              Upload Content
            </Link>
            <Link href="#" variant="body2" display="block" sx={{ mb: 1 }}>
              Subscription Plans
            </Link>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="h6" color="text.primary" gutterBottom>
              Support
            </Typography>
            <Link href="#" variant="body2" display="block" sx={{ mb: 1 }}>
              Help Center
            </Link>
            <Link href="#" variant="body2" display="block" sx={{ mb: 1 }}>
              Contact Us
            </Link>
            <Link href="#" variant="body2" display="block" sx={{ mb: 1 }}>
              Community Guidelines
            </Link>
          </Grid>
          
          <Grid item xs={12} sm={6} md={3}>
            <Typography variant="h6" color="text.primary" gutterBottom>
              Legal
            </Typography>
            <Link href="#" variant="body2" display="block" sx={{ mb: 1 }}>
              Privacy Policy
            </Link>
            <Link href="#" variant="body2" display="block" sx={{ mb: 1 }}>
              Terms of Service
            </Link>
            <Link href="#" variant="body2" display="block" sx={{ mb: 1 }}>
              DMCA Policy
            </Link>
          </Grid>
        </Grid>
        
        <Divider sx={{ my: 3, borderColor: 'rgba(240, 246, 252, 0.1)' }} />
        
        <Box
          sx={{
            display: 'flex',
            justifyContent: { xs: 'center', md: 'space-between' },
            alignItems: 'center',
            flexDirection: { xs: 'column', md: 'row' },
            gap: { xs: 1, md: 0 },
            textAlign: { xs: 'center', md: 'left' },
          }}
        >
          <Typography variant="body2" color="text.secondary">
            © 2024 AVScope. All rights reserved.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Built with ♥ for content creators and viewers
          </Typography>
        </Box>
      </Container>
    </Box>
  );
};

export default Footer;