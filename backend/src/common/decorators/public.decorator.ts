/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   public.decorator.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 03:54:46 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 04:12:39 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

// Marque une route ou un contrôleur comme accessible sans JWT (Deny-by-default)
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);