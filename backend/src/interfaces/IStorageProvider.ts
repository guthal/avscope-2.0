export interface IStorageProvider {
  uploadFile(filePath: string, key: string): Promise<string>;
  getSignedUrl(key: string, expires?: number): string;
  deleteFile(key: string): Promise<void>;
  getProviderName(): string;
}

export interface StorageConfig {
  provider: 'aws' | 'linode';
  aws?: {
    accessKeyId: string;
    secretAccessKey: string;
    region: string;
    bucket: string;
  };
  linode?: {
    accessKeyId: string;
    secretAccessKey: string;
    region: string;
    bucket: string;
    endpoint: string;
  };
}

export interface VideoMetadata {
  duration: number;
  size: number;
  bitrate: number;
  resolution: string;
  fps: number;
  codec: string;
  aspectRatio: string;
}