import { passwordProblem } from '@/lib/passwordRules';

describe('passwordProblem', () => {
  it('accepts 8+ characters with a letter and a digit', () => {
    expect(passwordProblem('kitchen42')).toBeNull();
    expect(passwordProblem('A1b2c3d4')).toBeNull();
  });

  it('rejects short, letter-only and digit-only passwords', () => {
    expect(passwordProblem('kit42')).not.toBeNull();
    expect(passwordProblem('kitchenpass')).not.toBeNull();
    expect(passwordProblem('12345678')).not.toBeNull();
  });
});
