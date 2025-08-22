import { IStorageProvider, StorageConfig } from '../../interfaces/IStorageProvider';
import { AwsStorageProvider } from './AwsStorageProvider';
import { LinodeStorageProvider } from './LinodeStorageProvider';
import { logger } from '../../config/logger';

export class StorageFactory {
  private static instance: IStorageProvider;

  static getStorageProvider(): IStorageProvider {
    if (!this.instance) {
      this.instance = this.createStorageProvider();
    }
    return this.instance;
  }

  private static createStorageProvider(): IStorageProvider {
    const config = this.getStorageConfig();
    
    switch (config.provider) {
      case 'aws':
        if (!config.aws) {
          throw new Error('AWS configuration is required when provider is set to aws');
        }
        logger.info('Initializing AWS S3 storage provider');
        return new AwsStorageProvider(config.aws);
        
      case 'linode':
        if (!config.linode) {
          throw new Error('Linode configuration is required when provider is set to linode');
        }
        logger.info('Initializing Linode Object Storage provider');
        return new LinodeStorageProvider(config.linode);
        
      default:
        throw new Error(`Unsupported storage provider: ${config.provider}`);
    }
  }

  private static getStorageConfig(): StorageConfig {
    const provider = (process.env.STORAGE_PROVIDER || 'aws') as 'aws' | 'linode';
    
    if (provider === 'aws') {
      return {
        provider: 'aws',
        aws: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
          region: process.env.AWS_REGION || 'us-east-1',
          bucket: process.env.AWS_S3_BUCKET!,
        },
      };
    } else if (provider === 'linode') {
      return {
        provider: 'linode',
        linode: {
          accessKeyId: process.env.LINODE_ACCESS_KEY_ID!,
          secretAccessKey: process.env.LINODE_SECRET_ACCESS_KEY!,
          region: process.env.LINODE_REGION || 'us-east-1',
          bucket: process.env.LINODE_BUCKET!,
          endpoint: process.env.LINODE_ENDPOINT!,
        },
      };
    }
    
    throw new Error(`Invalid storage provider: ${provider}`);
  }

  // For testing purposes - allows switching providers at runtime
  static setStorageProvider(provider: IStorageProvider): void {
    this.instance = provider;
  }

  // Reset singleton instance - useful for testing
  static reset(): void {
    this.instance = undefined as any;
  }
}