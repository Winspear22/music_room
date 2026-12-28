import {
  ClassSerializerInterceptor,
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard.js';
import { DatabaseExceptionFilter } from './common/filters/database-exception.filter.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { UnknownExceptionFilter } from './common/filters/unknown-exception.filter.js';
import { ClientLogMiddleware } from './common/middleware/client-log.middleware.js';
import authConfig from './config/auth.config.js';
import databaseConfig from './config/database.config.js';
import { envValidationSchema } from './config/env.validation.js';
import mailConfig from './config/mail.config.js';
import redisConfig from './config/redis.config.js';
import { DatabaseModule } from './database/database.module.js';
import { FriendsModule } from './friends/friends.module.js';
import { HealthModule } from './health/health.module.js';
import { DelegationModule } from './delegation/delegation.module.js';
import { MusicModule } from './music/music.module.js';
import { PlaylistsModule } from './playlists/playlists.module.js';
import { MailModule } from './mail/mail.module.js';
import { RedisModule } from './redis/redis.module.js';
import { UsersModule } from './users/users.module.js';
import oauthConfig from './config/oauth.config.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig, redisConfig, mailConfig, authConfig, oauthConfig],
      validationSchema: envValidationSchema,
    }),
      DatabaseModule,
      HealthModule,
      RedisModule,
      MailModule,
      UsersModule,
      FriendsModule,
      AuthModule,
      PlaylistsModule,
      MusicModule,
      DelegationModule,
  ],
  controllers: [AppController],
  providers: [AppService,
  { provide: APP_GUARD, useClass: JwtAuthGuard }, // Bloque toutes les routes sans JWT sauf @Public()
  { provide: APP_INTERCEPTOR, useClass: ClassSerializerInterceptor }, //APP_INTERCEPTOR : "applique ce filtre avant et après les controllers (réservé au interceptor)"
  { provide: APP_FILTER, useClass: UnknownExceptionFilter },
  { provide: APP_FILTER, useClass: HttpExceptionFilter },
  { provide: APP_FILTER, useClass: DatabaseExceptionFilter },], //APP_FILTER : "applique ce filtrer à toute l'appli"
})
export class AppModule implements NestModule
{
    configure(consumer: MiddlewareConsumer): void
    {
        consumer.apply(ClientLogMiddleware).forRoutes('*path');
    }
}
