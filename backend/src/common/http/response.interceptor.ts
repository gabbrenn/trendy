import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Response } from 'express';
import { map, type Observable } from 'rxjs';

export const RESPONSE_MESSAGE_KEY = 'response_message';
export const ResponseMessage = (message: string) => SetMetadata(RESPONSE_MESSAGE_KEY, message);

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  statusCode: number;
  message: string;
  data: T;
  timestamp: string;
}

function isAlreadyWrapped<T>(value: unknown): value is ApiSuccessResponse<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'success' in value &&
    (value as { success?: unknown }).success === true &&
    'statusCode' in value &&
    'timestamp' in value &&
    'data' in value
  );
}

@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiSuccessResponse<T | null>> {
  constructor(private readonly reflector: Reflector) {}

  intercept(
    context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiSuccessResponse<T | null>> {
    const response = context.switchToHttp().getResponse<Response>();
    const decoratorMessage = this.reflector.getAllAndOverride<string>(RESPONSE_MESSAGE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    return next.handle().pipe(
      map((payload): ApiSuccessResponse<T | null> => {
        if (isAlreadyWrapped<T | null>(payload)) {
          return payload;
        }

        const isMessageOnly =
          typeof payload === 'object' &&
          payload !== null &&
          !Array.isArray(payload) &&
          Object.keys(payload).length === 1 &&
          typeof (payload as Record<string, unknown>).message === 'string';

        const message =
          decoratorMessage ??
          (isMessageOnly ? ((payload as Record<string, unknown>).message as string) : 'Request successful');

        const data = isMessageOnly ? null : (payload ?? null);

        return {
          success: true,
          statusCode: response.statusCode,
          message,
          data,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
