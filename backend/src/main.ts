import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import {
  BadRequestException,
  ConsoleLogger,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { ValidationErrorResponse } from './models/errors.models';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: new ConsoleLogger({ prefix: 'B1MO Agent' }),
  });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT') || 3001;
  const host = configService.get<string>('HOST') || '0.0.0.0';
  const apiPrefix = configService.get<string>('API_PREFIX') || '/api';
  const swaggerPrefix =
    configService.get<string>('SWAGGER_PREFIX') || '/swagger';

  app.setGlobalPrefix(apiPrefix);

  const config = new DocumentBuilder()
    .setTitle('API Documentation')
    .setDescription('The API description')
    .setVersion('1.0')
    .addSecurity('ApiKeyAuth', {
      type: 'apiKey',
      in: 'header',
      name: 'x-api-key',
    })
    .addSecurityRequirements('ApiKeyAuth')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup(swaggerPrefix, app, document, {
    jsonDocumentUrl: 'swagger/json',
    swaggerOptions: {
      requestInterceptor: (req: any) => {
        req.credentials = 'include';
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        return req;
      },
    },
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      exceptionFactory: (errors: ValidationError[]): never => {
        const details = errors.map((err) => ({
          field: err.property,
          message: Object.values(err.constraints ?? {}).join(', '),
        }));

        const errorResponse: ValidationErrorResponse = {
          statusCode: 400,
          message: details.map((detail) => detail.message),
          error: 'Bad Request',
          details,
        };

        throw new BadRequestException({
          statusCode: errorResponse.statusCode,
          message: errorResponse.message,
          error: errorResponse.error,
          details: errorResponse.details,
        });
      },
    }),
  );

  app.use(cookieParser());

  await app.listen(port, host);
}

// eslint-disable-next-line @typescript-eslint/no-floating-promises
bootstrap();
