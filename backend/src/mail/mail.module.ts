/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   mail.module.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/01 03:48:37 by adnen             #+#    #+#             */
/*   Updated: 2026/12/01 03:49:10 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Module } from '@nestjs/common';
import { MailService } from './mail.service.js';

@Module({
    providers: [MailService],
    exports: [MailService],
})
export class MailModule
{}