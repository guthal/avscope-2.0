import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      const refreshToken = localStorage.getItem('refreshToken');
      if (refreshToken) {
        try {
          const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
            refreshToken,
          });
          
          const { accessToken } = response.data.data;
          localStorage.setItem('accessToken', accessToken);
          
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        } catch (refreshError) {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          window.location.href = '/login';
        }
      } else {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (credentials: { email: string; password: string }) =>
    api.post('/auth/login', credentials),
  
  register: (userData: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    username: string;
  }) => api.post('/auth/register', userData),
  
  getProfile: () => api.get('/auth/profile'),
  
  updateProfile: (userData: any) => api.put('/auth/profile', userData),
  
  applyForFilmmaker: (applicationData: any) => 
    api.post('/auth/apply-filmmaker', applicationData),
};

// Videos API
export const videosAPI = {
  getVideos: (params?: any) => api.get('/videos', { params }),
  
  getVideoById: (id: string, params?: any) => api.get(`/videos/${id}`, { params }),
  
  uploadVideo: (formData: FormData) => 
    api.post('/videos/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  
  updateVideo: (id: string, data: any) => api.put(`/videos/${id}`, data),
  
  deleteVideo: (id: string) => api.delete(`/videos/${id}`),
};

// Subscription API
export const subscriptionAPI = {
  getPlans: (country?: string) => 
    api.get('/subscriptions/plans', { params: { country } }),
  
  subscribe: (data: any) => api.post('/subscriptions/subscribe', data),
  
  getSubscription: () => api.get('/subscriptions/current'),
  
  cancelSubscription: () => api.post('/subscriptions/cancel'),
  
  resumeSubscription: () => api.post('/subscriptions/resume'),
  
  updatePaymentMethod: (data: any) => 
    api.put('/subscriptions/payment-method', data),
  
  getPortalUrl: (returnUrl?: string) => 
    api.post('/subscriptions/portal', { returnUrl }),
  
  verifyPayment: (data: any) => api.post('/subscriptions/verify-payment', data),
};

// Ads API
export const adsAPI = {
  getAds: (params: {
    videoId: string;
    adType: string;
    sessionId: string;
    deviceType?: string;
  }) => api.get('/ads/serve', { params }),
  
  getBannerAds: (params: {
    pageType: string;
    categoryId?: string;
    sessionId: string;
  }) => api.get('/ads/banner', { params }),
  
  getOverlayAds: (params: {
    videoId: string;
    sessionId: string;
  }) => api.get('/ads/overlay', { params }),
  
  trackImpression: (trackingId: string) => 
    api.get(`/ads/track/impression/${trackingId}`),
  
  trackClick: (trackingId: string) => 
    api.get(`/ads/track/click/${trackingId}`),
  
  trackCompletion: (data: { trackingId: string; watchTime?: number }) => 
    api.post('/ads/track/completion', data),
};

export default api;