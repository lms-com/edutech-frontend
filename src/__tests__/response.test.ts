import { describe, it, expect } from 'vitest';
import { unwrap, unwrapPage } from '../api/response';

describe('API response unwrap helpers', () => {
  it('unwraps valid ApiEnvelope with code 200', () => {
    const data = unwrap({ code: 200, message: 'OK', data: { id: 'c1', title: 'React' } });
    expect(data).toEqual({ id: 'c1', title: 'React' });
  });

  it('throws when envelope is null or undefined', () => {
    expect(() => unwrap(null)).toThrowError();
    expect(() => unwrap(undefined)).toThrowError();
  });

  it('throws when envelope code is not 200', () => {
    expect(() => unwrap({ code: 403, message: 'Forbidden', data: {} })).toThrowError('Forbidden');
  });

  it('throws when envelope data is null', () => {
    expect(() => unwrap({ code: 200, message: 'Empty', data: null })).toThrowError('Empty');
  });

  it('unwraps Spring PageDto properly', () => {
    const page = unwrapPage({
      code: 200,
      message: 'OK',
      data: {
        content: [{ id: '1' }, { id: '2' }],
        totalElements: 12,
        totalPages: 2,
        number: 0,
        size: 10,
        first: true,
        last: false,
      },
    });
    expect(page).toEqual({
      items: [{ id: '1' }, { id: '2' }],
      totalElements: 12,
      totalPages: 2,
      page: 0,
      size: 10,
    });
  });
});
