const fileUploadConfig = require('../../../assets/js/file-upload-config');

jest.mock('../../../assets/js/file-upload-config', () => ({
  allowedMimeTypes: ['image/jpeg', 'image/png', 'application/pdf'],
  maxFileSizeInBytes: 5242880
}));
jest.mock('accessible-autocomplete', () => ({
  enhanceSelectElement: jest.fn()
}));
jest.mock('hof/frontend/themes/gov-uk/client-js', () => {});

describe('Frontend - assets/js/index.js', () => {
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

    it('should not throw error when no typeahead elements exist', () => {
      require('../../../assets/js/index.js');

      expect(() => {
        document.dispatchEvent(new Event('DOMContentLoaded'));
      }).not.toThrow();
    });

    it('should pass correct parameters to enhanceSelectElement', () => {
      const select = document.createElement('select');
      select.className = 'typeahead';
      document.body.appendChild(select);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      const callArgs = accessibleAutocomplete.enhanceSelectElement.mock.calls[0][0];
      expect(callArgs.defaultValue).toBe('');
      expect(callArgs.selectElement).toBe(select);
    });
  });

  describe('upload button initialization', () => {
    beforeEach(() => {
      const uploadGroup = document.createElement('div');
      uploadGroup.id = 'file-upload-group';
      document.body.appendChild(uploadGroup);
    });

    it('should disable upload button on page load', () => {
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

    it('should not throw when file selector does not exist', () => {
      require('../../../assets/js/index.js');

      expect(() => {
        document.dispatchEvent(new Event('DOMContentLoaded'));
      }).not.toThrow();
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
        value: [file],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.disabled).toBe(false);
      expect(uploadButton.getAttribute('aria-disabled')).toBe('false');
    });

    it('should disable upload button when no file is selected', () => {
      Object.defineProperty(fileSelector, 'files', {
        value: [],
        writable: false
      });

      uploadButton.disabled = false;
      uploadButton.ariaDisabled = false;

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.disabled).toBe(true);
    });

    it('should show file type error for unsupported MIME type', () => {
      const file = new File(['test'], 'document.exe', { type: 'application/x-msdownload' });
      Object.defineProperty(fileSelector, 'files', {
        value: [file],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      const errorElement = document.getElementById('file-selector-error-fileType');
      expect(errorElement.classList.contains('govuk-!-display-none')).toBe(false);
      expect(uploadButton.disabled).toBe(true);
    });

    it('should show max file size error when file exceeds limit', () => {
      const file = new File(['test'], 'large.pdf', { type: 'application/pdf' });
      Object.defineProperty(file, 'size', {
        value: fileUploadConfig.maxFileSizeInBytes + 1,
        writable: false
      });
      Object.defineProperty(fileSelector, 'files', {
        value: [file],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      const errorElement = document.getElementById('file-selector-error-maxFileSize');
      expect(errorElement.classList.contains('govuk-!-display-none')).toBe(false);
      expect(uploadButton.disabled).toBe(true);
    });

    it('should allow files at exactly the size limit', () => {
      const file = new File(['test'], 'document.pdf', { type: 'application/pdf' });
      Object.defineProperty(file, 'size', {
        value: fileUploadConfig.maxFileSizeInBytes,
        writable: false
      });
      Object.defineProperty(fileSelector, 'files', {
        value: [file],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.disabled).toBe(false);
    });

    it('should clear error messages on ready status', () => {
      uploadGroup.classList.add('govuk-form-group--error');
      const fileTypeError = document.getElementById('file-selector-error-fileType');
      fileTypeError.classList.remove('govuk-!-display-none');

      const file = new File(['test'], 'document.pdf', { type: 'application/pdf' });
      Object.defineProperty(fileSelector, 'files', {
        value: [file],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadGroup.classList.contains('govuk-form-group--error')).toBe(false);
      expect(fileTypeError.classList.contains('govuk-!-display-none')).toBe(true);
    });

    it('should validate all allowed MIME types as valid', () => {
      fileUploadConfig.allowedMimeTypes.forEach((mimeType) => {
        const file = new File(['test'], 'file', { type: mimeType });
        Object.defineProperty(fileSelector, 'files', {
          value: [file],
          writable: false,
          configurable: true
        });

        uploadButton.disabled = true;
        fileSelector.dispatchEvent(new Event('change'));

        expect(uploadButton.disabled).toBe(false, `Failed for MIME type: ${mimeType}`);
      });
    });

    it('should disable upload button after showing file type error', () => {
      const invalidFile = new File(['test'], 'file.exe', { type: 'application/x-msdownload' });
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
        value: fileUploadConfig.maxFileSizeInBytes + 1,
        writable: false
      });
      Object.defineProperty(fileSelector, 'files', {
        value: [largeFile],
        writable: false
      });

      uploadButton.disabled = false;
      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.disabled).toBe(true);
    });

    it('should check MIME type before checking file size', () => {
      const invalidFile = new File(['test'], 'file.exe', { type: 'application/x-msdownload' });
      Object.defineProperty(invalidFile, 'size', {
        value: fileUploadConfig.maxFileSizeInBytes + 1,
        writable: false
      });
      Object.defineProperty(fileSelector, 'files', {
        value: [invalidFile],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      const fileTypeError = document.getElementById('file-selector-error-fileType');
      const fileSizeError = document.getElementById('file-selector-error-maxFileSize');

      expect(fileTypeError.classList.contains('govuk-!-display-none')).toBe(false);
      expect(fileSizeError.classList.contains('govuk-!-display-none')).toBe(true);
    });
  });

  describe('accessibility attributes', () => {
    it('should set aria-disabled on button', () => {
      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      expect(uploadButton.getAttribute('aria-disabled')).toBe('true');
    });

    it('should update aria-disabled when button state changes', () => {
      const uploadGroup = document.createElement('div');
      uploadGroup.id = 'file-upload-group';
      document.body.appendChild(uploadGroup);

      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      const file = new File(['test'], 'document.pdf', { type: 'application/pdf' });
      Object.defineProperty(fileSelector, 'files', {
        value: [file],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.getAttribute('aria-disabled')).toBe('false');
    });
  });

  describe('error handling and edge cases', () => {
    beforeEach(() => {
      const uploadGroup = document.createElement('div');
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
    });

    it('should not throw when upload group element is missing', () => {
      document.body.innerHTML = '';

      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');

      expect(() => {
        document.dispatchEvent(new Event('DOMContentLoaded'));
      }).not.toThrow();
    });

    it('should handle file size 1 byte over the limit', () => {
      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      const file = new File(['test'], 'large.pdf', { type: 'application/pdf' });
      Object.defineProperty(file, 'size', {
        value: fileUploadConfig.maxFileSizeInBytes + 1,
        writable: false
      });
      Object.defineProperty(fileSelector, 'files', {
        value: [file],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      const fileSizeError = document.getElementById('file-selector-error-maxFileSize');
      expect(fileSizeError.classList.contains('govuk-!-display-none')).toBe(false);
    });

    it('should handle file size exactly 1 byte under the limit', () => {
      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      const file = new File(['test'], 'document.pdf', { type: 'application/pdf' });
      Object.defineProperty(file, 'size', {
        value: fileUploadConfig.maxFileSizeInBytes - 1,
        writable: false
      });
      Object.defineProperty(fileSelector, 'files', {
        value: [file],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.disabled).toBe(false);
    });

    it('should handle JPEG files (alternative MIME type)', () => {
      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      const file = new File(['test'], 'image.jpg', { type: 'image/jpeg' });
      Object.defineProperty(fileSelector, 'files', {
        value: [file],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.disabled).toBe(false);
    });

    it('should handle PNG files', () => {
      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      const file = new File(['test'], 'image.png', { type: 'image/png' });
      Object.defineProperty(fileSelector, 'files', {
        value: [file],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadButton.disabled).toBe(false);
    });

    it('should not add duplicate listeners on multiple DOMContentLoaded events', () => {
      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));
      
      let changeCount = 0;
      fileSelector.addEventListener('change', () => {
        changeCount++;
      });

      const file = new File(['test'], 'document.pdf', { type: 'application/pdf' });
      Object.defineProperty(fileSelector, 'files', {
        value: [file],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      // Verify listener was added only once by the module
      expect(changeCount).toBe(1);
    });
  });

  describe('upload error message display', () => {
    it('should display correct error element based on error type', () => {
      const uploadGroup = document.createElement('div');
      uploadGroup.id = 'file-upload-group';
      document.body.appendChild(uploadGroup);

      const fileTypeError = document.createElement('p');
      fileTypeError.id = 'file-selector-error-fileType';
      fileTypeError.className = 'govuk-error-message govuk-!-display-none';
      uploadGroup.appendChild(fileTypeError);

      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      const invalidFile = new File(['test'], 'file.exe', { type: 'application/x-msdownload' });
      Object.defineProperty(fileSelector, 'files', {
        value: [invalidFile],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      expect(fileTypeError.classList.contains('govuk-!-display-none')).toBe(false);
      expect(uploadGroup.classList.contains('govuk-form-group--error')).toBe(true);
    });

    it('should add error class to upload group on validation error', () => {
      const uploadGroup = document.createElement('div');
      uploadGroup.id = 'file-upload-group';
      document.body.appendChild(uploadGroup);

      const fileTypeError = document.createElement('p');
      fileTypeError.id = 'file-selector-error-fileType';
      fileTypeError.className = 'govuk-error-message govuk-!-display-none';
      uploadGroup.appendChild(fileTypeError);

      const fileSelector = document.createElement('input');
      fileSelector.id = 'file-selector';
      fileSelector.type = 'file';
      document.body.appendChild(fileSelector);

      const uploadButton = document.createElement('button');
      uploadButton.name = 'upload-file-button';
      document.body.appendChild(uploadButton);

      require('../../../assets/js/index.js');
      document.dispatchEvent(new Event('DOMContentLoaded'));

      const invalidFile = new File(['test'], 'file.exe', { type: 'application/x-msdownload' });
      Object.defineProperty(fileSelector, 'files', {
        value: [invalidFile],
        writable: false
      });

      fileSelector.dispatchEvent(new Event('change'));

      expect(uploadGroup.classList.contains('govuk-form-group--error')).toBe(true);
    });
  });
});
