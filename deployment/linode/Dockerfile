# Use Node.js 18 Alpine as base image
FROM node:18-alpine

# Install FFmpeg for video processing
RUN apk add --no-cache ffmpeg

# Set working directory
WORKDIR /app

# Copy package files
COPY backend/package*.json ./backend/
COPY package*.json ./

# Install ALL dependencies (including dev dependencies for build)
RUN cd backend && npm ci

# Copy backend source code
COPY backend/ ./backend/

# Build the application
RUN cd backend && npm run build

# Remove dev dependencies after build (optional, saves space)
RUN cd backend && npm prune --production

# Create logs directory
RUN mkdir -p logs

# Expose port
EXPOSE 5000

# Set NODE_ENV
ENV NODE_ENV=production

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node backend/dist/health-check.js || exit 1

# Start the application
CMD ["node", "backend/dist/index.js"]