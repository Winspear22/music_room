/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   database.module.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/27 14:34:07 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 04:25:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Module } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import databaseConfig from '../config/database.config.js';

@Module({
    imports: [
        TypeOrmModule.forRootAsync({
            inject: [databaseConfig.KEY],
            useFactory: (db: ConfigType<typeof databaseConfig>) => ({
                type: 'postgres',
                uuidExtension: 'pgcrypto',
                host: db.host,
                port: db.port,
                username: db.user,
                password: db.password,
                database: db.name,
                autoLoadEntities: true,
                synchronize: false,
                // Ne JAMAIS logguer les requêtes avec -- PARAMETERS (fuite de hashs Argon2id, tokens et PII)
                logging: ['error', 'warn', 'schema', 'migration'],
            }),
        }),
    ],
})
export class DatabaseModule {}
