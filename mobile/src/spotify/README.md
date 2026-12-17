# Spotify : première étape de l'intégration

L'écran Playlists connecte un compte Spotify avec Authorization Code et PKCE, liste les 50 premières playlists accessibles, crée une playlist Spotify privée et collaborative, affiche ses 100 premiers morceaux et permet de rechercher puis ajouter des titres. Les opérations utilisent le compte Spotify de chaque participant et sont autorisées par Spotify. Pour inviter des personnes, ouvrir la playlist dans Spotify et utiliser son invitation. Les comptes invités doivent avoir accès à la playlist. Utiliser « Actualiser » pour relire les changements ; il n'y a pas de synchronisation en temps réel.

## Configuration Spotify

Dans les paramètres de l'application Spotify Developer, déclarer les URI de retour :

- Android et iOS : `musicroom-spotify://callback` ;
- Web local : `http://127.0.0.1:8081/playlists` si Expo utilise le port 8081. Ouvrir également l'application avec l'hôte `127.0.0.1`, pas `localhost` ; adapter le port si nécessaire.
- Web déployé : `https://<hôte>/playlists`. Le serveur web doit servir l'application Expo sur cette route.

Ajouter les utilisateurs de test dans Spotify Developer en mode développement. Une application native de développement ou de production doit être reconstruite après le changement de scheme ; Expo Go ne fournit pas ce scheme personnalisé.

Le Client ID est public. Aucun Client Secret n'est requis ni utilisé. Le jeton d'accès est gardé en mémoire durant la session de l'application ; il faut se reconnecter après rechargement ou expiration du jeton. La connexion Spotify n'est pas liée durablement au compte Music Room. Les permissions de lecture ayant été ajoutées, reconnecter Spotify pour accorder ces nouvelles permissions.

## Limites

Sur le Web, le SDK Web Playback crée un lecteur dans le navigateur ; il faut un compte Spotify Premium et un navigateur compatible. Le lecteur reste affiché en bas pendant la navigation et se ferme à la déconnexion Spotify. Sur Android et iOS, les commandes utilisent la Web API pour piloter un appareil Spotify Connect actif ; elles ne sont pas une intégration des SDK natifs App Remote et n'ouvrent pas automatiquement Spotify. Il faut donc ouvrir Spotify et activer la lecture sur l'appareil avant utilisation. Les invitations et la gestion des participants se font dans Spotify. Les playlists Music Room et leur édition multi-utilisateur en temps réel ne sont pas encore implémentées : la playlist est une playlist Spotify, pas une playlist gérée par le backend Music Room. Les capacités et restrictions applicables aux salons d'écoute doivent être vérifiées avec Spotify avant d'implémenter une lecture collective.

L'accès public à tous les comptes dépend du niveau d'accès de l'application Spotify. Le niveau Personal permet le compte propriétaire et jusqu'à cinq utilisateurs autorisés, ajoutés dans Spotify Developer ; l'accès Business nécessite une entreprise enregistrée et une approbation par Spotify. Aucune modification du code ne peut supprimer cette restriction.
