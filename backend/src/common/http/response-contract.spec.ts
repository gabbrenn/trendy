import {
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  type INestApplication,
  NotFoundException,
  Post,
  Body,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { IsEmail, MinLength } from 'class-validator';
import request from 'supertest';
import { AllExceptionsFilter } from './http-exception.filter';
import { ResponseInterceptor, ResponseMessage } from './response.interceptor';

class TestRegisterDto {
  @IsEmail({}, { message: 'Email must be valid' })
  email!: string;

  @MinLength(8, { message: 'Password must contain at least 8 characters' })
  password!: string;
}

@Controller('test-contract')
class TestContractController {
  @Get('ok')
  @ResponseMessage('Items fetched')
  getOk() {
    return { items: [1, 2] };
  }

  @Post('created')
  @ResponseMessage('Resource created')
  postCreated(@Body() dto: TestRegisterDto) {
    return { email: dto.email };
  }

  @Get('wrapped')
  getAlreadyWrapped() {
    return {
      success: true,
      statusCode: 200,
      message: 'Already wrapped',
      data: { ok: true },
      timestamp: '2026-12-21T10:30:00.000Z',
    };
  }

  @Post('invalid-login')
  invalidLogin() {
    throw new UnauthorizedException('Invalid email or password');
  }

  @Get('unauthorized')
  unauthorized() {
    throw new UnauthorizedException('Authentication required');
  }

  @Get('forbidden')
  forbidden() {
    throw new ForbiddenException('Access denied');
  }

  @Get('not-found')
  notFound() {
    throw new NotFoundException('Resource not found');
  }

  @Get('conflict')
  conflict() {
    throw new ConflictException('Account already exists');
  }

  @Get('prisma-conflict')
  prismaConflict() {
    throw new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '6.19.3',
    });
  }

  @Get('unexpected')
  unexpected() {
    throw new Error('Sensitive database connection string secret');
  }
}

describe('Standard API Response Contract', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [TestContractController],
      providers: [
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('formats GET 200 responses with standard success envelope', async () => {
    const res = await request(app.getHttpServer()).get('/api/test-contract/ok').expect(200);
    expect(res.body).toMatchObject({
      success: true,
      statusCode: 200,
      message: 'Items fetched',
      data: { items: [1, 2] },
    });
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('formats POST 201 responses with standard success envelope', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/test-contract/created')
      .send({ email: 'user@trendy.rw', password: 'Password123!' })
      .expect(201);

    expect(res.body).toMatchObject({
      success: true,
      statusCode: 201,
      message: 'Resource created',
      data: { email: 'user@trendy.rw' },
    });
  });

  it('does not double-wrap already wrapped responses', async () => {
    const res = await request(app.getHttpServer()).get('/api/test-contract/wrapped').expect(200);
    expect(res.body).toEqual({
      success: true,
      statusCode: 200,
      message: 'Already wrapped',
      data: { ok: true },
      timestamp: '2026-12-21T10:30:00.000Z',
    });
  });

  it('formats validation errors with 400 and errors array without data', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/test-contract/created')
      .send({ email: 'bad-email', password: 'short' })
      .expect(400);

    expect(res.body).toMatchObject({
      success: false,
      statusCode: 400,
      message: 'Validation failed',
      errors: ['Email must be valid', 'Password must contain at least 8 characters'],
      path: '/api/test-contract/created',
    });
    expect(res.body.data).toBeUndefined();
  });

  it('formats 401 invalid login and unauthorized responses', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/test-contract/invalid-login')
      .expect(401);
    expect(loginRes.body).toMatchObject({
      success: false,
      statusCode: 401,
      message: 'Invalid email or password',
      path: '/api/test-contract/invalid-login',
    });
    expect(loginRes.body.data).toBeUndefined();
    expect(loginRes.body.errors).toBeUndefined();

    const unauthRes = await request(app.getHttpServer())
      .get('/api/test-contract/unauthorized')
      .expect(401);
    expect(unauthRes.body.statusCode).toBe(401);
  });

  it('formats 403 forbidden, 404 not found, and 409 conflict responses', async () => {
    const forbiddenRes = await request(app.getHttpServer())
      .get('/api/test-contract/forbidden')
      .expect(403);
    expect(forbiddenRes.body).toMatchObject({
      success: false,
      statusCode: 403,
      message: 'Access denied',
      path: '/api/test-contract/forbidden',
    });

    const notFoundRes = await request(app.getHttpServer())
      .get('/api/test-contract/not-found')
      .expect(404);
    expect(notFoundRes.body).toMatchObject({
      success: false,
      statusCode: 404,
      message: 'Resource not found',
      path: '/api/test-contract/not-found',
    });

    const conflictRes = await request(app.getHttpServer())
      .get('/api/test-contract/conflict')
      .expect(409);
    expect(conflictRes.body).toMatchObject({
      success: false,
      statusCode: 409,
      message: 'Account already exists',
      path: '/api/test-contract/conflict',
    });

    const prismaConflictRes = await request(app.getHttpServer())
      .get('/api/test-contract/prisma-conflict')
      .expect(409);
    expect(prismaConflictRes.body.statusCode).toBe(409);
  });

  it('masks unexpected 500 server errors without leaking stack traces', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/test-contract/unexpected')
      .expect(500);

    expect(res.body).toMatchObject({
      success: false,
      statusCode: 500,
      message: 'Internal server error',
      path: '/api/test-contract/unexpected',
    });
    expect(JSON.stringify(res.body)).not.toContain('Sensitive database');
    expect(res.body.data).toBeUndefined();
  });
});
