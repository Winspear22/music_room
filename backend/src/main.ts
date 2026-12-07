import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.setGlobalPrefix('api/v1'); // mise en place du préfixe api/v1 pour toutes les routes ce qui permet de dire que toutes les routes commencent par api/v1
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const configService = app.get(ConfigService);
  const frontendUrl = configService.get<string>('FRONTEND_URL', 'http://localhost:5173');
  app.enableCors({
    origin: [frontendUrl, 'http://localhost:8081', 'http://127.0.0.1:8081'],
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-App-Platform', 'X-App-Device', 'X-App-Version'],
  });

  // Configuration du Swagger
  if (configService.get<boolean>('SWAGGER_ENABLED', false))
  {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Music Room API')
      .setDescription(
        'Collaborative music events, live track voting, playlists & control delegation API. Made by adaloui and amlasri.',
      )
      .setVersion('1.0')
      .addBearerAuth(
        { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        'access-token',
      )
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  const port = configService.get<number>('PORT', 3000);
  await app.listen(port, '0.0.0.0');
}
await bootstrap();
