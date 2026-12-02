const fileUploadConfig = require('../../../assets/js/file-upload-config');

jest.mock('../../../assets/js/file-upload-config', () => ({
  allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
  maxFileSizeInBytes: 5242880
}));
jest.mock('accessible-autocomplete', () => ({
  enhanceSelectElement: jest.fn()
}));
jest.mock('hof/frontend/themes/gov-uk/client-js', () => {});

describe('assets/js/index.js tests', () => {
  let accessibleAutocomplete;

  beforeEach(() => {
    document.body.innerHTML = '';
    jest.clearAllMocks();
    accessibleAutocomplete = require('accessible-autocomplete');
    delete require.cache[require.resolve('../../../assets/js/index.js')];
  });

  describe('typeahead initialization', () => {
    it('should enhance select elements with typeahead class', () => {
      const select1 = document.createElement('select');
      select1.className = 'typeahead';
      const select2 = document.createElement('select');
      select2.className = 'typeahead';
      document.body.appendChild(select1);
      document.body.appendChild(select2);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      expect(accessibleAutocomplete.enhanceSelectElement).toHaveBeenCalledTimes(2);
      expect(accessibleAutocomplete.enhanceSelectElement).toHaveBeenCalledWith({
        defaultValue: '',
        selectElement: select1
      });
    });
  });

  describe('upload button initialization', () => {
    beforeEach(() => {
      const uploadGroup = document.createElement('div');
      uploadGroup.id = 'file-upload-group';
      document.body.appendChild(uploadGroup);
    });

    it('should not throw (or disable anything) when file selector does not exist', () => {
      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');

      expect(() => {
        document.dispatchEvent(new Event('DOMContentLoaded'));
      }).not.toThrow();
      expect(uploadButton.disabled).toBe(false);
      expect(uploadButton.getAttribute('aria-disabled')).toBe(null);
    });

    it('should disable upload button on initial page load', () => {
      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      expect(uploadButton.disabled).toBe(true);
      expect(uploadButton.getAttribute('aria-disabled')).toBe('true');
    });

    it('should disable file selector when no-more-uploads element exists', () => {
      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      const noMoreUploads = document.createElement('div');
      noMoreUploads.id = 'no-more-uploads';
      document.body.appendChild(noMoreUploads);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      expect(fileSelector.disabled).toBe(true);
      expect(fileSelector.getAttribute('aria-disabled')).toBe('true');
    });

    it('should not disable file selector when no-more-uploads element is absent', () => {
      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      expect(fileSelector.disabled).not.toBe(true);
    });
  });

  describe('file validation on file selection', () => {
    let fileSelector;
    let uploadButton;
    let uploadGroup;

    beforeEach(() => {
      uploadGroup = document.createElement('div');
      uploadGroup.id = 'file-upload-group';
      document.body.appendChild(uploadGroup);

      const fileTypeError = document.createElement('p');
      fileTypeError.id = 'file-selector-error-fileType';
      fileTypeError.className = 'govuk-error-message govuk-!-display-none';
      uploadGroup.appendChild(fileTypeError);

      const fileSizeError = document.createElement('p');
      fileSizeError.id = 'file-selector-error-maxFileSize';
      fileSizeError.className = 'govuk-error-message govuk-!-display-none';
      uploadGroup.appendChild(fileSizeError);

      fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));
    });

    it('should enable upload button when valid file is selected', () => {
      const file = new File(['test'], 'document.pdf', { type: 'application/pdf' });
      Object.defineProperty(fileSelector, 'files', {
        value: [file]
      });

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.disabled).toBe(false);
      expect(uploadButton.getAttribute('aria-disabled')).toBe('false');
    });

    it('should disable upload button when no file is selected', () => {
      uploadButton.disabled = false;
      uploadButton.ariaDisabled = false;
      Object.defineProperty(fileSelector, 'files', {
        value: []
      });

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.disabled).toBe(true);
    });

    it('should show file type error for unsupported type', () => {
      const unsupportedMimeType = 'application/x-msdownload';
      const file = new File(['test'], 'document.exe', { type: unsupportedMimeType });
      Object.defineProperty(fileSelector, 'files', {
        value: [file]
      });

      fileSelector.dispatchEvent(new Event('change'));

      const errorElement = document.getElementById('file-selector-error-fileType');
      expect(errorElement.classList.contains('govuk-!-display-none')).toBe(false);
      expect(uploadButton.disabled).toBe(true);
    });

    it('should show max file size error when file exceeds limit', () => {
      const file = new File(['test'], 'large.pdf', { type: 'application/pdf' });
      Object.defineProperty(file, 'size', {
        value: fileUploadConfig.maxFileSizeInBytes + 1
      });
      Object.defineProperty(fileSelector, 'files', {
        value: [file]
      });

      fileSelector.dispatchEvent(new Event('change'));

      const errorElement = document.getElementById('file-selector-error-maxFileSize');
      expect(errorElement.classList.contains('govuk-!-display-none')).toBe(false);
      expect(uploadButton.disabled).toBe(true);
    });

    it('should clear and hide error messages on ready status', () => {
      uploadGroup.classList.add('govuk-form-group--error');
      const fileTypeError = document.getElementById('file-selector-error-fileType');
      fileTypeError.classList.remove('govuk-!-display-none');

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadGroup.classList.contains('govuk-form-group--error')).toBe(false);
      expect(fileTypeError.classList.contains('govuk-!-display-none')).toBe(true);
    });

    it('should not throw error when there is no uploadGroup in ready state', () => {
      document.getElementById('file-upload-group').remove();

      fileSelector.dispatchEvent(new Event('change'));

      expect(() => {
        document.dispatchEvent(new Event('DOMContentLoaded'));
      }).not.toThrow();
    });

    //...
    it('should not throw error when there is no uploadGroup in error state', () => {
      const unsupportedMimeType = 'application/x-msdownload';
      const file = new File(['test'], 'document.exe', { type: unsupportedMimeType });
      Object.defineProperty(fileSelector, 'files', {
        value: [file]
      });
      document.getElementById('file-upload-group').remove();

      fileSelector.dispatchEvent(new Event('change'));

      expect(() => {
        document.dispatchEvent(new Event('DOMContentLoaded'));
      }).not.toThrow();
    });

    it('should validate all allowed MIME types as valid', () => {
      fileUploadConfig.allowedMimeTypes.forEach((mimeType) => {
        const file = new File(['test'], 'file', { type: mimeType });
        Object.defineProperty(fileSelector, 'files', {
          value: [file],
          writable: true, 
          configurable: true
        });

        uploadButton.disabled = true;
        fileSelector.dispatchEvent(new Event('change'));

        expect(uploadButton.disabled).toBe(false, `Failed for MIME type: ${mimeType}`);
      });
    });

    it('should disable upload button after showing file type error', () => {
      const unsupportedMimeType = 'application/x-msdownload';
      const invalidFile = new File(['test'], 'file.exe', { type: unsupportedMimeType });
      Object.defineProperty(fileSelector, 'files', {
        value: [invalidFile],
        writable: false
      });

      uploadButton.disabled = false;
      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.disabled).toBe(true);
    });

    it('should disable upload button after showing file size error', () => {
      const largeFile = new File(['test'], 'large.pdf', { type: 'application/pdf' });
      Object.defineProperty(largeFile, 'size', {
        value: fileUploadConfig.maxFileSizeInBytes + 1
      });
      Object.defineProperty(fileSelector, 'files', {
        value: [largeFile]
      });

      uploadButton.disabled = false;
      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.disabled).toBe(true);
    });

    it('should check MIME type before checking file size', () => {
      const invalidFile = new File(['test'], 'file.exe', { type: 'application/x-msdownload' });
      Object.defineProperty(invalidFile, 'size', {
        value: fileUploadConfig.maxFileSizeInBytes + 1
      });
      Object.defineProperty(fileSelector, 'files', {
        value: [invalidFile]
      });

      fileSelector.dispatchEvent(new Event('change'));

      const fileTypeError = document.getElementById('file-selector-error-fileType');
      const fileSizeError = document.getElementById('file-selector-error-maxFileSize');

      expect(fileTypeError.classList.contains('govuk-!-display-none')).toBe(false);
      expect(fileSizeError.classList.contains('govuk-!-display-none')).toBe(true);
    });
  });
});
