import { describe, it, expect } from '@jest/globals';
import { AppError, isAppError, ERROR_CODES } from '../../src/core/errors';

describe('AppError', () => {
  it('creates an error with statusCode, code, message, and details', () => {
    const err = new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid input', { field: 'email' });
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(err.message).toBe('Invalid input');
    expect(err.details).toEqual({ field: 'email' });
    expect(err.name).toBe('Error');
  });

  it('serializes to JSON error envelope', () => {
    const err = new AppError(404, ERROR_CODES.NOT_FOUND, 'Material not found');
    const json = err.toJSON();
    expect(json).toEqual({
      error: {
        code: ERROR_CODES.NOT_FOUND,
        message: 'Material not found',
      },
    });
  });

  it('isAppError returns true for AppError instances', () => {
    expect(isAppError(new AppError(500, ERROR_CODES.INTERNAL_ERROR, 'boom'))).toBe(true);
    expect(isAppError(new Error('regular'))).toBe(false);
    expect(isAppError(null)).toBe(false);
  });

  it('ERROR_CODES contains expected values', () => {
    expect(ERROR_CODES.VALIDATION_ERROR).toBe('VALIDATION_ERROR');
    expect(ERROR_CODES.NOT_FOUND).toBe('NOT_FOUND');
    expect(ERROR_CODES.UNAUTHORIZED).toBe('UNAUTHORIZED');
    expect(ERROR_CODES.FORBIDDEN).toBe('FORBIDDEN');
    expect(ERROR_CODES.CONFLICT).toBe('CONFLICT');
    expect(ERROR_CODES.INSUFFICIENT_STOCK).toBe('INSUFFICIENT_STOCK');
    expect(ERROR_CODES.INVALID_STATE_TRANSITION).toBe('INVALID_STATE_TRANSITION');
    expect(ERROR_CODES.DUPLICATE_ENTRY).toBe('DUPLICATE_ENTRY');
  });
});
