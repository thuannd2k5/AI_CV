import {
  Catch,
  HttpException,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiFailure } from './api-failure.js';

function fallback(status: number, multipart: boolean) {
  switch (status) {
    case 400:
      return multipart
        ? new ApiFailure(
            status,
            'INVALID_UPLOAD',
            'Chỉ tải lên một tệp PDF mỗi lần.',
          )
        : new ApiFailure(status, 'INVALID_REQUEST', 'Yêu cầu không hợp lệ.');
    case 404:
      return new ApiFailure(
        status,
        'ROUTE_NOT_FOUND',
        'Không tìm thấy API yêu cầu.',
      );
    case 413:
      return multipart
        ? new ApiFailure(
            status,
            'PDF_TOO_LARGE',
            'PDF vượt quá giới hạn 5 MiB.',
          )
        : new ApiFailure(
            status,
            'REQUEST_TOO_LARGE',
            'Yêu cầu vượt quá dung lượng cho phép.',
          );
    default:
      return new ApiFailure(
        status,
        'REQUEST_FAILED',
        'Không thể xử lý yêu cầu.',
        status >= 500,
      );
  }
}

@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    if (response.destroyed) return;
    if (response.headersSent) {
      response.destroy();
      return;
    }

    const request = http.getRequest<Request>();
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const failure =
      error instanceof ApiFailure
        ? error
        : fallback(status, Boolean(request.is('multipart/form-data')));
    const { body } = failure;
    response.set('Cache-Control', 'no-store');
    if (body.retryAfterSeconds !== undefined) {
      response.set('Retry-After', String(body.retryAfterSeconds));
    }
    response.status(status).json(body);
  }
}
