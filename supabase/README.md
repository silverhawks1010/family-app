# Base de données Supabase

Projet : `family-app` (ref `trjkwdshkpfuircuiqqe`, région eu-west-3 / Paris).

Les migrations de ce dossier sont déjà appliquées sur le projet. Pour une nouvelle base,
appliquez-les dans l'ordre (`supabase db push` ou SQL Editor).

## Modèle
- `profiles` : un profil par compte (créé automatiquement à l'inscription).
- `families` : une famille. Créée via `rpc('create_family')`, le créateur devient admin.
- `family_members` : lien compte ↔ famille avec un rôle `admin` ou `member`.
  Une famille garde toujours au moins un admin.
- `family_invites` : codes d'invitation (8 caractères, 7 jours) créés par les admins,
  utilisés via `rpc('join_family')`.
- `meal_attendance` : présence d'un membre à un repas (date + midi/soir), avec invités.

## Sécurité (RLS)
Chaque table est isolée par famille : on ne voit que les familles dont on est membre.
Les admins gèrent la famille, les invitations et peuvent saisir la présence des autres ;
un membre ne modifie que sa propre présence.
