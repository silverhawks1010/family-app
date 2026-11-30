# Famille

Application familiale mobile-first (PWA installable sur iPhone et Android) :
présence aux repas, puis planning et liste de courses.

**En ligne : https://family-app-mu-livid.vercel.app**

- **Next.js 16** (App Router) hébergé sur **Vercel**
- **Supabase** : base Postgres, authentification, temps réel
- Multi-famille : chaque compte crée ou rejoint une ou plusieurs familles, avec des rôles `admin` / `membre`
  et une isolation des données par Row Level Security (voir [`supabase/`](supabase/README.md))

## Lancer en local

```bash
cp .env.example .env.local   # URL + clé publishable Supabase
npm install
npm run dev
```

## Installer l'app sur un téléphone

- **iPhone (Safari)** : bouton Partager → « Sur l'écran d'accueil ».
- **Android (Chrome)** : menu ⋮ → « Installer l'application ».

## Configuration de l'authentification (à faire une fois)

Dans Supabase → *Authentication* → *URL Configuration* :
- **Site URL** : `https://family-app-mu-livid.vercel.app`
- **Redirect URLs** : `https://family-app-mu-livid.vercel.app/**`, `https://*-silverhawks1010s-projects.vercel.app/**` et `http://localhost:3000/**`

### Google
1. [Google Cloud Console](https://console.cloud.google.com/) → créer un projet → *APIs & Services* → *OAuth consent screen* (type External, nom de l'app, ton email).
2. *Credentials* → *Create credentials* → *OAuth client ID* → type **Web application**.
3. *Authorized redirect URIs* : `https://trjkwdshkpfuircuiqqe.supabase.co/auth/v1/callback`
4. Copier le **Client ID** et le **Client secret** dans Supabase → *Authentication* → *Sign In / Providers* → **Google** → Enable.

### Apple (nécessite un compte Apple Developer, 99 $/an)
1. [developer.apple.com](https://developer.apple.com/account/resources/identifiers/list) → *Identifiers* → créer un **App ID** avec « Sign in with Apple ».
2. Créer un **Services ID** (ce sera le Client ID), activer « Sign in with Apple », domaine `trjkwdshkpfuircuiqqe.supabase.co`,
   Return URL `https://trjkwdshkpfuircuiqqe.supabase.co/auth/v1/callback`.
3. *Keys* → créer une clé avec « Sign in with Apple », télécharger le `.p8`.
4. Supabase → *Sign In / Providers* → **Apple** : renseigner le Services ID, le Team ID, le Key ID et le contenu du `.p8`
   (Supabase génère le secret). Le secret expire tous les 6 mois et doit être régénéré.

Sans compte Apple Developer, les utilisateurs iPhone se connectent simplement par email ou Google.
