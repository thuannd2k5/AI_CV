import { HttpException } from '@nestjs/common';

type FailureBody = {
  code: string;
  message: string;
  retryable: boolean;
  retryAfterSeconds?: number;
};

export class ApiFailure extends HttpException {
  readonly body: FailureBody;

  constructor(
    status: number,
    code: string,
    message: string,
    retryable = false,
    retryAfterSeconds?: number,
  ) {
    const body: FailureBody = { code, message, retryable };
    if (retryAfterSeconds !== undefined)
      body.retryAfterSeconds = retryAfterSeconds;
    super(body, status);
    this.body = body;
  }
}
