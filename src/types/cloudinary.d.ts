declare module 'cloudinary' {
  export const v2: {
    config(options: Record<string, unknown>): void;
    url(publicId: string, options?: Record<string, unknown>): string;
    uploader: {
      upload(file: string, options?: Record<string, unknown>): Promise<unknown>;
      destroy(publicId: string, options?: Record<string, unknown>): Promise<unknown>;
      rename(from: string, to: string, options?: Record<string, unknown>): Promise<unknown>;
    };
    api: {
      resource(publicId: string): Promise<{ secure_url: string }>;
    };
  };
}
