'use strict';

const SaveImage = require('../../../apps/evisa/behaviours/save-image');
const { SESSION, MAX_FILE_UPLOADS } = require('../../../apps/evisa/constants');

jest.mock('../../../assets/js/file-upload-config', () => ({
  allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
  maxFileSizeInBytes: 5242880 // 5MB
}));

jest.mock('../../../apps/evisa/models/image-upload', () => {
  return jest.fn().mockImplementation(imageData => ({
    toJSON: jest.fn(() => ({
      id: 'generated-id-123',
      name: imageData.name,
      mimetype: imageData.mimetype,
      generatedLink: 'http://example.com/file'
    })),
    save: jest.fn().mockResolvedValue(undefined)
  }));
});

const ImageUpload = require('../../../apps/evisa/models/image-upload');

describe('SaveImage behaviour', () => {
  let superclass;
  let saveImageInstance;

  let req;
  let res;
  let next;

  const fieldName = 'document-upload';

  beforeEach(() => {
    jest.clearAllMocks();

    superclass = class {
      constructor() {}

      process(req) {
        req.processed = true;
      }

      validateField(key, req) {
        return null;
      }

      saveValues(req, res, next) {
        return next();
      }

      locals(req, res) {
        return {};
      }
    };

    class MockValidationError {
      constructor(key, errorObj) {
        this.key = key;
        this.type = errorObj.type;
        this.arguments = errorObj.arguments;
      }
    }

    saveImageInstance = new (SaveImage(fieldName)(superclass))();
    saveImageInstance.ValidationError = MockValidationError;

    req = {
      files: {},
      form: { values: {} },
      body: {},
      sessionModel: {
        get: jest.fn(),
        set: jest.fn()
      },
      baseUrl: '/contact-form',
      path: '/upload',
      log: jest.fn(),
      processed: false
    };

    res = {
      redirect: jest.fn()
    };

    next = jest.fn();
  });

  describe('process() function', () => {
    it('should extract filename from uploaded file and add to form values and log it', () => {
      req.files[fieldName] = {
        name: 'document.pdf',
        data: Buffer.from('file content'),
        mimetype: 'application/pdf',
        size: 1024
      };
      saveImageInstance.process(req);

      expect(req.form.values[fieldName]).toBe('document.pdf');
      expect(req.log).toHaveBeenCalledWith('info', 'Attempting upload: document.pdf');
    });

    it('should not set form value when no file is uploaded', () => {
      req.files = {};
      saveImageInstance.process(req);

      expect(req.form.values[fieldName]).toBeUndefined();
    });

    it('should call super.process', () => {
      const superProcessSpy = jest.spyOn(superclass.prototype, 'process').mockImplementation(() => {});
      req.files = {};
      saveImageInstance.process(req);

      expect(superProcessSpy).toHaveBeenCalledWith(req);
      superProcessSpy.mockRestore();
    });
  });

  describe('validateField() function', () => {
    beforeEach(() => {
      req.body['upload-file-button'] = true;
    });

    it('should return validation error when no file is uploaded', () => {
      req.files = {};
      const error = saveImageInstance.validateField(fieldName, req);

      expect(error).not.toBeNull();
      expect(error.type).toBe('unsaved');
      expect(error.arguments).toContain(fieldName);
    });

    it('should return validation error when at upload limit', () => {
      req.files[fieldName] = {
        name: 'file.pdf',
        mimetype: 'application/pdf',
        size: 1024
      };
      req.sessionModel.get.mockReturnValue(
        Array(MAX_FILE_UPLOADS).fill({ id: 'img-1', name: 'file.pdf' })
      );
      const error = saveImageInstance.validateField(fieldName, req);

      expect(error).not.toBeNull();
      expect(error.type).toBe('tooMany');
      expect(error.arguments).toContain(MAX_FILE_UPLOADS);
    });

    it('should return validation error for invalid file type', () => {
      req.files[fieldName] = {
        name: 'file.exe',
        mimetype: 'application/x-msdownload',
        size: 1024
      };
      req.sessionModel.get.mockReturnValue([]);

      const error = saveImageInstance.validateField(fieldName, req);

      expect(error).not.toBeNull();
      expect(error.type).toBe('fileType');
      expect(error.arguments).toContain('application/x-msdownload');
    });

    it('should return validation error when file size exceeds limit', () => {
      req.files[fieldName] = {
        name: 'large-file.pdf',
        mimetype: 'application/pdf',
        size: 10485760
      };
      req.sessionModel.get.mockReturnValue([]);
      const error = saveImageInstance.validateField(fieldName, req);

      expect(error).not.toBeNull();
      expect(error.type).toBe('maxFileSize');
      expect(error.arguments).toContain(10485760);
    });

    it('should return validation error when file is truncated', () => {
      req.files[fieldName] = {
        name: 'file.pdf',
        mimetype: 'application/pdf',
        size: 2097152,
        truncated: true
      };
      req.sessionModel.get.mockReturnValue([]);
      const error = saveImageInstance.validateField(fieldName, req);

      expect(error).not.toBeNull();
      expect(error.type).toBe('maxFileSize');
    });

    it('should not return error for valid file', () => {
      req.files[fieldName] = {
        name: 'valid-file.pdf',
        mimetype: 'application/pdf',
        size: 1048
      };
      req.sessionModel.get.mockReturnValue([]);
      const error = saveImageInstance.validateField(fieldName, req);

      expect(error).toBeNull();
    });

    it('should not validate when upload-file-button is not clicked', () => {
      req.body = {};
      req.files = {};

      const error = saveImageInstance.validateField(fieldName, req);

      expect(error).toBeNull();
    });

    describe('should allow multiple valid file types', () => {
      beforeEach(() => {
        req.sessionModel.get.mockReturnValue([]);
      });

      it('should allow jpg', () => {
        req.files[fieldName] = {
          name: 'image.jpg',
          mimetype: 'image/jpeg',
          size: 1024
        };
        let error = saveImageInstance.validateField(fieldName, req);
        expect(error).toBeNull();
      });

      it('should allow png', () => {
        req.files[fieldName] = {
          name: 'image.png',
          mimetype: 'image/png',
          size: 1024
        };
        let error = saveImageInstance.validateField(fieldName, req);
        expect(error).toBeNull();
      });

      it('should allow pdf', () => {
        req.files[fieldName] = {
          name: 'document.pdf',
          mimetype: 'application/pdf',
          size: 1024
        };
        let error = saveImageInstance.validateField(fieldName, req);
        expect(error).toBeNull();
      });
    });

    it('should validate field correctly when already at max uploads minus one', () => {
      const maxMinusOne = Array(MAX_FILE_UPLOADS - 1).fill({ id: 'img', name: 'file' });
      req.sessionModel.get.mockReturnValue(maxMinusOne);

      req.files[fieldName] = {
        name: 'file.pdf',
        mimetype: 'application/pdf',
        size: 1024
      };

      const error = saveImageInstance.validateField(fieldName, req);

      expect(error).toBeNull();
    });
  });

  describe('saveValues() function', () => {
    beforeEach(() => {
      req.body['upload-file-button'] = true;
      jest.clearAllMocks();
    });

    it('should save file and redirect on success', async () => {
      req.sessionModel.get.mockReturnValue([]);
      req.files[fieldName] = {
        name: 'document.pdf',
        data: Buffer.from('content'),
        mimetype: 'application/pdf'
      };

      await saveImageInstance.saveValues(req, res, next);

      expect(ImageUpload).toHaveBeenCalled();
      expect(req.sessionModel.set).toHaveBeenCalledWith(
        SESSION.IMAGES_UPLOADED,
        expect.arrayContaining([expect.objectContaining({
          id: 'generated-id-123'
        })])
      );
      expect(res.redirect).toHaveBeenCalledWith('/contact-form/upload');
    });

    it('should preserve existing images when saving new one', async () => {
      const existingImages = [
        { id: 'img-1', name: 'file1.pdf', generatedLink: 'http://example.com/file1' }
      ];
      req.files[fieldName] = {
        name: 'document.pdf',
        data: Buffer.from('content'),
        mimetype: 'application/pdf'
      };
      req.sessionModel.get.mockReturnValue(existingImages);

      await saveImageInstance.saveValues(req, res, next);

      const savedImages = req.sessionModel.set.mock.calls[0][1];
      expect(savedImages.length).toBe(2);
      expect(savedImages[0]).toEqual(existingImages[0]);
    });

    it('should log file being saved', async () => {
      req.files[fieldName] = {
        name: 'important-document.pdf',
        data: Buffer.from('content'),
        mimetype: 'application/pdf'
      };
      req.sessionModel.get.mockReturnValue([]);

      await saveImageInstance.saveValues(req, res, next);

      expect(req.log).toHaveBeenCalledWith('info', 'Saving image: important-document.pdf');
    });

    it('should pass error to next when file save fails', async () => {
      req.sessionModel.get.mockReturnValue([]);
      req.files[fieldName] = {
        name: 'document.pdf',
        data: Buffer.from('content'),
        mimetype: 'application/pdf'
      };
      const mockImageUploadInstance = {
        save: jest.fn().mockRejectedValueOnce(new Error('S3 upload failed')),
        toJSON: jest.fn(() => ({
          id: 'generated-id',
          name: 'document.pdf',
          mimetype: 'application/pdf',
          generatedLink: 'http://example.com/file'
        }))
      };
      ImageUpload.mockImplementationOnce(() => mockImageUploadInstance);

      await saveImageInstance.saveValues(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(Error));
      expect(next.mock.calls[0][0].message).toContain('Failed to save image');
    });

    it('should not save file when upload-file-button is not clicked', async () => {
      req.body = {};
      req.files[fieldName] = {
        name: 'document.pdf',
        data: Buffer.from('content'),
        mimetype: 'application/pdf'
      };
      req.sessionModel.get.mockReturnValue([]);

      await saveImageInstance.saveValues(req, res, next);

      expect(ImageUpload).not.toHaveBeenCalled();
    });

    it('should not save when file field does not exist in request', async () => {
      req.files = {};
      req.sessionModel.get.mockReturnValue([]);

      await saveImageInstance.saveValues(req, res, next);

      expect(ImageUpload).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalled();
    });

    it('should not create ImageUpload when file object missing even with upload button', async () => {
      req.body['upload-file-button'] = true;
      req.files = { [fieldName]: null }; 
      req.sessionModel.get.mockReturnValue([]);

      await saveImageInstance.saveValues(req, res, next);

      expect(ImageUpload).not.toHaveBeenCalled();
    });

    it('should call super.saveValues when no upload file button', async () => {
      const superSaveValuesSpy = jest.spyOn(superclass.prototype, 'saveValues');
      req.body = {};
      req.files = {};

      await saveImageInstance.saveValues(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(superSaveValuesSpy).toHaveBeenCalled();
      superSaveValuesSpy.mockRestore();
    });

    it('should extract only necessary file properties for ImageUpload', async () => {
      const extraProperties = {
        name: 'document.pdf',
        data: Buffer.from('content'),
        mimetype: 'application/pdf',
        size: 1024,
        encoding: '7bit',
        truncated: false,
        md5: 'abc123'
      };
      req.files[fieldName] = extraProperties;
      req.sessionModel.get.mockReturnValue([]);

      await saveImageInstance.saveValues(req, res, next);

      expect(ImageUpload).toHaveBeenCalledWith({
        name: 'document.pdf',
        data: Buffer.from('content'),
        mimetype: 'application/pdf'
      });
    });

    it('should handle falsy response (no existing uploaded images) from sessionModel.get', async () => {
      req.sessionModel.get.mockReturnValue(null);
      req.files[fieldName] = {
        name: 'document.pdf',
        data: Buffer.from('content'),
        mimetype: 'application/pdf'
      };

      await saveImageInstance.saveValues(req, res, next);

      expect(ImageUpload).toHaveBeenCalled();
      expect(req.sessionModel.set).toHaveBeenCalledWith(
        SESSION.IMAGES_UPLOADED,
        expect.arrayContaining([expect.objectContaining({
          id: 'generated-id-123'
        })])
      );
      expect(res.redirect).toHaveBeenCalledWith('/contact-form/upload');
    });
  });

  describe('locals() function', () => {
    it('should return upload count and maxUploads in locals', () => {
      const images = [
        { id: 'img-1', name: 'file1.pdf' },
        { id: 'img-2', name: 'file2.pdf' }
      ];
      req.sessionModel.get.mockReturnValue(images);

      const result = saveImageInstance.locals(req, res);

      expect(result.uploadCount).toBe(2);
      expect(result.maxUploads).toBe(MAX_FILE_UPLOADS);
      expect(result.noMoreUploads).toBe(false);
    });

    it('should set noMoreUploads to true when at limit', () => {
      const images = Array(MAX_FILE_UPLOADS).fill({ id: 'img', name: 'file' });
      req.sessionModel.get.mockReturnValue(images);

      const result = saveImageInstance.locals(req, res);

      expect(result.noMoreUploads).toBe(true);
    });

    it('should return uploadCount of 0 when no images', () => {
      req.sessionModel.get.mockReturnValue(undefined);

      const result = saveImageInstance.locals(req, res);

      expect(result.uploadCount).toBe(0);
      expect(result.noMoreUploads).toBeFalsy();
    });

    it('should include super.locals values', () => {
      req.sessionModel.get.mockReturnValue([]);
      class SuperWithLocalBehaviour {
        constructor() {}
        locals(req, res) {
          return { extraData: 'from-super' };
        }
      }
      const customSaveImageInstance = new (SaveImage(fieldName)(SuperWithLocalBehaviour));

      const result = customSaveImageInstance.locals(req, res);

      expect(result.extraData).toBe('from-super');
      expect(result.uploadCount).toBe(0);
      expect(result.maxUploads).toBe(MAX_FILE_UPLOADS);
    });
  });
});
