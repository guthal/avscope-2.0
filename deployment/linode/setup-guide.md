# Linode Deployment Setup Guide

## Prerequisites

1. **Linode Account** with:
   - A Linode instance (Nanode 1GB minimum, recommend 4GB+ for production)
   - Object Storage enabled in your desired region

2. **Domain Name** pointed to your Linode server's IP address

3. **SSL Certificate** (Let's Encrypt recommended)

## Step 1: Create Linode Object Storage Bucket

1. Log into Linode Cloud Manager
2. Go to "Object Storage" in the sidebar
3. Click "Create Bucket"
4. Choose region (e.g., `us-east-1`)
5. Name your bucket (e.g., `avscope-production-media`)
6. Note down the endpoint URL (e.g., `https://us-east-1.linodeobjects.com`)

## Step 2: Generate Object Storage Access Keys

1. In Linode Cloud Manager, go to "Object Storage"
2. Click "Access Keys" tab
3. Click "Create Access Key"
4. Label it (e.g., "AVScope Production")
5. Select your bucket or leave "Limited Access" unchecked for full access
6. Save the **Access Key** and **Secret Key** - you won't see the secret again!

## Step 3: Set Up Your Linode Server

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Docker and Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# Install Docker Compose
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose

# Logout and login again for Docker group to take effect
```

## Step 4: Configure Environment

1. Copy your codebase to the server
2. Create `.env.production` from the example:

```bash
cp .env.production.example .env.production
```

3. Edit `.env.production` with your actual values:

### Required Linode Object Storage Values:
- `LINODE_ACCESS_KEY_ID`: From Step 2
- `LINODE_SECRET_ACCESS_KEY`: From Step 2  
- `LINODE_REGION`: Your bucket region (e.g., `us-east-1`)
- `LINODE_BUCKET`: Your bucket name
- `LINODE_ENDPOINT`: Your bucket endpoint URL

### Required Database Values:
- `MONGO_USERNAME`: Choose a strong username
- `MONGO_PASSWORD`: Generate a strong password
- `MONGODB_URI`: Update with your chosen credentials

### Required Security Values:
- `JWT_SECRET`: Generate a strong 32+ character secret
- `CORS_ORIGIN`: Your frontend domain (e.g., `https://your-domain.com`)

### Payment Gateway Values:
- Get production keys from Stripe and Razorpay dashboards
- Update webhook URLs to point to your domain

## Step 5: Set Up SSL Certificates

### Option A: Let's Encrypt (Recommended)
```bash
# Install certbot
sudo apt install certbot

# Get certificate (replace with your domain)
sudo certbot certonly --standalone -d your-domain.com

# Copy certificates to deployment directory
sudo cp /etc/letsencrypt/live/your-domain.com/fullchain.pem deployment/linode/ssl/cert.pem
sudo cp /etc/letsencrypt/live/your-domain.com/privkey.pem deployment/linode/ssl/key.pem
```

### Option B: Upload Your Own Certificates
```bash
# Create ssl directory
mkdir -p deployment/linode/ssl

# Copy your certificate files
cp your-certificate.pem deployment/linode/ssl/cert.pem
cp your-private-key.pem deployment/linode/ssl/key.pem
```

## Step 6: Deploy

```bash
# Make deployment script executable
chmod +x deployment/linode/deploy.sh

# Run deployment
./deployment/linode/deploy.sh
```

## Step 7: Verify Deployment

1. Check service status:
```bash
docker-compose -f deployment/linode/docker-compose.yml ps
```

2. View logs:
```bash
docker-compose -f deployment/linode/docker-compose.yml logs -f app
```

3. Test API:
```bash
curl https://your-domain.com/health
```

## Step 8: DNS Configuration

Update your domain's DNS records:
- **A Record**: `@` → Your Linode server IP
- **A Record**: `www` → Your Linode server IP  
- **CNAME Record**: `api` → `your-domain.com` (if using subdomain)

## Monitoring and Maintenance

### View Logs
```bash
# All services
docker-compose -f deployment/linode/docker-compose.yml logs -f

# Specific service
docker-compose -f deployment/linode/docker-compose.yml logs -f app
```

### Restart Services
```bash
docker-compose -f deployment/linode/docker-compose.yml restart
```

### Update Application
```bash
# Pull latest code
git pull origin main

# Redeploy
./deployment/linode/deploy.sh
```

### SSL Certificate Renewal
```bash
# Renew Let's Encrypt certificates
sudo certbot renew

# Copy renewed certificates
sudo cp /etc/letsencrypt/live/your-domain.com/fullchain.pem deployment/linode/ssl/cert.pem
sudo cp /etc/letsencrypt/live/your-domain.com/privkey.pem deployment/linode/ssl/key.pem

# Restart nginx
docker-compose -f deployment/linode/docker-compose.yml restart nginx
```

## Troubleshooting

### Object Storage Connection Issues
1. Verify access keys are correct
2. Check bucket name and region
3. Ensure endpoint URL is correct
4. Test connection manually:
```bash
node -e "
const AWS = require('aws-sdk');
const s3 = new AWS.S3({
  accessKeyId: 'your-key',
  secretAccessKey: 'your-secret', 
  endpoint: 'https://us-east-1.linodeobjects.com',
  s3ForcePathStyle: true
});
s3.listBuckets().promise().then(console.log).catch(console.error);
"
```

### Database Connection Issues
1. Check MongoDB credentials in `.env.production`
2. Verify MongoDB container is running
3. Check MongoDB logs:
```bash
docker-compose -f deployment/linode/docker-compose.yml logs mongodb
```

### SSL/HTTPS Issues
1. Verify certificate files exist and are readable
2. Check nginx configuration
3. Test certificate:
```bash
openssl x509 -in deployment/linode/ssl/cert.pem -text -noout
```