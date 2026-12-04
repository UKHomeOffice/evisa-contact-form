'use strict';

jest.mock('node:crypto', () => ({
  ...jest.requireActual('node:crypto'),
  randomUUID: jest.fn()
}));
jest.mock('hof/lib/logger');
jest.mock('form-data');
jest.mock('../../../config');

const loggerFactory = require('hof/lib/logger');
const mockLogger = {
  error: jest.fn(),
  info: jest.fn()
};
loggerFactory.mockReturnValue(mockLogger);

const ImageUpload = require('../../../apps/evisa/models/image-upload');
const FormData = require('form-data');
const { randomUUID } = require('node:crypto');
const config = require('../../../config');

describe('ImageUpload model functions', () => {
  let imageUpload;

  beforeEach(() => {
    jest.clearAllMocks();

    randomUUID.mockReturnValue('test-uuid-12345');

    config.env = 'test';
    config.upload = {
      hostname: 'https://file-vault.example.com'
    };
    config.keycloak = {
      tokenUrl: 'https://keycloak.example.com/token',
      username: 'test-user',
      password: 'test-password',
      clientId: 'test-client',
      secret: 'test-secret'
    };

    loggerFactory.mockReturnValue(mockLogger);

    FormData.mockImplementation(() => ({
      append: jest.fn(),
      getHeaders: jest.fn(() => ({
        'content-type': 'multipart/form-data; boundary=boundary123'
      }))
    }));

    imageUpload = new ImageUpload({});
  });

  describe('constructor', () => {
    it('should initialize with a unique ID', () => {
      const newImageUpload = new ImageUpload({});
      expect(randomUUID).toHaveBeenCalled();
      expect(newImageUpload.get('id')).toBe('test-uuid-12345');
    });
  });

  describe('save() function', () => {
    beforeEach(() => {
      imageUpload.set('data', Buffer.from('test file content'));
      imageUpload.set('name', 'test-document.pdf');
      imageUpload.set('mimetype', 'application/pdf');
    });

    describe('hostname is not defined', () => {
      it('should throw error when hostname is not defined', () => {
        config.upload.hostname = '';

        expect(() => {
          imageUpload.save();
        }).toThrow('File-vault hostname is not defined');
        expect(mockLogger.error).toHaveBeenCalledWith('File-vault hostname is not defined');
      });

      it('should throw error when hostname is null', () => {
        config.upload.hostname = null;

        expect(() => {
          imageUpload.save();
        }).toThrow('File-vault hostname is not defined');
        expect(mockLogger.error).toHaveBeenCalledWith('File-vault hostname is not defined');
      });

      it('should throw error when hostname is undefined', () => {
        config.upload.hostname = undefined;

        expect(() => {
          imageUpload.save();
        }).toThrow('File-vault hostname is not defined');
        expect(mockLogger.error).toHaveBeenCalledWith('File-vault hostname is not defined');
      });
    });

    it('should construct POST request correctly with expected form data and headers', async () => {
      let capturedReqConf;
      imageUpload.request = jest.fn((reqConf, callback) => {
        capturedReqConf = reqConf;
        callback(null, { url: '/file/file/abc123' });
      });

      await imageUpload.save();

      expect(capturedReqConf.method).toBe('POST');
      expect(capturedReqConf.data).toBeDefined();
      expect(capturedReqConf.headers).toBeDefined();
      expect(capturedReqConf.headers['content-type']).toBe('multipart/form-data; boundary=boundary123');

      expect(FormData).toHaveBeenCalled();
      const formDataInstance = FormData.mock.results[FormData.mock.results.length - 1].value;
      expect(formDataInstance.append).toHaveBeenCalledWith(
        'document',
        Buffer.from('test file content'),
        {
          filename: 'test-document.pdf',
          contentType: 'application/pdf'
        }
      );
    });

    it('should reject with error message when request fails', async () => {
      imageUpload.request = jest.fn((reqConf, callback) => {
        callback(new Error('Network error'));
      });

      await expect(imageUpload.save()).rejects.toThrow('File upload failed: Network error');
      expect(mockLogger.error).toHaveBeenCalledWith(expect.stringContaining('File upload failed'));
    });

    it('should reject when response is empty object', async () => {
      imageUpload.request = jest.fn((reqConf, callback) => {
        callback(null, {});
      });

      await expect(imageUpload.save()).rejects.toThrow('Received empty or invalid response from file-vault');
      expect(mockLogger.error).toHaveBeenCalledWith('Received empty or invalid response from file-vault');
    });

    it('should reject when response is null', async () => {
      imageUpload.request = jest.fn((reqConf, callback) => {
        callback(null, null);
      });

      await expect(imageUpload.save()).rejects.toThrow('Received empty or invalid response from file-vault');
    });

    it('should reject when response is not an object', async () => {
      imageUpload.request = jest.fn((reqConf, callback) => {
        callback(null, 'string response');
      });

      await expect(imageUpload.save()).rejects.toThrow('Received empty or invalid response from file-vault');
    });

    it('should extract and transform S3 URL and query params correctly', async () => {
      imageUpload.request = jest.fn((reqConf, callback) => {
        callback(null, { url: '/file/file/my-document-id-123' });
      });

      await imageUpload.save();

      expect(imageUpload.get('s3Link')).toBe('/file/my-document-id-123');
      expect(imageUpload.get('generatedLink')).toBe('/file/generate-link/my-document-id-123');
    });

    it('should log response keys on success', async () => {
      imageUpload.request = jest.fn((reqConf, callback) => {
        callback(null, { url: '/file/file/doc-id', id: '123' });
      });

      await imageUpload.save();

      expect(mockLogger.info).toHaveBeenCalledWith(expect.stringContaining('Received response from file-vault'));
    });

    it('should unset data property after successful save', async () => {
      imageUpload.request = jest.fn((reqConf, callback) => {
        callback(null, { url: '/file/file/doc-id' });
      });

      await imageUpload.save();

      expect(imageUpload.get('data')).toBeUndefined();
    });

    it('should throw error when URL is undefined', async () => {
      imageUpload.request = jest.fn((reqConf, callback) => {
        callback(null, { url: undefined });
      });

      await expect(imageUpload.save()).rejects.toThrow('S3 Url undefined or unexpected format in response');
      expect(mockLogger.error).toHaveBeenCalledWith(expect.stringContaining('S3 Url undefined'));
    });

    it('should throw error when URL is null', async () => {
      imageUpload.request = jest.fn((reqConf, callback) => {
        callback(null, { url: null });
      });

      await expect(imageUpload.save()).rejects.toThrow('S3 Url undefined or unexpected format in response');
    });

    it('should log generated links when DEBUG mode is enabled', async () => {
      process.env.DEBUG = 'true';
      imageUpload.request = jest.fn((reqConf, callback) => {
        callback(null, { url: '/file/file/doc-123' });
      });

      await imageUpload.save();

      expect(mockLogger.info).toHaveBeenCalledWith(expect.objectContaining({
        generatedLink: '/file/generate-link/doc-123',
        s3Link: '/file/doc-123'
      }));

      delete process.env.DEBUG;
    });

    it('should not log generated links object when DEBUG mode is not enabled', async () => {
      mockLogger.info.mockClear();

      imageUpload.request = jest.fn((reqConf, callback) => {
        callback(null, { url: '/file/file/doc-123' });
      });

      await imageUpload.save();

      expect(mockLogger.info).not.toHaveBeenCalledWith(expect.objectContaining({
        generatedLink: '/file/generate-link/doc-123',
        s3Link: '/file/doc-123'
      }));
    });
  });

  describe('auth() function', () => {
    beforeEach(() => {
      imageUpload._request = jest.fn();
    });

    it('should construct correct token request', async () => {
      let capturedRequest;
      imageUpload._request = jest.fn(req => {
        capturedRequest = req;
        return Promise.resolve({ data: { access_token: 'token-12345' } });
      });

      await imageUpload.auth();

      expect(capturedRequest.url).toBe('https://keycloak.example.com/token');
      expect(capturedRequest.method).toBe('POST');
      expect(capturedRequest.headers['content-type']).toBe('application/x-www-form-urlencoded');
      expect(capturedRequest.data.grant_type).toBe('password');
    });

    it('should include correct credentials in token request', async () => {
      let capturedRequest;
      imageUpload._request = jest.fn(req => {
        capturedRequest = req;
        return Promise.resolve({ data: { access_token: 'token-12345' } });
      });

      await imageUpload.auth();

      expect(capturedRequest.data.username).toBe('test-user');
      expect(capturedRequest.data.password).toBe('test-password');
      expect(capturedRequest.data.client_id).toBe('test-client');
      expect(capturedRequest.data.client_secret).toBe('test-secret');
    });

    it('should return bearer token on success', async () => {
      imageUpload._request = jest.fn().mockResolvedValue({
        data: { access_token: 'my-access-token-xyz' }
      });

      const result = await imageUpload.auth();

      expect(result).toEqual({
        bearer: 'my-access-token-xyz'
      });
    });

    it('should log success message when token retrieved', async () => {
      imageUpload._request = jest.fn().mockResolvedValue({
        data: { access_token: 'token-123' }
      });

      await imageUpload.auth();

      expect(mockLogger.info).toHaveBeenCalledWith('Successfully retrieved access token');
    });

    it('should throw error when no access token in response', async () => {
      imageUpload._request = jest.fn().mockResolvedValue({
        data: { }
      });

      await expect(imageUpload.auth()).rejects.toThrow();
    });

    it('should throw error when response data is null', async () => {
      imageUpload._request = jest.fn().mockResolvedValue({
        data: null
      });

      await expect(imageUpload.auth()).rejects.toThrow();
    });

    it('should handle request errors with error details', async () => {
      const error = new Error('Request failed');
      error.response = {
        status: 401,
        statusText: 'Unauthorized',
        data: { error: 'invalid_credentials' }
      };
      imageUpload._request = jest.fn().mockRejectedValue(error);

      await expect(imageUpload.auth()).rejects.toThrow('Error occurred');
      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.stringContaining('401 Unauthorized')
      );
    });

    it('should validate all keycloak properties before making request', async () => {
      const properties = ['tokenUrl', 'username', 'password', 'clientId', 'secret'];

      for (const prop of properties) {
        config.keycloak = {
          tokenUrl: 'https://keycloak.example.com/token',
          username: 'test-user',
          password: 'test-password',
          clientId: 'test-client',
          secret: 'test-secret'
        };

        config.keycloak[prop] = '';

        await expect(imageUpload.auth()).rejects.toThrow(`Keycloak ${prop} is not defined`);
        expect(imageUpload._request).not.toHaveBeenCalled();
      }
    });
  });
});
