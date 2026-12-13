# Déploiement du site GooSwing sur le VPS OVH

Ce zip contient le site complet (pages publiques, pages partenaires, espace de travail) prêt à tourner avec Node.js. Il n'y a pas de `npm install` ni de build à faire sur le serveur.

## 1. Prérequis sur le VPS

- **Node.js 20 ou plus récent** (`node -v`). Le build a été testé avec Node 22.
- **nginx** (déjà utilisé pour web.gooswing.com) et **certbot** pour le HTTPS.
- **PM2** (ou systemd) pour garder le site lancé : `npm install -g pm2`.
- Le port **3000** libre en local (modifiable dans `.env`).

## 2. Installer les fichiers

```bash
sudo mkdir -p /opt/goswing-site
sudo chown $USER /opt/goswing-site
cd /opt/goswing-site
unzip ~/goswing-site-ovh-XXXXXXX.zip
```

On doit voir `start.sh`, `server.js`, `.next/`, `node_modules/` et `public/`.

## 3. Les réglages (`.env`)

```bash
cp env.serveur.exemple .env
nano .env        # remplir les valeurs
chmod 600 .env
```

| Réglage | Rôle | Où le trouver |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clé publique Clerk | Vercel, ou le tableau de bord Clerk |
| `CLERK_SECRET_KEY` | Clé secrète Clerk (connexion, espace de travail) | Vercel, ou Clerk > API Keys |
| `CLERK_WEBHOOK_SIGNING_SECRET` | Vérifie les webhooks Clerk | Vercel, ou Clerk > Webhooks |
| `GOOSWING_API_KEY` | La clé `X-Api-Key` du site (pages publiques) | Celle que tu nous as générée |
| `GOOSWING_API_BASE_URL` | Adresse de l'API | `https://web.gooswing.com` |
| `GOOGLE_PLACES_SERVER_KEY` | Google Places pour l'app mobile (fiches lieux, photos, carte) | Vercel (`NEXT_PUBLIC_GOOGLE_PLACES_API_KEY`), ou Google Cloud |
| `PORT`, `HOSTNAME` | Écoute locale, derrière nginx | `3000` et `localhost` (pas `127.0.0.1` : les pages renverraient une erreur 500) |

Le fichier `.env` ne doit jamais être versionné ni envoyé par chat ou e-mail.

## 4. Lancer le site

`start.sh` charge le `.env` puis lance `node server.js`. Toujours passer par lui : `node --env-file` ne remplace pas une variable déjà définie sur la machine (par exemple un `PORT` global).

Test rapide :

```bash
cd /opt/goswing-site
./start.sh
# dans un autre terminal :
curl -I http://localhost:3000/
```

Puis en service permanent avec PM2 :

```bash
cd /opt/goswing-site
pm2 start ./start.sh --name goswing-site --interpreter bash
pm2 save
pm2 startup      # suivre la commande affichée pour le redémarrage automatique
```

Logs : `pm2 logs goswing-site`. Redémarrage : `pm2 restart goswing-site`.

Variante systemd (au lieu de PM2), `/etc/systemd/system/goswing-site.service` :

```ini
[Unit]
Description=Site GooSwing
After=network.target

[Service]
WorkingDirectory=/opt/goswing-site
ExecStart=/opt/goswing-site/start.sh
Restart=always
# Le propriétaire de /opt/goswing-site (il doit pouvoir lire le .env)
User=ubuntu

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now goswing-site
journalctl -u goswing-site -f      # logs
```

## 5. nginx

`/etc/nginx/sites-available/gooswing.com` :

```nginx
server {
    listen 80;
    server_name gooswing.com www.gooswing.com;

    # gooswing.com -> www.gooswing.com
    if ($host = gooswing.com) {
        return 301 https://www.gooswing.com$request_uri;
    }

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        client_max_body_size 20m;   # envoi de photos et documents
    }

    # Fichiers statiques du build : cache long
    location /_next/static/ {
        proxy_pass http://localhost:3000;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/gooswing.com /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

## 6. DNS puis HTTPS

1. Chez le registrar du domaine, faire pointer **gooswing.com** et **www.gooswing.com** vers l'IP du VPS (enregistrements `A`, et `AAAA` si IPv6). Aujourd'hui ils pointent vers Vercel.
2. Attendre que le DNS réponde avec l'IP du VPS : `dig +short www.gooswing.com`.
3. Certificat :

```bash
sudo certbot --nginx -d gooswing.com -d www.gooswing.com
```

Certbot ajoute le bloc `listen 443` et la redirection HTTP vers HTTPS.

Le domaine ne change pas : rien à modifier côté Clerk (webhook `https://www.gooswing.com/api/webhooks/clerk`) ni dans l'app mobile, qui appelle déjà `www.gooswing.com`.

## 7. Vérifications

- `https://www.gooswing.com/` : page d'accueil.
- `https://www.gooswing.com/events` et `/venues` : listes avec des données.
- `https://www.gooswing.com/login` : connexion, puis l'espace de travail `/workspace`.
- `https://www.gooswing.com/sitemap.xml` : liste d'adresses.
- Dans l'app mobile : une fiche lieu avec ses photos Google, et les lieux autour sur la carte.

Si une page renvoie une erreur 500 : `pm2 logs goswing-site`. La cause la plus fréquente est un réglage manquant dans `.env`.

## 8. Mettre à jour le site

Pour chaque nouvelle version, on t'envoie un nouveau zip :

```bash
cd /opt/goswing-site
cp .env /tmp/goswing.env           # garder les réglages
rm -rf .next node_modules public server.js start.sh
unzip -o ~/goswing-site-ovh-NOUVEAU.zip
cp /tmp/goswing.env .env
pm2 restart goswing-site
```
