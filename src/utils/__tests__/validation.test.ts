import { emailSchema, passwordSchema, pesoAmountSchema } from '../validation';

describe('emailSchema', () => {
  it('accepts and normalizes a valid email', () => {
    expect(emailSchema.parse(' User@Example.com ')).toBe('user@example.com');
  });

  it('rejects an invalid email', () => {
    expect(() => emailSchema.parse('not-an-email')).toThrow();
  });
});

describe('passwordSchema', () => {
  it('accepts a password with upper, lower, and a number', () => {
    expect(() => passwordSchema.parse('Password1')).not.toThrow();
  });

  it('rejects a password shorter than 8 characters', () => {
    expect(() => passwordSchema.parse('Pw1')).toThrow();
  });

  it('rejects a password missing a number', () => {
    expect(() => passwordSchema.parse('Password')).toThrow();
  });

  it('rejects a password missing an uppercase letter', () => {
    expect(() => passwordSchema.parse('password1')).toThrow();
  });
});

describe('pesoAmountSchema', () => {
  it('accepts a valid peso amount', () => {
    expect(pesoAmountSchema.parse(15.5)).toBe(15.5);
  });

  it('rejects zero and negative amounts', () => {
    expect(() => pesoAmountSchema.parse(0)).toThrow();
    expect(() => pesoAmountSchema.parse(-5)).toThrow();
  });

  it('rejects amounts with more than 2 decimal places', () => {
    expect(() => pesoAmountSchema.parse(15.555)).toThrow();
  });

  it('rejects unreasonably large amounts', () => {
    expect(() => pesoAmountSchema.parse(1_000_000)).toThrow();
  });
});
