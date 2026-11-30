'use strict';

let mockLoggerInstance;
jest.mock('hof/lib/logger', () => {
  return jest.fn(() => {
    mockLoggerInstance = {
      error: jest.fn(),
      info: jest.fn()
    };
    return mockLoggerInstance;
  });
});

let mockNotifyClientInstance;
jest.mock('notifications-node-client', () => {
  return {
    NotifyClient: jest.fn(() => {
      mockNotifyClientInstance = {
        sendEmail: jest.fn()
      };
      return mockNotifyClientInstance;
    })
  };
});

const Emailer = require('../../../apps/evisa/behaviours/emailer');
const { EMAIL } = require('../../../apps/evisa/constants');

describe('Emailer behaviour', () => {
  let emailer;
  let emailConfig;

  beforeEach(() => {
    jest.clearAllMocks();

    emailConfig = {
      notifyApiKey: 'test-api-key',
      caseworkerTemplateId: 'caseworker-template-id',
      caseworkerEmail: 'caseworker@example.com',
      caseworkerEmailReplyToId: 'caseworker-reply-to-id',
      customerTemplateId: 'customer-template-id',
      customerEmailReplyToId: 'customer-reply-to-id'
    };

    emailer = new Emailer(emailConfig);
  });

  describe('constructor', () => {
    it('should create an Emailer instance with valid config', () => {
      const emailer = new Emailer(emailConfig);

      expect(emailer.emailConfig).toEqual(emailConfig);
      expect(emailer.notifyClient).toBeDefined();
    });

    it('should throw error when notifyApiKey is missing', () => {
      const invalidConfig = { ...emailConfig, notifyApiKey: undefined };

      expect(() => new Emailer(invalidConfig)).toThrow(/notifyApiKey is not defined/);
      expect(mockLoggerInstance.error).toHaveBeenCalledWith(expect.any(String));
    });

    it('should throw error when caseworkerTemplateId is missing', () => {
      const invalidConfig = { ...emailConfig, caseworkerTemplateId: undefined };

      expect(() => new Emailer(invalidConfig)).toThrow(/caseworkerTemplateId is not defined/);
      expect(mockLoggerInstance.error).toHaveBeenCalledWith(expect.any(String));
    });

    it('should throw error when caseworkerEmail is missing', () => {
      const invalidConfig = { ...emailConfig, caseworkerEmail: undefined };

      expect(() => new Emailer(invalidConfig)).toThrow(/caseworkerEmail is not defined/);
      expect(mockLoggerInstance.error).toHaveBeenCalledWith(expect.any(String));
    });

    it('should throw error when caseworkerEmailReplyToId is missing', () => {
      const invalidConfig = { ...emailConfig, caseworkerEmailReplyToId: undefined };

      expect(() => new Emailer(invalidConfig)).toThrow(/caseworkerEmailReplyToId is not defined/);
      expect(mockLoggerInstance.error).toHaveBeenCalledWith(expect.any(String));
    });

    it('should throw error when customerTemplateId is missing', () => {
      const invalidConfig = { ...emailConfig, customerTemplateId: undefined };

      expect(() => new Emailer(invalidConfig)).toThrow(/customerTemplateId is not defined/);
      expect(mockLoggerInstance.error).toHaveBeenCalledWith(expect.any(String));
    });

    it('should throw error when customerEmailReplyToId is missing', () => {
      const invalidConfig = { ...emailConfig, customerEmailReplyToId: undefined };

      expect(() => new Emailer(invalidConfig)).toThrow(/customerEmailReplyToId is not defined/);
      expect(mockLoggerInstance.error).toHaveBeenCalledWith(expect.any(String));
    });

    it('should throw error when multiple properties are missing', () => {
      const invalidConfig = {
        notifyApiKey: 'test-api-key'
      };

      expect(() => new Emailer(invalidConfig)).toThrow();
      expect(mockLoggerInstance.error).toHaveBeenCalledWith(expect.any(String));
    });
  });

  describe('sendCaseworkerEmail() function', () => {
    it('should send email to caseworker with correct parameters', async () => {
      const personalisation = {
        'customer-name': 'John Doe',
        'customer-email': 'john@example.com'
      };
      mockNotifyClientInstance.sendEmail.mockResolvedValue({
        data: { id: 'email-id-123' }
      });

      await expect(emailer.sendCaseworkerEmail(personalisation)).resolves.toBeUndefined();
      expect(mockNotifyClientInstance.sendEmail).toHaveBeenCalledWith(
        'caseworker-template-id',
        'caseworker@example.com',
        expect.objectContaining({
          personalisation,
          emailReplyToId: 'caseworker-reply-to-id'
        })
      );
    });

    it('should throw error when notify client fails', async () => {
      const personalisation = { 'customer-name': 'Test' };
      const error = new Error('Notify service error');
      error.response = { data: { error: 'rate limit exceeded' } };
      error.code = 'RATE_LIMIT';

      mockNotifyClientInstance.sendEmail.mockRejectedValue(error);

      await expect(emailer.sendCaseworkerEmail(personalisation)).rejects.toThrow();
    });
  });

  describe('sendCustomerEmail() function', () => {
    it('should send email to customer with correct parameters', async () => {
      const emailAddress = 'customer@example.com';
      const personalisation = {
        'customer-name': 'John Doe',
        'customer-question': 'Help needed'
      };
      mockNotifyClientInstance.sendEmail.mockResolvedValue({
        data: { id: 'email-id-789' }
      });

      await expect(emailer.sendCustomerEmail(emailAddress, personalisation)).resolves.toBeUndefined();
      expect(mockNotifyClientInstance.sendEmail).toHaveBeenCalledWith(
        'customer-template-id',
        'customer@example.com',
        expect.objectContaining({
          personalisation,
          emailReplyToId: 'customer-reply-to-id'
        })
      );
    });

    it('should throw error when notify client fails for customer email', async () => {
      const emailAddress = 'customer@example.com';
      const personalisation = { 'customer-name': 'Test' };
      const error = new Error('Notify service error');
      error.response = { data: { error: 'invalid email address' } };
      error.code = 'INVALID_EMAIL';

      mockNotifyClientInstance.sendEmail.mockRejectedValue(error);

      await expect(emailer.sendCustomerEmail(emailAddress, personalisation)).rejects.toThrow();
    });
  });

  describe('_sendEmail() function', () => {
    it('should send email with all options when emailReplyToId is provided', async () => {
      const templateId = 'template-123';
      const emailAddress = 'recipient@example.com';
      const personalisation = { 'key': 'value' };
      const recipientType = 'Test Recipient';
      const emailReplyToId = 'reply-to-id-123';

      mockNotifyClientInstance.sendEmail.mockResolvedValue({
        data: { id: 'email-id-123' }
      });

      await emailer._sendEmail(templateId, emailAddress, personalisation, recipientType, emailReplyToId);

      expect(mockNotifyClientInstance.sendEmail).toHaveBeenCalledWith(
        templateId,
        emailAddress,
        {
          personalisation,
          emailReplyToId
        }
      );
    });

    it('should send email without emailReplyToId when not provided', async () => {
      const templateId = 'template-456';
      const emailAddress = 'recipient@example.com';
      const personalisation = { 'key': 'value' };
      const recipientType = 'Test Recipient';

      mockNotifyClientInstance.sendEmail.mockResolvedValue({
        data: { id: 'email-id-456' }
      });

      await emailer._sendEmail(templateId, emailAddress, personalisation, recipientType);

      expect(mockNotifyClientInstance.sendEmail).toHaveBeenCalledWith(
        templateId,
        emailAddress,
        {
          personalisation
        }
      );
    });

    it('should log ID when response contains email ID', async () => {
      const templateId = 'template-789';
      const emailAddress = 'recipient@example.com';
      const personalisation = { 'key': 'value' };
      const recipientType = EMAIL.RECIPIENT_TYPE.CASEWORKER;
      const data = { id: 'unique-email-id-789' };
      const logMessage = recipientType + ' Email sent successfully: ' + data.id;

      mockNotifyClientInstance.sendEmail.mockResolvedValue({
        data
      });

      await expect(emailer._sendEmail(templateId, emailAddress, personalisation, recipientType))
        .resolves.toBeUndefined();
      expect(mockLoggerInstance.info).toHaveBeenCalledWith(logMessage);
    });

    it('should log \'no id\' when response has no email ID', async () => {
      const templateId = 'template-999';
      const emailAddress = 'recipient@example.com';
      const personalisation = { 'key': 'value' };
      const recipientType = EMAIL.RECIPIENT_TYPE.CUSTOMER;
      const logMessage = recipientType + ' Email sent successfully: no id';


      mockNotifyClientInstance.sendEmail.mockResolvedValue({
        data: {}
      });

      await expect(emailer._sendEmail(templateId, emailAddress, personalisation, recipientType))
        .resolves.toBeUndefined();
      expect(mockLoggerInstance.info).toHaveBeenCalledWith(logMessage);
    });

    it('should handle errors with response data', async () => {
      const templateId = 'template-error-1';
      const emailAddress = 'recipient@example.com';
      const personalisation = { 'key': 'value' };
      
      const error = new Error('API Error');
      error.response = { data: { error: 'Template not found' } };
      error.code = 'TEMPLATE_NOT_FOUND';

      mockNotifyClientInstance.sendEmail.mockRejectedValue(error);

      await expect(emailer._sendEmail(templateId, emailAddress, personalisation, 'Test')).rejects.toThrow('API Error');
      expect(mockLoggerInstance.error).toHaveBeenCalled();
    });

    it('should handle errors without response data', async () => {
      const templateId = 'template-error-2';
      const emailAddress = 'recipient@example.com';
      const personalisation = { 'key': 'value' };
      const error = new Error('Network error');

      mockNotifyClientInstance.sendEmail.mockRejectedValue(error);

      await expect(emailer._sendEmail(templateId, emailAddress, personalisation, 'Test')).rejects.toThrow('Network error');
    });

    it('should re-throw the original error', async () => { 
      const templateId = 'template-error-3';
      const emailAddress = 'recipient@example.com';
      const personalisation = { 'key': 'value' };
      const originalError = new Error('Original error');

      mockNotifyClientInstance.sendEmail.mockRejectedValue(originalError);

      await expect(emailer._sendEmail(templateId, emailAddress, personalisation, 'Test')).rejects.toThrow(originalError);
    });
  });
});
