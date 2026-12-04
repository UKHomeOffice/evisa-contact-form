'use strict';

const Emailer = require('./emailer.js');
const { SESSION } = require('../constants.js');

const emailCaseworker = emailConfig => superclass => class EmailCaseworker extends superclass {
  constructor(...args) {
    super(...args);
    this.emailer = new Emailer(emailConfig);
  }

  async successHandler(req, res, next) {
    if (req.body['continue-button']) {
      const personalisation = this.getCaseworkerPersonalisation(req.sessionModel);
      try {
        await this.emailer.sendCaseworkerEmail(personalisation);
      } catch (error) {
        return next(new Error(req.translate('errors.email.caseworker'), {cause: error}));
      }
    }
    return super.successHandler(req, res, next);
  }

  getCaseworkerPersonalisation(session) {
    const notSupplied = 'not supplied';
    const noneSupplied = 'none supplied';

    const referenceNumber = session.get(SESSION.BRP_NUMBER) ||
        session.get(SESSION.URN_NUMBER) ||
        session.get(SESSION.PASSPORT_NUMBER) ||
        session.get(SESSION.OTHER_REFERENCE_NUMBER) ||
        notSupplied;

    const uploadedFileLinks = (session.get(SESSION.IMAGES_UPLOADED) || [])
      .map(file => `[${file.name}](${file.generatedLink})`)
      .join('\n')
        || noneSupplied;

    return {
      'customer-name': session.get(SESSION.FULL_NAME) || notSupplied,
      'customer-email': session.get(SESSION.EMAIL_FIELD) || notSupplied,
      'customer-phone': session.get(SESSION.CONTACT_NUMBER) || notSupplied,
      'reference-number': referenceNumber,
      'customer-question': session.get(SESSION.QUESTION_FIELD) || notSupplied,
      'uploaded-files': uploadedFileLinks
    };
  }
};
module.exports = emailCaseworker;
