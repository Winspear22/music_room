/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   data-source.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/30 16:09:15 by adnen             #+#    #+#             */
/*   Updated: 2026/12/03 02:41:26 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import 'reflect-metadata';
import { DataSource } from 'typeorm';

export const AppDataSource = new DataSource({
  type: 'postgres',
  uuidExtension: 'pgcrypto',
  host: process.env.POSTGRES_HOST ?? 'postgresql',
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  username: process.env.POSTGRES_USER ?? 'music_room_admin',
  password: process.env.POSTGRES_PASSWORD ?? '',
  database: process.env.POSTGRES_DB ?? 'music_room',
  entities: ['dist/**/*.entity.js'],
  migrations: ['dist/database/migrations/*.js'],
  synchronize: false,
  logging: process.env.NODE_ENV === 'development',
});