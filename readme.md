# Tutoriel pour nouveau membres de l'équip :

## Pré-requis en local :

- Laragon / Xamp (système d'hébergement en local de site pour les tests)
- VScode (ou tout autre utilitaire de code)
- Dossier local lié à github*
- SupaBase*

---

## Setup le dossier Github* :

1. `git init`
2. `git clone https://git.s11.fr/25lestunff/competences`
3. `git remote add origin https://git.s11.fr/25lestunff/competences.git`
4. `git fetch origin`
5. `git pull`

Une fois cela fais, on a un dossier avec tout le code du site.

---

## Setup Supabase* 
*(Documentation faite par Hugo)*

### Mettre à jour le système :

```bash
sh update.sh
```

### Installer docker : 
[[installer docker|Comment installer docker]]

### Installer Git :

```bash
apt install git-all
```

### Installer supabase :

```bash
cd /srv
git clone --depth 1 https://github.com/supabase/supabase  
mkdir supabase-project

cp -rf supabase/docker/* supabase-project
cp supabase/docker/.env.example supabase-project/.env
```

### Télécharger les dépendances supabase :

```bash
cd supabase-project
docker compose pull
```

- **Nom d'utilisateur de base :** supabase 
- **mdp de base :** `this_password_is_insecure_and_should_be_updated`

> **Source :** https://zap-hosting.com/guides/fr/docs/vserver-linux-supabase/  
> **Source :** https://supabase.com/docs/guides/self-hosting/docker#configuring-and-securing-supabase

### Configurer supabase :

```bash
sh utils/generate-keys.sh
sh utils/add-new-auth-keys.sh --update-env
```

Vérifier que toutes ces lignes sont bien dans le `docker-compose.yml` :

```yaml
auth:
  environment:
    # JSON array of signing JWKs (EC private + legacy symmetric)
    GOTRUE_JWT_KEYS: ${JWT_KEYS:-[]}

rest:
  environment:
    # PostgREST accepts a plain-text symmetric secret, a single JWK, or a JWKS.
    PGRST_JWT_SECRET: ${JWT_JWKS:-${JWT_SECRET}}

realtime:
  environment:
    # JWKS for token verification (EC public + legacy symmetric)
    API_JWT_JWKS: ${JWT_JWKS:-{"keys":[]}}

storage:
  environment:
    # JWKS for token verification (EC public + legacy symmetric)
    JWT_JWKS: ${JWT_JWKS:-{"keys":[]}}

functions:
  environment:
    # JWKS for token verification (EC public + legacy symmetric).
    SUPABASE_JWKS: ${JWT_JWKS:-{"keys":[]}}
```

### Démarrer supabase :

```bash
sh run.sh start
docker ps
```

Le mdp aura changé, il est possible de le voir avec :

```bash
sh run.sh secrets
```

---

## Installer la bdd :

1. Copier le dump de la BDD sur le discord
2. Aller sur le SQL editor de Supabase
3. Copier le Dump et l'exécuter

---

## Crédentials 
*(fourni par Hugo)*

### Supabase : 
- **IP :** http://10.0.52.252:8000
- **User :** supabase
- **MDP :** `7eb740515e651a2002a34f9720208091`

### Gitea :
- **Lien :** https://git.s11.fr/25lestunff/competences

### Site web :
- **Lien :** https://10.0.52.252/
- **Info :** Pull automatique du gitea de la branche main

### Maquette :
- **Lien admin :** https://www.gloomaps.com/mLuRz3OgfJ
- **Lien lecteur :** https://www.gloomaps.com/view/OjfYZEA3kADg9FHH