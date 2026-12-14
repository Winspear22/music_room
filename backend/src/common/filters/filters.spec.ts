import { type ArgumentsHost, BadRequestException, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { vi } from 'vitest';
import { DatabaseExceptionFilter } from './database-exception.filter.js';
import { HttpExceptionFilter } from './http-exception.filter.js';
import { UnknownExceptionFilter } from './unknown-exception.filter.js';

function createMockHost() {
  const json = vi.fn();
  const status = vi.fn().mockReturnValue({ json });
  const getResponse = () => ({ status });
  const getRequest = () => ({ method: 'GET', url: '/api/v1/test' });

  const host = {
    switchToHttp: () => ({ getResponse, getRequest }),
  } as unknown as ArgumentsHost;

  return { host, status, json };
}

describe('Exception Filters', () => {
  it('HttpExceptionFilter formats standard HttpException', () => {
    const filter = new HttpExceptionFilter();
    const { host, status, json } = createMockHost();

    filter.catch(new NotFoundException('User not found'), host);

    expect(status).toHaveBeenCalledWith(404);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 404,
        error: 'Not Found',
        message: 'User not found',
        path: '/api/v1/test',
      }),
    );
  });

  it('HttpExceptionFilter preserves array messages from ValidationPipe', () => {
    const filter = new HttpExceptionFilter();
    const { host, status, json } = createMockHost();

    filter.catch(new BadRequestException(['email must be an email']), host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        message: ['email must be an email'],
      }),
    );
  });

  it('DatabaseExceptionFilter maps unique violation (23505) to 409 Conflict', () => {
    const filter = new DatabaseExceptionFilter();
    const { host, status, json } = createMockHost();

    const pgErr = new QueryFailedError('INSERT ...', [], { code: '23505' } as unknown as Error);
    filter.catch(pgErr, host);

    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        error: 'Conflict',
        message: 'Resource already exists',
      }),
    );
  });

  it('DatabaseExceptionFilter maps invalid UTF-8 / NUL byte (22021) to 400 Bad Request', () => {
    const filter = new DatabaseExceptionFilter();
    const { host, status, json } = createMockHost();

    const pgErr = new QueryFailedError('SELECT ...', [], { code: '22021' } as unknown as Error);
    filter.catch(pgErr, host);

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        error: 'Bad Request',
        message: 'Invalid input encoding or syntax',
      }),
    );
  });

  it('UnknownExceptionFilter hides internal error details on 500', () => {
    const filter = new UnknownExceptionFilter();
    const { host, status, json } = createMockHost();

    filter.catch(new Error('SELECT secret FROM users failed'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 500,
        error: 'Internal Server Error',
        message: 'Internal server error',
      }),
    );
  });
});

