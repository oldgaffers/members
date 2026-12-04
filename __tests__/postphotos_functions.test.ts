import { beforeEach, describe, expect, test, vi } from 'vitest';

const photoState = vi.hoisted(() => ({
  credentials: undefined as any,
  getCredentials: vi.fn(),
  s3Client: vi.fn(),
  signedUrl: vi.fn(),
  uploadOptions: [] as any[],
  progressHandler: undefined as ((progress: any) => void) | undefined,
  uuids: ['uuid-1', 'uuid-2'],
}));

vi.mock('@aws-sdk/client-s3', () => ({
  GetObjectCommand: class {
    input: any;
    constructor(input: any) {
      this.input = input;
    }
  },
}));

vi.mock('@aws-sdk/lib-storage', () => ({
  Upload: class {
    constructor(options: any) {
      photoState.uploadOptions.push(options);
    }
    on(_event: string, handler: (progress: any) => void) {
      photoState.progressHandler = handler;
    }
  },
}));

vi.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: photoState.signedUrl,
}));

vi.mock('uuid', () => ({
  v4: () => photoState.uuids.shift(),
}));

vi.mock('../src/lib/aws-utils.mts', () => ({
  getAWSCredentials: photoState.getCredentials,
  getS3ClientFromCredentials: photoState.s3Client,
}));

import { getPrivateImage, postPhotos } from '../src/lib/postphotos';

const validCredentials = {
  Credentials: { AccessKeyId: 'key', SecretKey: 'secret', SessionToken: 'session' },
};

beforeEach(() => {
  vi.clearAllMocks();
  photoState.getCredentials.mockResolvedValue(validCredentials);
  photoState.s3Client.mockReturnValue({ client: 's3' });
  photoState.signedUrl.mockResolvedValue('https://signed.test/image');
  photoState.uploadOptions = [];
  photoState.progressHandler = undefined;
  photoState.uuids = ['uuid-1', 'uuid-2'];
});

describe('photo upload functions', () => {
  test('signs a private image URL after fetching AWS credentials', async () => {
    const getToken = vi.fn().mockResolvedValue('id-token');
    await expect(getPrivateImage(getToken, 'https://photos.test/folder/picture.jpg'))
      .resolves.toBe('https://signed.test/image');

    expect(getToken).toHaveBeenCalledOnce();
    expect(photoState.getCredentials).toHaveBeenCalledWith('id-token');
    expect(photoState.signedUrl).toHaveBeenCalledWith(
      { client: 's3' },
      expect.objectContaining({ input: { Bucket: 'photos', Key: 'folder/picture.jpg' } }),
      { expiresIn: 3600 },
    );
  });

  test('returns undefined for no files and uploads files with album metadata and progress', async () => {
    const getToken = vi.fn().mockResolvedValue('id-token');
    const setProgress = vi.fn();
    await expect(postPhotos(getToken, [], 'copyright', 'ada@example.test', 7, undefined, setProgress))
      .resolves.toBeUndefined();
    expect(getToken).not.toHaveBeenCalled();

    const files = [
      { name: 'one.jpg', type: 'image/jpeg' },
      { name: 'two.png', type: 'image/png' },
    ] as File[];
    await expect(postPhotos(getToken, files, 'copyright', 'ada@example.test', 7, 'album-1', setProgress))
      .resolves.toEqual([
        { uuid: 'uuid-1', contentType: 'image/jpeg' },
        { uuid: 'uuid-2', contentType: 'image/png' },
      ]);
    expect(photoState.uploadOptions).toHaveLength(2);
    expect(photoState.uploadOptions[0].params).toEqual({
      Bucket: 'boatregister-upload',
      Key: 'ada@example.test/one.jpg',
      ContentType: 'image/jpeg',
      Body: files[0],
      Metadata: { albumKey: 'album-1', copyright: 'copyright' },
    });
    photoState.progressHandler?.({ loaded: 1, total: 4 });
    expect(setProgress).toHaveBeenCalledWith(25);
  });

  test('uses individual-photo metadata and returns undefined when upload setup fails', async () => {
    const files = [{ name: 'boat.jpg', type: 'image/jpeg' }] as File[];
    const setProgress = vi.fn();
    await postPhotos(vi.fn().mockResolvedValue('token'), files, 'copyright', 'ada@example.test', 99, undefined, setProgress);
    expect(photoState.uploadOptions[0].params.Metadata).toEqual({ uuid: 'uuid-1', id: '99' });

    photoState.getCredentials.mockRejectedValueOnce(new Error('offline'));
    await expect(postPhotos(vi.fn().mockResolvedValue('token'), files, 'copyright', 'ada@example.test', 99, undefined, setProgress))
      .resolves.toBeUndefined();
  });

  test('rejects private image retrieval when credentials are incomplete', async () => {
    photoState.getCredentials.mockResolvedValueOnce({ Credentials: { AccessKeyId: 'key' } });
    await expect(getPrivateImage(vi.fn().mockResolvedValue('token'), 'https://photos.test/a.jpg'))
      .rejects.toThrow('Failed to get credentials');
  });
});
