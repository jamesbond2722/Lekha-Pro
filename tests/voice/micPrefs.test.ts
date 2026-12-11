import { describe, expect, it } from 'vitest';
import { MIC_SETTING_KEY, readSettingValue } from '../../src/components/voice/micPrefs';

describe('readSettingValue', () => {
  it('reads from a plain key/value object', () => {
    expect(readSettingValue({ [MIC_SETTING_KEY]: 'abc' }, MIC_SETTING_KEY)).toBe('abc');
  });
  it('reads from { success, settings } and { data } shapes', () => {
    expect(readSettingValue({ success: true, settings: { [MIC_SETTING_KEY]: 'x' } }, MIC_SETTING_KEY)).toBe('x');
    expect(readSettingValue({ success: true, data: { [MIC_SETTING_KEY]: 'y' } }, MIC_SETTING_KEY)).toBe('y');
  });
  it('reads from a list of key/value rows', () => {
    expect(readSettingValue([{ key: 'other', value: '1' }, { key: MIC_SETTING_KEY, value: 'z' }], MIC_SETTING_KEY)).toBe('z');
  });
  it('returns empty text when missing', () => {
    expect(readSettingValue(null, MIC_SETTING_KEY)).toBe('');
    expect(readSettingValue({}, MIC_SETTING_KEY)).toBe('');
  });
  it('throws the real error when the reply says it failed', () => {
    expect(() => readSettingValue({ success: false, error: 'locked' }, MIC_SETTING_KEY)).toThrow();
  });
});
