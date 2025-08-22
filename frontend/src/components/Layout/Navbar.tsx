import React, { useState } from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Avatar,
  Box,
  useMediaQuery,
  useTheme,
  Drawer,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Divider,
} from '@mui/material';
import {
  Menu as MenuIcon,
  AccountCircle,
  VideoLibrary,
  Subscriptions,
  ExitToApp,
} from '@mui/icons-material';
import { useNavigate, Link } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '../../store/store';
import { logout } from '../../store/slices/authSlice';

const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  
  const { isAuthenticated, user } = useSelector((state: RootState) => state.auth);
  
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleProfileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = () => {
    dispatch(logout());
    handleMenuClose();
    navigate('/');
  };

  const handleMobileMenuToggle = () => {
    setMobileMenuOpen(!mobileMenuOpen);
  };

  const menuItems = isAuthenticated ? [
    { label: 'Profile', icon: <AccountCircle />, path: '/profile' },
    { label: 'Subscription', icon: <Subscriptions />, path: '/subscription' },
    ...(user?.role === 'creator' ? [
      { label: 'My Videos', icon: <VideoLibrary />, path: '/my-videos' },
      { label: 'Upload Video', icon: <VideoLibrary />, path: '/upload' },
    ] : [
      { label: 'Become Filmmaker', icon: <VideoLibrary />, path: '/apply-filmmaker' },
    ]),
  ] : [];

  return (
    <AppBar position="fixed" elevation={0}>
      <Toolbar>
        {/* Logo */}
        <Typography
          variant="h6"
          component={Link}
          to="/"
          sx={{
            flexGrow: 1,
            textDecoration: 'none',
            color: 'inherit',
            fontWeight: 'bold',
            fontSize: { xs: '1.2rem', md: '1.5rem' },
            background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
            backgroundClip: 'text',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          AVScope
        </Typography>

        {/* Desktop Navigation */}
        {!isMobile && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {isAuthenticated ? (
              <>
                <Button
                  color="inherit"
                  component={Link}
                  to="/browse"
                  sx={{ textTransform: 'none' }}
                >
                  Browse
                </Button>
                {user?.role === 'creator' ? (
                  <Button
                    color="inherit"
                    component={Link}
                    to="/my-videos"
                    sx={{ textTransform: 'none' }}
                  >
                    My Videos
                  </Button>
                ) : (
                  <Button
                    color="inherit"
                    component={Link}
                    to="/apply-filmmaker"
                    sx={{ textTransform: 'none' }}
                  >
                    Become Filmmaker
                  </Button>
                )}
                <Button
                  color="inherit"
                  component={Link}
                  to="/subscription"
                  sx={{ textTransform: 'none' }}
                >
                  Subscription
                </Button>
                
                {/* Profile Menu */}
                <IconButton
                  size="large"
                  edge="end"
                  aria-label="account of current user"
                  aria-controls="profile-menu"
                  aria-haspopup="true"
                  onClick={handleProfileMenuOpen}
                  color="inherit"
                >
                  {user?.avatar ? (
                    <Avatar src={user.avatar} sx={{ width: 32, height: 32 }} />
                  ) : (
                    <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main' }}>
                      {user?.firstName?.charAt(0)}
                    </Avatar>
                  )}
                </IconButton>
              </>
            ) : (
              <>
                <Button
                  color="inherit"
                  component={Link}
                  to="/login"
                  sx={{ textTransform: 'none' }}
                >
                  Login
                </Button>
                <Button
                  variant="contained"
                  component={Link}
                  to="/register"
                  sx={{
                    textTransform: 'none',
                    background: 'linear-gradient(45deg, #ff6b6b, #4ecdc4)',
                  }}
                >
                  Sign Up
                </Button>
              </>
            )}
          </Box>
        )}

        {/* Mobile Menu */}
        {isMobile && (
          <>
            {isAuthenticated && (
              <IconButton
                size="large"
                edge="end"
                aria-label="account of current user"
                aria-controls="profile-menu"
                aria-haspopup="true"
                onClick={handleProfileMenuOpen}
                color="inherit"
                sx={{ mr: 1 }}
              >
                {user?.avatar ? (
                  <Avatar src={user.avatar} sx={{ width: 28, height: 28 }} />
                ) : (
                  <Avatar sx={{ width: 28, height: 28, bgcolor: 'primary.main', fontSize: '0.9rem' }}>
                    {user?.firstName?.charAt(0)}
                  </Avatar>
                )}
              </IconButton>
            )}
            <IconButton
              size="large"
              edge="start"
              color="inherit"
              aria-label="menu"
              onClick={handleMobileMenuToggle}
            >
              <MenuIcon />
            </IconButton>
          </>
        )}

        {/* Profile Menu */}
        <Menu
          id="profile-menu"
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          anchorOrigin={{
            vertical: 'bottom',
            horizontal: 'right',
          }}
          transformOrigin={{
            vertical: 'top',
            horizontal: 'right',
          }}
        >
          {menuItems.map((item) => (
            <MenuItem
              key={item.path}
              onClick={() => {
                navigate(item.path);
                handleMenuClose();
              }}
            >
              {item.icon}
              <Typography sx={{ ml: 1 }}>{item.label}</Typography>
            </MenuItem>
          ))}
          <MenuItem onClick={handleLogout}>
            <ExitToApp />
            <Typography sx={{ ml: 1 }}>Logout</Typography>
          </MenuItem>
        </Menu>

        {/* Mobile Drawer */}
        <Drawer
          anchor="right"
          open={mobileMenuOpen}
          onClose={() => setMobileMenuOpen(false)}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: 280,
              bgcolor: 'background.paper',
            },
          }}
        >
          <Box sx={{ pt: 2, pb: 1 }}>
            <Typography variant="h6" sx={{ px: 3, fontWeight: 'bold' }}>
              AVScope
            </Typography>
          </Box>
          <Divider />
          
          <List>
            {isAuthenticated ? (
              <>
                <ListItem button onClick={() => { navigate('/browse'); setMobileMenuOpen(false); }}>
                  <ListItemIcon><VideoLibrary /></ListItemIcon>
                  <ListItemText primary="Browse" />
                </ListItem>
                
                {user?.role === 'creator' ? (
                  <>
                    <ListItem button onClick={() => { navigate('/my-videos'); setMobileMenuOpen(false); }}>
                      <ListItemIcon><VideoLibrary /></ListItemIcon>
                      <ListItemText primary="My Videos" />
                    </ListItem>
                    <ListItem button onClick={() => { navigate('/upload'); setMobileMenuOpen(false); }}>
                      <ListItemIcon><VideoLibrary /></ListItemIcon>
                      <ListItemText primary="Upload Video" />
                    </ListItem>
                  </>
                ) : (
                  <ListItem button onClick={() => { navigate('/apply-filmmaker'); setMobileMenuOpen(false); }}>
                    <ListItemIcon><VideoLibrary /></ListItemIcon>
                    <ListItemText primary="Become Filmmaker" />
                  </ListItem>
                )}
                
                <ListItem button onClick={() => { navigate('/subscription'); setMobileMenuOpen(false); }}>
                  <ListItemIcon><Subscriptions /></ListItemIcon>
                  <ListItemText primary="Subscription" />
                </ListItem>
                
                <ListItem button onClick={() => { navigate('/profile'); setMobileMenuOpen(false); }}>
                  <ListItemIcon><AccountCircle /></ListItemIcon>
                  <ListItemText primary="Profile" />
                </ListItem>
                
                <Divider sx={{ my: 1 }} />
                
                <ListItem button onClick={() => { handleLogout(); setMobileMenuOpen(false); }}>
                  <ListItemIcon><ExitToApp /></ListItemIcon>
                  <ListItemText primary="Logout" />
                </ListItem>
              </>
            ) : (
              <>
                <ListItem button onClick={() => { navigate('/login'); setMobileMenuOpen(false); }}>
                  <ListItemText primary="Login" />
                </ListItem>
                <ListItem button onClick={() => { navigate('/register'); setMobileMenuOpen(false); }}>
                  <ListItemText primary="Sign Up" />
                </ListItem>
              </>
            )}
          </List>
        </Drawer>
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;