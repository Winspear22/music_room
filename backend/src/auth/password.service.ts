/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   password.service.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 03:31:29 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 03:40:41 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';

@Injectable()
export class PasswordService
{
    async hashPassword(plainPassword: string): Promise<string>
    {
        const hash = argon2.hash(plainPassword,
            {
                type: argon2.argon2id,
                memoryCost: 19456, // 19MB pour empêcher le brut force, car les GPUs peuvent tester des milliers de mdp par secondes
                timeCost: 2, // nombre d'itérations (nombre de tours), les itérations sont le nombre de fois que l'algorithme va passer sur le hash
                parallelism: 1, // nombre de threads à utiliser, les threads sont les CPU qui vont travailler sur le hash
            }
        );
        return hash;
    }

    async verifyPassword(hash: string, plainPassword: string): Promise<boolean>
    {
        try // Il faut un try et catch car argon2.verify peut throw une erreur si le hash est invalide, et comme le hash est stocké en base de données, il peut être corrompu
        {    
            return await argon2.verify(hash, plainPassword);
        }
        catch
        {
            return false;
        }
    }
}

