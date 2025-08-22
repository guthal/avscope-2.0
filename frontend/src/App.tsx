import React, { useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Box } from '@mui/material';
import { useDispatch } from 'react-redux';

import Navbar from './components/Layout/Navbar';
import Footer from './components/Layout/Footer';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import VideoPage from './pages/VideoPage';
import ProfilePage from './pages/ProfilePage';
import SubscriptionPage from './pages/SubscriptionPage';
import FilmmakerApplicationPage from './pages/FilmmakerApplicationPage';
import UploadVideoPage from './pages/UploadVideoPage';
import MyVideosPage from './pages/MyVideosPage';
import ProtectedRoute from './components/Auth/ProtectedRoute';
import { checkAuthStatus } from './store/slices/authSlice';
import './App.css';

function App() {
  const dispatch = useDispatch();

  useEffect(() => {
    // Check if user is authenticated on app start
    dispatch(checkAuthStatus() as any);
  }, [dispatch]);

  return (
    <Box sx={{ 
      display: 'flex', 
      flexDirection: 'column', 
      minHeight: '100vh',
      backgroundColor: '#0d1117'
    }}>
      <Navbar />
      
      <Box component="main" sx={{ 
        flexGrow: 1, 
        pt: { xs: 8, sm: 9 }, // Account for navbar height
        backgroundColor: '#0d1117',
        color: 'white'
      }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/video/:id" element={<VideoPage />} />
          
          {/* Protected Routes */}
          <Route path="/profile" element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          } />
          <Route path="/subscription" element={
            <ProtectedRoute>
              <SubscriptionPage />
            </ProtectedRoute>
          } />
          <Route path="/apply-filmmaker" element={
            <ProtectedRoute>
              <FilmmakerApplicationPage />
            </ProtectedRoute>
          } />
          <Route path="/upload" element={
            <ProtectedRoute>
              <UploadVideoPage />
            </ProtectedRoute>
          } />
          <Route path="/my-videos" element={
            <ProtectedRoute>
              <MyVideosPage />
            </ProtectedRoute>
          } />
        </Routes>
      </Box>
      
      <Footer />
    </Box>
  );
}

export default App;