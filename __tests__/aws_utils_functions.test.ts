import { beforeEach, describe, expect, test, vi } from 'vitest';

const sdkState = vi.hoisted(() => ({
  send: vi.fn(),
  cognitoConfig: undefined as any,
  s3Config: undefined as any,
  idInput: undefined as any,
  credentialsInput: undefined as any,
}));

vi.mock('@aws-sdk/client-cognito-identity', () => ({
  CognitoIdentityClient: class {
    constructor(config: any) {
      sdkState.cognitoConfig = config;
    }

    send = sdkState.send;
  },
  GetIdCommand: class {
    input: any;
    constructor(input: any) {
      this.input = input;
      sdkState.idInput = input;
    }
  },
  GetCredentialsForIdentityCommand: class {
    input: any;
    constructor(input: any) {
      this.input = input;
      sdkState.credentialsInput = input;
    }
  },
}));

vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class {
    constructor(config: any) {
      sdkState.s3Config = config;
    }
  },
}));

import { getAWSCredentials, getS3ClientFromCredentials } from '../src/lib/aws-utils.mts';

const creds = {
  AccessKeyId: 'access-key',
  SecretKey: 'secret-key',
  SessionToken: 'session-token',
};

beforeEach(() => {
  vi.clearAllMocks();
  sdkState.send.mockReset();
  sdkState.cognitoConfig = undefined;
  sdkState.s3Config = undefined;
  sdkState.idInput = undefined;
  sdkState.credentialsInput = undefined;
});

describe('AWS utility functions', () => {
  test('gets an identity then requests credentials using the supplied token', async () => {
    const credentialsResponse = { Credentials: creds };
    sdkState.send
      .mockResolvedValueOnce({ IdentityId: 'identity-1' })
      .mockResolvedValueOnce(credentialsResponse);

    await expect(getAWSCredentials('id-token')).resolves.toBe(credentialsResponse);
    expect(sdkState.cognitoConfig).toEqual({ region: 'eu-west-1' });
    expect(sdkState.idInput).toEqual({
      IdentityPoolId: 'eu-west-1:5110b2a1-6761-40f9-bd39-3d00bf8f5629',
      Logins: { 'dev-uf87e942.eu.auth0.com': 'id-token' },
    });
    expect(sdkState.credentialsInput).toEqual({
      IdentityId: 'identity-1',
      Logins: { 'dev-uf87e942.eu.auth0.com': 'id-token' },
    });
    expect(sdkState.send).toHaveBeenCalledTimes(2);
  });

  test('constructs an S3 client from valid credentials and rejects incomplete credentials', () => {
    expect(getS3ClientFromCredentials({ Credentials: creds })).toBeInstanceOf(Object);
    expect(sdkState.s3Config).toEqual({
      region: 'eu-west-1',
      credentials: {
        accessKeyId: 'access-key',
        secretAccessKey: 'secret-key',
        sessionToken: 'session-token',
      },
    });

    expect(() => getS3ClientFromCredentials({ Credentials: { ...creds, SecretKey: undefined } }))
      .toThrow('Failed to get credentials');
  });
});
