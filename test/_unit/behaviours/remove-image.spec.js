'use strict';

const RemoveImage = require('../../../apps/evisa/behaviours/remove-image');
const { SESSION } = require('../../../apps/evisa/constants');

describe('RemoveImage behaviours', () => {
  let superclass;
  let removeImageInstance;

  let req;
  let res;
  let next;

  beforeEach(() => {
    superclass = class {
      constructor() {}
      configure(req, res, next) {
        return next();
      }
    };

    removeImageInstance = new (RemoveImage(superclass));

    req = {
      query: {},
      sessionModel: {
        get: jest.fn(),
        set: jest.fn()
      },
      baseUrl: '/contact-form',
      path: '/upload',
      log: jest.fn()
    };

    res = {
      redirect: jest.fn()
    };

    next = jest.fn();
  });

  describe('configure', () => {
    it('should remove specific image from session and redirect when delete query param exists', () => {
      const allImages = [
        { id: 'img-1', name: 'document1.pdf', generatedLink: 'http://example.com/doc1' },
        { id: 'img-2', name: 'document2.pdf', generatedLink: 'http://example.com/doc2' },
        { id: 'img-3', name: 'document3.pdf', generatedLink: 'http://example.com/doc3' }
      ];

      req.query.delete = 'img-2';
      req.sessionModel.get.mockReturnValue(allImages);
      removeImageInstance.configure(req, res, next);

      expect(req.sessionModel.set).toHaveBeenCalledWith(SESSION.IMAGES_UPLOADED, [
        { id: 'img-1', name: 'document1.pdf', generatedLink: 'http://example.com/doc1' },
        { id: 'img-3', name: 'document3.pdf', generatedLink: 'http://example.com/doc3' }
      ]);
      expect(res.redirect).toHaveBeenCalledWith('/contact-form/upload');
      expect(next).not.toHaveBeenCalled();
      expect(req.log).toHaveBeenCalledWith('info', 'Removing image: document2.pdf ' + req.query.delete);
    });

    it('should handle deletion when delete id does not match any image', () => {
      const images = [
        { id: 'img-1', name: 'file1.pdf', generatedLink: 'http://example.com/file1' },
        { id: 'img-2', name: 'file2.pdf', generatedLink: 'http://example.com/file2' }
      ];
      req.query.delete = 'img-3'; 
      req.sessionModel.get.mockReturnValue(images);

      removeImageInstance.configure(req, res, next);

      expect(req.log).toHaveBeenCalledWith('info', 'Removing image:  ' + req.query.delete);
      expect(req.sessionModel.set).toHaveBeenCalledWith(SESSION.IMAGES_UPLOADED, images);
      expect(res.redirect).toHaveBeenCalled();
    });

    it('should handle empty images array', () => {
      const images = [];
      req.query.delete = 'img-1';
      req.sessionModel.get.mockReturnValue(images);

      removeImageInstance.configure(req, res, next);

      expect(req.sessionModel.set).toHaveBeenCalledWith(SESSION.IMAGES_UPLOADED, []);
      expect(res.redirect).toHaveBeenCalled();
      expect(req.log).toHaveBeenCalledWith('info', 'Removing image:  ' + req.query.delete);
    });

    it('should handle undefined images in session', () => {
      req.query.delete = 'img-1';
      req.sessionModel.get.mockReturnValue(undefined);

      removeImageInstance.configure(req, res, next);

      expect(req.sessionModel.set).toHaveBeenCalledWith(SESSION.IMAGES_UPLOADED, []);
      expect(res.redirect).toHaveBeenCalled();
      expect(req.log).toHaveBeenCalledWith('info', 'Removing image:  ' + req.query.delete);
    });

    it('should call super.configure when no delete query parameter', () => {
      const superConfigureSpy = jest.spyOn(superclass.prototype, 'configure').mockImplementation((req, res, next) => next());
      
      const removeImageInstance = new (RemoveImage(superclass));
      req.query = {}; 
      removeImageInstance.configure(req, res, next);

      expect(superConfigureSpy).toHaveBeenCalledWith(req, res, next);
      superConfigureSpy.mockRestore();
    });

    it('should not call super.configure when delete query parameter exists', () => {
      const superConfigureSpy = jest.spyOn(superclass.prototype, 'configure').mockImplementation((req, res, next) => next());
      
      req.query.delete = 'img-1';
      req.sessionModel.get.mockReturnValue([
        { id: 'img-1', name: 'file.pdf', generatedLink: 'http://example.com/file' }
      ]);

      removeImageInstance.configure(req, res, next);
      
      expect(superConfigureSpy).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
    });

    it('should construct correct redirect URL with baseUrl and path', () => {
      req.query.delete = 'img-1';
      req.baseUrl = '/forms/contact';
      req.path = '/documents';
      req.sessionModel.get.mockReturnValue([
        { id: 'img-1', name: 'doc.pdf', generatedLink: 'http://example.com/doc' }
      ]);

      removeImageInstance.configure(req, res, next);

      expect(res.redirect).toHaveBeenCalledWith(req.baseUrl + req.path);
    });
  });
});
