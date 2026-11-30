'use strict';

let mockLoggerInstance;
const logger = require('hof/lib/logger');
jest.mock('hof/lib/logger', () => {
  return jest.fn(() => {
    mockLoggerInstance = {
      error: jest.fn(),
    };
    return mockLoggerInstance;
  });
});

const EmailCustomer = require('../../../apps/evisa/behaviours/email-customer');
const { SESSION } = require('../../../apps/evisa/constants');

describe('EmailCustomer Behaviour', () => {
  let emailConfig;
  let emailerMock;
  let superclass;
  let emailCaseworkerInstance;

  let testEmailData;
  let formattedTestEmailData;
  let testCustomerEmail;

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
      sendCustomerEmail: jest.fn().mockResolvedValue(undefined)
    };

    superclass = class {
      constructor() {}
      successHandler() {
        return Promise.resolve('super handler called');
      }
    };

    emailCaseworkerInstance = new (EmailCustomer(emailConfig)(superclass));
    emailCaseworkerInstance.emailer = emailerMock;

    testEmailData = {
      [SESSION.EMAIL_FIELD]: 'customer@example.com',
      [SESSION.FULL_NAME]: 'John Doe',
      [SESSION.QUESTION_FIELD]: 'Help needed'
    };

    testCustomerEmail = testEmailData[SESSION.EMAIL_FIELD];

    formattedTestEmailData = {
      'customer-name': testEmailData[SESSION.FULL_NAME],
      'customer-question': testEmailData[SESSION.QUESTION_FIELD]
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

    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create an instance with an Emailer', () => {
      expect(emailCaseworkerInstance.emailer).toBeDefined();
    });
  });

  describe('successHandler() function', () => {
    it('should send customer email when continue-button is clicked and email exists', async () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = testEmailData;
        return data[key];
      });
      await emailCaseworkerInstance.successHandler(req, res, next);

      expect(emailerMock.sendCustomerEmail).toHaveBeenCalledWith(
        testCustomerEmail,
        formattedTestEmailData
      );
    });

    it('should not send email when continue-button is not reported to have been clicked in req body', async () => {
      req.body = {};
      req.sessionModel.get.mockReturnValue(testCustomerEmail);
      await emailCaseworkerInstance.successHandler(req, res, next);

      expect(emailerMock.sendCustomerEmail).not.toHaveBeenCalled();
    });

    it('should not send email when customer email address is missing', async () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData,
          [SESSION.EMAIL_FIELD]: undefined
        };
        return data[key];
      });
      await emailCaseworkerInstance.successHandler(req, res, next);

      expect(emailerMock.sendCustomerEmail).not.toHaveBeenCalled();
      expect(next).not.toHaveBeenCalled();
      expect(mockLoggerInstance.error).toHaveBeenCalledWith(expect.any(String));
    });

    it('should handle email sending errors and pass error to next', async () => {
      const error = new Error('Email send failed');
      emailerMock.sendCustomerEmail.mockRejectedValueOnce(error);
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData
        };
        return data[key];
      });
      req.translate.mockReturnValue('errors.email.confirmation');
      await emailCaseworkerInstance.successHandler(req, res, next);

      expect(next).toHaveBeenCalledWith(expect.any(Error));
    });

    it('should call super.successHandler after sending email', async () => {
      const superHandler = jest.spyOn(superclass.prototype, 'successHandler');

      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData
        };
        return data[key];
      });
      await emailCaseworkerInstance.successHandler(req, res, next);

      expect(superHandler).toHaveBeenCalled();
      superHandler.mockRestore();
    });
  });

  describe('getCustomerPersonalisation() function', () => {
    it('should return personalisation object with customer data', () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData
        };
        return data[key];
      });
      const personalisation = emailCaseworkerInstance.getCustomerPersonalisation(req.sessionModel);

      expect(personalisation).toEqual(formattedTestEmailData);
    });

    it('should return \'not supplied\' when full name is missing', () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData,
          [SESSION.FULL_NAME]: undefined,
        };
        return data[key];
      });
      const personalisation = emailCaseworkerInstance.getCustomerPersonalisation(req.sessionModel);

      expect(personalisation['customer-name']).toBe('not supplied');
    });

    it('should return \'not supplied\' when question is missing', () => {
      req.sessionModel.get.mockImplementation(key => {
        const data = {
          ...testEmailData,
          [SESSION.QUESTION_FIELD]: undefined
        };
        return data[key];
      });
      const personalisation = emailCaseworkerInstance.getCustomerPersonalisation(req.sessionModel);

      expect(personalisation['customer-question']).toBe('not supplied');
    });

    it('should return \'not supplied\' for all fields when session is empty', () => {
      req.sessionModel.get.mockReturnValue(undefined);

      const personalisation = emailCaseworkerInstance.getCustomerPersonalisation(req.sessionModel);

      expect(personalisation['customer-name']).toBe('not supplied');
      expect(personalisation['customer-question']).toBe('not supplied');
    });
  });
});
