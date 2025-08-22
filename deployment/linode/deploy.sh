#!/bin/bash

# AVScope Linode Deployment Script
set -e

echo "🚀 Starting AVScope deployment on Linode..."

# Check if required environment file exists
if [ ! -f ".env.production" ]; then
    echo "❌ Error: .env.production file not found"
    echo "Please create .env.production with your production environment variables"
    exit 1
fi

# Load environment variables
export $(cat .env.production | grep -v '^#' | xargs)

# Validate required Linode Object Storage variables
required_vars=(
    "LINODE_ACCESS_KEY_ID"
    "LINODE_SECRET_ACCESS_KEY" 
    "LINODE_REGION"
    "LINODE_BUCKET"
    "LINODE_ENDPOINT"
    "MONGODB_URI"
    "REDIS_URL"
    "JWT_SECRET"
)

for var in "${required_vars[@]}"; do
    if [ -z "${!var}" ]; then
        echo "❌ Error: $var is not set in .env.production"
        exit 1
    fi
done

echo "✅ Environment variables validated"

# Create necessary directories
mkdir -p logs
mkdir -p ssl

# Generate SSL certificate if not exists (using Let's Encrypt)
if [ ! -f "ssl/cert.pem" ]; then
    echo "📜 SSL certificates not found. Please add your SSL certificates to:"
    echo "  - ssl/cert.pem (certificate)"
    echo "  - ssl/key.pem (private key)"
    echo ""
    echo "For Let's Encrypt certificates, you can use certbot:"
    echo "  sudo certbot certonly --standalone -d your-domain.com"
    echo "  Then copy the files to the ssl/ directory"
fi

# Test Linode Object Storage connectivity
echo "🔗 Testing Linode Object Storage connectivity..."
if ! node -e "
const AWS = require('aws-sdk');
const s3 = new AWS.S3({
    accessKeyId: '$LINODE_ACCESS_KEY_ID',
    secretAccessKey: '$LINODE_SECRET_ACCESS_KEY',
    region: '$LINODE_REGION',
    endpoint: '$LINODE_ENDPOINT',
    s3ForcePathStyle: true
});
s3.headBucket({Bucket: '$LINODE_BUCKET'}).promise()
    .then(() => console.log('✅ Linode Object Storage connection successful'))
    .catch(err => { console.error('❌ Linode Object Storage connection failed:', err.message); process.exit(1); });
"; then
    echo "❌ Failed to connect to Linode Object Storage"
    exit 1
fi

# Build and start services
echo "🔨 Building and starting services..."
docker-compose -f deployment/linode/docker-compose.yml down
docker-compose -f deployment/linode/docker-compose.yml build --no-cache
docker-compose -f deployment/linode/docker-compose.yml up -d

# Wait for services to be ready
echo "⏳ Waiting for services to start..."
sleep 30

# Health check
echo "🏥 Performing health check..."
if curl -f http://localhost/health; then
    echo "✅ Deployment successful! AVScope is running on Linode"
    echo ""
    echo "📊 Service Status:"
    docker-compose -f deployment/linode/docker-compose.yml ps
    echo ""
    echo "📋 Next steps:"
    echo "1. Update your DNS to point to this server"
    echo "2. Configure SSL certificates in the ssl/ directory"
    echo "3. Update CORS_ORIGIN in your environment for frontend access"
    echo "4. Monitor logs with: docker-compose -f deployment/linode/docker-compose.yml logs -f"
else
    echo "❌ Health check failed. Check the logs:"
    docker-compose -f deployment/linode/docker-compose.yml logs
    exit 1
fi