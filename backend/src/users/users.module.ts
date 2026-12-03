/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   users.module.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 02:44:38 by adnen             #+#    #+#             */
/*   Updated: 2026/12/03 02:44:49 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// backend/src/users/users.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity.js';

@Module({
  // Enregistre l'entité User auprès de TypeORM (chargée via autoLoadEntities: true)
  imports: [TypeOrmModule.forFeature([User])],
  // Exporte TypeOrmModule pour que FriendsModule / AuthModule puissent injecter Repository<User>
  exports: [TypeOrmModule],
})
export class UsersModule {}