'use strict';

const NotifyClient = require('notifications-node-client').NotifyClient;
const logger = require('hof/lib/logger')({ env: process.env });
const { EMAIL } = require('../constants.js');

module.exports = class Emailer {
  constructor(emailConfig) {
    // Configuration check
    const requiredProperties = [
      'notifyApiKey',
      'caseworkerTemplateId',
      'caseworkerEmail',
      'caseworkerEmailReplyToId',
      'customerTemplateId',
      'customerEmailReplyToId'
    ];
    const missing = requiredProperties.filter(property => !emailConfig[property]);
    if (missing.length > 0) {
      const errorMsg = missing.map(property => `config.email ${property} is not defined`).join('\n');
      logger.error(errorMsg);
      throw new Error(errorMsg);
    }

    this.emailConfig = emailConfig;
    this.notifyClient = new NotifyClient(emailConfig.notifyApiKey);
  }

  async sendCaseworkerEmail(personalisation) {
    await this._sendEmail(
      this.emailConfig.caseworkerTemplateId,
      this.emailConfig.caseworkerEmail,
      personalisation,
      EMAIL.RECIPIENT_TYPE.CASEWORKER,
      this.emailConfig.caseworkerEmailReplyToId
    );
  }

  async sendCustomerEmail(emailAddress, personalisation) {
    await this._sendEmail(
      this.emailConfig.customerTemplateId,
      emailAddress,
      personalisation,
      EMAIL.RECIPIENT_TYPE.CUSTOMER,
      this.emailConfig.customerEmailReplyToId
    );
  }

  async _sendEmail(templateId, emailAddress, personalisation, recipientType, emailReplyToId = undefined) {
    const options = {
      personalisation
    };

    if (emailReplyToId) {
      options.emailReplyToId = emailReplyToId;
    }

    try {
      const response = await this.notifyClient.sendEmail(templateId, emailAddress, options);
      logger.info(`${recipientType} Email sent successfully: ${response?.data?.id || 'no id'}`);
    } catch (err) {
      const errorDetails = JSON.stringify(err.response?.data || '');
      const errorCode = err.code || '';
      const errorMessage = `Failed to send Email: ${errorCode} - ${err.message}; Cause: ${errorDetails}`;
      logger.error(errorMessage);
      throw (err);
    }
  }
};
