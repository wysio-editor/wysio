import { version } from '../src/index';

describe('wysio', () => {
  it('exposes the package version', () => {
    expect(version).toMatch(/^\d+\.\d+\.\d+/);
  });
});
