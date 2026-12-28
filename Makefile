# **************************************************************************** #
#                                                                              #
#                                                         :::      ::::::::    #
#    Makefile                                           :+:      :+:    :+:    #
#                                                     +:+ +:+         +:+      #
#    By: adaloui <adaloui@student.42.fr>            +#+  +:+       +#+         #
#                                                 +#+#+#+#+#+   +#+            #
#    Created: 2026/11/25 10:13:11 by adnen             #+#    #+#              #
#    Updated: 2026/12/27 16:33:38 by adaloui          ###   ########.fr        #
#                                                                              #
# **************************************************************************** #

# Détecte automatiquement docker compose (v2) ou docker-compose (v1)
COMPOSE := $(shell docker compose version >/dev/null 2>&1 && echo "docker compose" || echo "docker-compose")

# Adapte l'UID du conteneur : 0:0 sous Podman rootless (42), 1000:1000 sous Docker classique
IS_PODMAN := $(shell docker --version 2>&1 | grep -qi podman && echo 1 || echo 0)
ifeq ($(IS_PODMAN),1)
  export CONTAINER_USER ?= 0:0
else
  export CONTAINER_USER ?= 1000:1000
endif

# Cible par défaut : lance toute la stack en arrière-plan
all: up

# Construit et démarre les conteneurs en arrière-plan (-d) avec volumes anonymes neufs (-V)
up:
	$(COMPOSE) up -d --build -V

# Construit et démarre les conteneurs au premier plan (logs en direct, Ctrl+C pour arrêter)
dev:
	$(COMPOSE) up --build -V

# Arrête et supprime les conteneurs et le réseau (garde les volumes BDD/Redis)
down:
	$(COMPOSE) down

# Met les conteneurs en pause sans les supprimer
stop:
	$(COMPOSE) stop

# Affiche et suit les logs du back-end en temps réel
logs:
	$(COMPOSE) logs -f backend

# Liste l'état des conteneurs du projet (Up, healthy, ports)
ps:
	$(COMPOSE) ps

# Ouvre un terminal sh à l'intérieur du conteneur backend
shell:
	$(COMPOSE) exec backend sh

# Lance les tests unitaires Vitest dans le conteneur backend
test:
	$(COMPOSE) exec backend npm test

# Lance le linter (oxlint) dans le conteneur backend
lint:
	$(COMPOSE) exec backend npm run lint

# Construit ou reconstruit les images Docker sans démarrer les conteneurs
build:
	$(COMPOSE) build

# Supprime les conteneurs, y compris les orphelins
clean:
	$(COMPOSE) down --remove-orphans

# Nettoyage complet : supprime conteneurs, volumes (-v) et images locales (--rmi local)
fclean:
	$(COMPOSE) down -v --rmi local --remove-orphans

# Repart de zéro : nettoyage complet puis redémarrage
re: fclean up

# Ouvre le client SQL psql connecté à la base PostgreSQL
db-shell:
	$(COMPOSE) exec postgresql sh -c 'psql -U "$$POSTGRES_USER" -d "$$POSTGRES_DB"'

# Ouvre redis-cli authentifié via l'environnement du conteneur (sans .env shell ni mot de passe dans ps)
redis-cli:
	$(COMPOSE) exec redis sh -c 'REDISCLI_AUTH="$$REDIS_PASSWORD" redis-cli'

# Compile le back-end et exécute les migrations TypeORM en attente
db-migrate:
	$(COMPOSE) exec backend npm run migration:run

# Annule la dernière migration TypeORM exécutée
db-revert:
	$(COMPOSE) exec backend npm run migration:revert

# Affiche la liste des migrations ([X] appliquée / [ ] en attente)
db-show:
	$(COMPOSE) exec backend npm run migration:show

# Injecte 6 faux utilisateurs + relations de test (idempotent, dev uniquement)
db-seed:
	$(COMPOSE) exec backend npm run db:seed

# Supprime uniquement les faux utilisateurs de test (*@seed.musicroom.local)
db-unseed:
	$(COMPOSE) exec backend npm run db:unseed

# Affiche et suit les logs Expo (mobile / web)
mobile-logs:
	$(COMPOSE) logs -f mobile

# Vérifie les types TypeScript du frontend Expo
mobile-tsc:
	$(COMPOSE) exec mobile npx tsc --noEmit

# Lance les tests Vitest du mobile (client API, playlists, délégation)
mobile-test:
	$(COMPOSE) exec mobile npm test

# Lance Expo en mode --tunnel avec QR code pour ton vrai téléphone Android/iOS
mobile-tunnel:
	$(COMPOSE) exec mobile npx expo start --tunnel --port 8082

.PHONY: all up dev down stop logs ps shell db-shell redis-cli db-migrate db-revert db-show db-seed db-unseed mobile-logs mobile-tsc mobile-test mobile-tunnel test lint build clean fclean re
