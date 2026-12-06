import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import databaseConfig from './config/database.config.js';
import mailConfig from './config/mail.config.js';
import redisConfig from './config/redis.config.js';
import { envValidationSchema } from './config/env.validation.js';
import { DatabaseModule } from './database/database.module.js';
import { DatabaseExceptionFilter } from './common/filters/database-exception.filter.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { UnknownExceptionFilter } from './common/filters/unknown-exception.filter.js';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { ClassSerializerInterceptor } from '@nestjs/common';
import { HealthModule } from './health/health.module.js';
import { RedisModule } from './redis/redis.module.js';
import { MailModule } from './mail/mail.module.js';
import { UsersModule } from './users/users.module.js';
import { FriendsModule } from './friends/friends.module.js';
import authConfig from './config/auth.config.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig, redisConfig, mailConfig, authConfig],
      validationSchema: envValidationSchema,
    }),
    DatabaseModule,
    HealthModule,
    RedisModule,
    MailModule,
    UsersModule,
    FriendsModule,
  ],
  controllers: [AppController],
  providers: [AppService, 
  { provide: APP_INTERCEPTOR, useClass: ClassSerializerInterceptor }, //APP_INTERCEPTOR : "applique ce filtre avant et après les controllers (réservé au interceptor)"
  { provide: APP_FILTER, useClass: UnknownExceptionFilter },
  { provide: APP_FILTER, useClass: HttpExceptionFilter },
  { provide: APP_FILTER, useClass: DatabaseExceptionFilter },], //APP_FILTER : "applique ce filtrer à toute l'appli"
})
export class AppModule {}
