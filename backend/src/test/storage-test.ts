#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { StorageFactory } from '../services/storage/StorageFactory';
import { AwsStorageProvider } from '../services/storage/AwsStorageProvider';
import { LinodeStorageProvider } from '../services/storage/LinodeStorageProvider';

// Test file content
const testContent = 'This is a test file for storage provider verification';
const testFileName = 'storage-test.txt';
const testFilePath = path.join('/tmp', testFileName);

async function createTestFile(): Promise<void> {
  await fs.promises.writeFile(testFilePath, testContent);
  console.log(`✅ Created test file: ${testFilePath}`);
}

async function cleanupTestFile(): Promise<void> {
  try {
    await fs.promises.unlink(testFilePath);
    console.log(`🧹 Cleaned up test file: ${testFilePath}`);
  } catch (error) {
    // File might not exist, ignore
  }
}

async function testStorageProvider(providerName: string, provider: any): Promise<boolean> {
  console.log(`\n🧪 Testing ${providerName} Storage Provider...`);
  
  try {
    const testKey = `test/${Date.now()}-${testFileName}`;
    
    // Test upload
    console.log(`📤 Uploading file with key: ${testKey}`);
    const uploadUrl = await provider.uploadFile(testFilePath, testKey);
    console.log(`✅ Upload successful: ${uploadUrl}`);
    
    // Test signed URL generation
    console.log(`🔗 Generating signed URL...`);
    const signedUrl = provider.getSignedUrl(testKey, 3600);
    console.log(`✅ Signed URL generated: ${signedUrl.substring(0, 50)}...`);
    
    // Test delete
    console.log(`🗑️ Deleting file...`);
    await provider.deleteFile(testKey);
    console.log(`✅ Delete successful`);
    
    console.log(`✅ ${providerName} storage provider test passed!`);
    return true;
    
  } catch (error) {
    console.error(`❌ ${providerName} storage provider test failed:`, error);
    return false;
  }
}

async function testBothProviders(): Promise<void> {
  console.log('🚀 Starting storage provider tests...\n');
  
  await createTestFile();
  
  let awsSuccess = false;
  let linodeSuccess = false;
  
  // Test AWS provider (if configured)
  try {
    const awsConfig = {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
      region: process.env.AWS_REGION || 'us-east-1',
      bucket: process.env.AWS_S3_BUCKET || '',
    };
    
    if (awsConfig.accessKeyId && awsConfig.secretAccessKey && awsConfig.bucket) {
      const awsProvider = new AwsStorageProvider(awsConfig);
      awsSuccess = await testStorageProvider('AWS S3', awsProvider);
    } else {
      console.log('\n⚠️ AWS S3 configuration not found, skipping AWS test');
    }
  } catch (error) {
    console.error('\n❌ AWS S3 provider initialization failed:', error);
  }
  
  // Test Linode provider (if configured)
  try {
    const linodeConfig = {
      accessKeyId: process.env.LINODE_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.LINODE_SECRET_ACCESS_KEY || '',
      region: process.env.LINODE_REGION || 'us-east-1',
      bucket: process.env.LINODE_BUCKET || '',
      endpoint: process.env.LINODE_ENDPOINT || '',
    };
    
    if (linodeConfig.accessKeyId && linodeConfig.secretAccessKey && linodeConfig.bucket && linodeConfig.endpoint) {
      const linodeProvider = new LinodeStorageProvider(linodeConfig);
      linodeSuccess = await testStorageProvider('Linode Object Storage', linodeProvider);
    } else {
      console.log('\n⚠️ Linode Object Storage configuration not found, skipping Linode test');
    }
  } catch (error) {
    console.error('\n❌ Linode Object Storage provider initialization failed:', error);
  }
  
  // Test factory with current environment
  try {
    console.log('\n🏭 Testing StorageFactory with current environment...');
    const currentProvider = StorageFactory.getStorageProvider();
    const factorySuccess = await testStorageProvider(`Factory (${currentProvider.getProviderName()})`, currentProvider);
    
    if (factorySuccess) {
      console.log('✅ Storage factory test passed!');
    }
  } catch (error) {
    console.error('\n❌ Storage factory test failed:', error);
  }
  
  await cleanupTestFile();
  
  // Summary
  console.log('\n📊 Test Summary:');
  console.log(`AWS S3: ${awsSuccess ? '✅ PASSED' : '❌ FAILED/SKIPPED'}`);
  console.log(`Linode Object Storage: ${linodeSuccess ? '✅ PASSED' : '❌ FAILED/SKIPPED'}`);
  
  if (!awsSuccess && !linodeSuccess) {
    console.log('\n❌ No storage providers were successfully tested. Please check your configuration.');
    process.exit(1);
  } else {
    console.log('\n🎉 Storage abstraction layer is working correctly!');
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  // Load environment variables
  require('dotenv').config();
  
  testBothProviders().catch((error) => {
    console.error('Test execution failed:', error);
    process.exit(1);
  });
}