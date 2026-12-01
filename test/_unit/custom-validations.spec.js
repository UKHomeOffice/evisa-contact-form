const { URNValidator } = require('../../apps/evisa/fields/index.js');

describe('Custom Validators', () => {
  describe('URNValidator', () => {
    it('Returns true for valid URN with - or / separators between 16 and 22 chars in length', () => {
      expect(URNValidator('1111-2222-3333-4444')).toBe(true); // 19 characters
      expect(URNValidator('1111/2222/3333/4444')).toBe(true);
    });

    it('Returns false for invalid URN strings', () => {
      expect(URNValidator('')).toBe(false);
      expect(URNValidator('1234567890123456')).toBe(false);
      expect(URNValidator('111-222-333-444')).toBe(false);
      expect(URNValidator('1111-2222-3333')).toBe(false); // 14 characters
      expect(URNValidator('1111/2222/3333/444')).toBe(false); // 18 characters
      expect(URNValidator('1111/2222/3333/4444/5555')).toBe(false); // 24 characters
      expect(URNValidator('123456789012345')).toBe(false);
      expect(URNValidator('123456789012345X')).toBe(false);
      expect(URNValidator('12345678901234567')).toBe(false);
      expect(URNValidator('nonedigitsnother')).toBe(false);
      expect(URNValidator('specialsno!"£$*=')).toBe(false);
    });
  });
});
