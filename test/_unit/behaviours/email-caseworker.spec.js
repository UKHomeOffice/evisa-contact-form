'use strict';

const EmailCaseworker = require('../../../apps/evisa/behaviours/email-caseworker');
const { SESSION } = require('../../../apps/evisa/constants');

describe('Email Caseworker Behaviour', () => {
  let emailCaseworkerInstance;
  let emailConfig;
  let emailerMock;
  let superclass;

  let testEmailData;
  let formattedTestEmailData;

  let req;
  let res;
  let next;

  beforeEach(() => {
    emailConfig = {
      notifyApiKey: 'test-api-key',
      caseworkerTemplateId: 'template-123',
      caseworkerEmail: 'caseworker@example.com',
      caseworkerEmailReplyToId: 'reply-to-123',
      customerTemplateId: 'customer-template-456',
      customerEmailReplyToId: 'customer-reply-to-456'
    };

    emailerMock = {
      sendCaseworkerEmail: jest.fn().mockResolvedValue(undefined)
    };

    superclass = class {
      constructor() {}
      successHandler() {
        return Promise.resolve('super handler called');
      }
    };

    emailCaseworkerInstance = new (EmailCaseworker(emailConfig)(superclass));
    emailCaseworkerInstance.emailer = emailerMock;

    testEmailData = {
      [SESSION.FULL_NAME]: 'John Doe',
      [SESSION.EMAIL_FIELD]: 'john@example.com',
      [SESSION.CONTACT_NUMBER]: '07123456789',
      [SESSION.BRP_NUMBER]: 'BRP123456',
      [SESSION.QUESTION_FIELD]: 'Help needed'
    };

    formattedTestEmailData = {
      'customer-name': testEmailData[SESSION.FULL_NAME],
      'customer-email': testEmailData[SESSION.EMAIL_FIELD],
      'customer-phone': testEmailData[SESSION.CONTACT_NUMBER],
      'reference-number': testEmailData[SESSION.BRP_NUMBER],
      'customer-question': testEmailData[SESSION.QUESTION_FIELD],
      'uploaded-files': 'none supplied'
    };

    req = {
      body: {
        'continue-button': true
      },
      sessionModel: {
        get: jest.fn()
      },
      translate: jest.fn(key => key)
    };

    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };

    next = jest.fn();
  });

  describe('constructor', () => {
    it('should create an instance with an Emailer', () => {
      expect(emailCaseworkerInstance.emailer).toBeDefined();
    });
  });

  describe('successHandler() function', () => {
    it('should send caseworker email when continue-button is clicked', async () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = testEmailData;
        return data[key];
      });
      await emailCaseworkerInstance.successHandler(req, res, next);

      expect(emailerMock.sendCaseworkerEmail).toHaveBeenCalledWith(
        expect.objectContaining(formattedTestEmailData)
      );
    });

    it('should not send email when continue-button is not clicked', async () => {
      req.body = {};
      await emailCaseworkerInstance.successHandler(req, res, next);

      expect(emailerMock.sendCaseworkerEmail).not.toHaveBeenCalled();
    });

    it('should handle email sending errors and pass error to next', async () => {
      const error = new Error('Email send failed');
      emailerMock.sendCaseworkerEmail.mockRejectedValueOnce(error);

      req.translate.mockReturnValue('errors.email.caseworker');
      await emailCaseworkerInstance.successHandler(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should call super.successHandler after sending email', async () => {
      const superHandler = jest.spyOn(superclass.prototype, 'successHandler');

      req.sessionModel.get.mockReturnValue(undefined);
      await emailCaseworkerInstance.successHandler(req, res, next);

      expect(superHandler).toHaveBeenCalledWith(req, res, next);
      superHandler.mockRestore();
    });
  });

  describe('getCaseworkerPersonalisation() function', () => {
    it('should return personalisation object with all session values', () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData,
          [SESSION.IMAGES_UPLOADED]: [
            { name: 'doc1.pdf', generatedLink: 'http://example.com/doc1' },
            { name: 'doc2.pdf', generatedLink: 'http://example.com/doc2' }
          ]
        };
        return data[key];
      });
      const personalisation = emailCaseworkerInstance.getCaseworkerPersonalisation(req.sessionModel);

      expect(personalisation).toEqual({
        ...formattedTestEmailData,
        'uploaded-files': '[doc1.pdf](http://example.com/doc1)\n[doc2.pdf](http://example.com/doc2)'
      });
    });

    it('should use URN number when BRP is not provided', () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData,
          [SESSION.BRP_NUMBER]: undefined,
          [SESSION.URN_NUMBER]: 'URN1234567890'
        };
        return data[key];
      });
      const personalisation = emailCaseworkerInstance.getCaseworkerPersonalisation(req.sessionModel);

      expect(personalisation['reference-number']).toBe('URN1234567890');
    });

    it('should use Passport number when BRP and URN are not provided', () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData,
          [SESSION.BRP_NUMBER]: undefined,
          [SESSION.URN_NUMBER]: undefined,
          [SESSION.PASSPORT_NUMBER]: 'PP1234567'
        };
        return data[key];
      });
      const personalisation = emailCaseworkerInstance.getCaseworkerPersonalisation(req.sessionModel);

      expect(personalisation['reference-number']).toBe('PP1234567');
    });

    it('should use other reference number as last fallback', () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData,
          [SESSION.BRP_NUMBER]: undefined,
          [SESSION.URN_NUMBER]: undefined,
          [SESSION.PASSPORT_NUMBER]: undefined,
          [SESSION.OTHER_REFERENCE_NUMBER]: 'OTHER123'
        };
        return data[key];
      });
      const personalisation = emailCaseworkerInstance.getCaseworkerPersonalisation(req.sessionModel);

      expect(personalisation['reference-number']).toBe('OTHER123');
    });

    it('should return \'not supplied\' when no reference number is provided', () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData,
          [SESSION.BRP_NUMBER]: undefined
        };
        return data[key];
      });
      const personalisation = emailCaseworkerInstance.getCaseworkerPersonalisation(req.sessionModel);

      expect(personalisation['reference-number']).toBe('not supplied');
    });

    it('should return not supplied for all fields when session is empty', () => {
      req.sessionModel.get.mockReturnValue(undefined);

      const personalisation = emailCaseworkerInstance.getCaseworkerPersonalisation(req.sessionModel);

      const keys = ['customer-name', 'customer-email', 'customer-phone', 'customer-question', 'reference-number'];
      keys.forEach(key => {
        expect(personalisation[key]).toBe('not supplied');
      });
      expect(personalisation['uploaded-files']).toBe('none supplied');
    });

    it('should handle empty images array', () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData,
          [SESSION.IMAGES_UPLOADED]: []
        };
        return data[key];
      });
      const personalisation = emailCaseworkerInstance.getCaseworkerPersonalisation(req.sessionModel);

      expect(personalisation['uploaded-files']).toBe('none supplied');
    });

    it('should handle undefined images', () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData,
          [SESSION.IMAGES_UPLOADED]: undefined
        };
        return data[key];
      });
      const personalisation = emailCaseworkerInstance.getCaseworkerPersonalisation(req.sessionModel);

      expect(personalisation['uploaded-files']).toBe('none supplied');
    });

    it('should format multiple uploaded files correctly', () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData,
          [SESSION.IMAGES_UPLOADED]: [
            { name: 'file1.jpg', generatedLink: 'http://example.com/file1' },
            { name: 'file2.png', generatedLink: 'http://example.com/file2' },
            { name: 'file3.docx', generatedLink: 'http://example.com/file3' }
          ]
        };
        return data[key];
      });
      const personalisation = emailCaseworkerInstance.getCaseworkerPersonalisation(req.sessionModel);

      expect(personalisation['uploaded-files']).toBe(
        '[file1.jpg](http://example.com/file1)\n' +
        '[file2.png](http://example.com/file2)\n' +
        '[file3.docx](http://example.com/file3)'
      );
    });
  });
});
