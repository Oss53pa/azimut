# Ordre d'application des migrations

Ce fichier fixe l'ordre. Il fait foi, et non le tri des noms de fichiers.

## Pourquoi il existe

Quatre numéros sont portés par deux migrations chacun — `0018`, `0019`, `0020`
et `0021` — parce que deux travaux ont avancé en parallèle et se sont rejoints
à la fusion. Le tri lexicographique les départage de fait, mais rien ne le
disait, et un outil qui trierait autrement appliquerait le schéma dans un ordre
différent.

## Pourquoi elles ne sont pas renumérotées

Le registre d'application est tenu par nom, dans la table `_migrations`.
Renommer une migration déjà appliquée la ferait réapparaître comme non
appliquée, et sa réexécution échouerait sur des objets existants. Le renommage
casserait donc toute base à jour, pour un gain d'esthétique.

L'ordre ci-dessous est celui, lexicographique, dans lequel les migrations ont
été appliquées et vérifiées : 29 sur 29, sans échec, sur une grappe montée pour
le préalable K4 nº 7. Le figer coûte un fichier et ne casse rien.

## Avant le corpus, sur une installation autonome

`bootstrap-standalone.sql` n'est pas une migration et ne figure pas dans la
liste ci-dessous. Il s'exécute une fois, avant `0001`, sur une base neuve qui
n'est pas hébergée par une plateforme fournissant un schéma `auth`.

Motif : `0002` et `0006` créent trois clés étrangères vers `auth.users`, que
`0024` retire au titre de A2.4 — mais `0024` passe après, et sur une base neuve
`0002` échoue avant qu'elle n'ait la parole. Réécrire `0002` et `0006`
corrigerait la cause, au prix de faire diverger toute base à jour de son
registre d'application. Le préalable coûte moins cher et ne casse rien.

Sur une plateforme qui fournit `auth`, ne rien exécuter : ce fichier ne doit
jamais toucher la table de comptes d'un hébergeur, et `0024` ne la supprime pas
non plus — elle n'en retire que les clés étrangères.

## L'ordre

```
0001_setup
0002_a5_1_organization_access
0003_a5_2_site_geometry
0004_a5_3_circulation
0005_a5_4_destinations
0006_a5_5_to_a5_10_remaining
0007_a6_1_rls_policies
0008_inv3_safety_registry
0009_approval_insert_only
0010_d11_delivery_package
0011_k2_1_volume_render_order
0012_a5_6_support_registry_reading_distance
0013_a5_6_support_context
0014_a5_6_support_instance_dimensions
0015_a5_6_support_typology_version
0016_a5_6_face_content_block_reshape
0017_t2_14a_support_version_frozen_hash
0018_atelier_m1_4_measured_calibration
0018_n1_2_footprint_unit_code
0019_atelier_m3_site_fact
0019_n1_2_footprint_kind_closed
0020_atelier_m16_source_claim
0020_n1_2_missing_fields
0021_atelier_m2_parking
0021_s1_site_origin
0022_s1_calibration_timestamp
0023_a5_2_one_calibration_per_plan
0024_a2_4_no_platform_dependency
0025_a6_1_partitioning_effective
0026_e5_1_apply_commands
0027_n2_2_wayfinding_tables
0028_n1_2_site_origin_unit_suffix
0029_a5_2_zone_opening_kind
0030_q5_legal_entity
0031_o4_site_timezone
0032_a5_2_calibration_pixels
0033_a5_2_plan_calibration_point
0034_m01_s3_unit_code_required
0035_a5_3_graph_validation
0036_a5_11_graph_validation_no_cascade
0037_a5_11_approval_no_cascade
0038_a5_11_audit_log_no_cascade
0039_a5_11_no_cascade_to_org_or_site
0040_q9_country
0041_a5_7_divergence_support_node
0042_h6_worksite_tables
0043_h8_budget_tables
0044_i5_inspection_tables
0045_h4_advertising_tables
0046_h5_tenant_sign_tables
0047_a5_7_installed_support_columns
0048_h8_work_order_cost_minor
0049_a5_6_face_block_legacy_optional
0050_m01_s2_control_point_image_px
0051_a4_migrations_registry_in_schema
0052_m01_s2_drop_control_point
0053_a5_11_site_fact_status
0054_a5_8_charter_rule_text_kinds
0055_a5_2_footprint_parking_space
0056_a5_11_site_fact_target
0057_a5_2_zone_footprint_ids
0058_a5_3_parking_space_extension
0059_s_37_drop_parking_uncovered_area
0060_s_35_drop_parking
0061_drop_vehicle_gate
0062_a5_4_pictogram_function_key
0063_a5_4_function_scope_by_registry
0064_a5_4_safety_pictogram_requires_pack
0065_a5_8_rules_binding_role
0066_a5_2_drop_site_rules_pack_id
0067_a12_3_audit_log_insert_only
0068_a5_2_plan_source_content_kind
0069_o11_temporary_closure
0070_a6_1_job_requested_by
0071_t0_11_job_dispatch
0072_j3_4_sketch_layer
0073_j4_review_annotation
0074_r12_message_schedule_approval
0075_a6_1_membership_closed
0076_a6_2_roles_in_policies
0077_a6_2_delegated_decisions
0078_s6_2_command_journal
0079_a6_2_marketing_role
0080_a6_3_mfa_required
0081_s6_7_level_presence
0082_a5_point_positions
0083_s6_4_object_lock
0084_a5_jsonb_validation
0085_m02_w11_validation_barrier
0086_e9_3_decoration
0087_l0_support_creation
0088_t1_3_volume_material
0089_t0_10_support_typology_face
0090_t1_2c_footprint_partition
0091_t2_4_support_dimensions_checks
0092_t2_14_proof_issue
0093_t2_2_face_template
0094_t2_14_version_numbering
0095_t2_14_approval_signature
0096_a12_3_role_change_audit
0097_a12_3_audit_events
```

## Règle pour la suite

Un numéro, une migration. Une migration nouvelle prend le numéro suivant le
plus élevé de cette liste, et s'y ajoute en dernière ligne. Le test
`migration-order.test.ts` échoue si ce fichier et le répertoire divergent, ou
si un numéro non déjà en collision se dédouble.

---

## Monter une base pour `pnpm test:db`

Les essais `*.db.test.ts` vérifient ce qu'aucune lecture de SQL ne montre : que
le cloisonnement tient en écriture, que la transaction est tout ou rien, et que
l'identité ne fuit pas d'une transaction à la suivante. Ils ne tournent pas
dans `pnpm test`, qui doit passer sur un poste nu.

Deux points comptent, et les manquer fait passer les essais pour de mauvaises
raisons.

**Le propriétaire des tables ne doit pas être superutilisateur.** Un
superutilisateur contourne `FORCE ROW LEVEL SECURITY`, et toutes les sondes de
cloisonnement réussissent alors en ne prouvant rien. C'est l'erreur commise au
premier montage du banc d'essai du préalable K4 nº 7.

**Le rôle applicatif doit être membre de `authenticated`.** Les politiques lui
sont toutes adressées ; un rôle qui n'en est pas membre n'a aucune politique et
ne voit rien.

**Les deux rôles de la file des travaux (0071).** `azimut_compiler` est le
rôle du service de compilation : il n'a aucun droit sur les tables et
n'exécute que les trois fonctions de prise. `azimut_job_dispatch` possède ces
fonctions et ne sert à aucune connexion. La migration les crée s'ils manquent ;
un propriétaire qui n'a pas le droit de créer un rôle les reçoit d'un compte
d'administration, avant les migrations, et doit être membre de
`azimut_job_dispatch` pour lui confier les fonctions. La connexion du service,
en production, est membre de `azimut_compiler` et de `authenticated`, et de
rien d'autre : elle prend un travail sous le premier, puis le traite sous
l'identité de son demandeur.

```sh
initdb -D "$PGDATA" -U postgres --auth=trust
pg_ctl -D "$PGDATA" -o '-p 54332' -l "$PGDATA/server.log" start -w

psql -p 54332 -U postgres -d postgres <<'SQL'
CREATE ROLE azimut LOGIN;
CREATE ROLE authenticated NOLOGIN;
GRANT authenticated TO azimut;
CREATE ROLE azimut_compiler NOLOGIN;
CREATE ROLE azimut_job_dispatch NOLOGIN;
GRANT azimut_compiler, azimut_job_dispatch TO azimut;
CREATE DATABASE azimut OWNER azimut;
SQL

# Installation autonome uniquement : pas sur une plateforme qui fournit `auth`.
psql -p 54332 -U azimut -d azimut -f packages/db/migrations/bootstrap-standalone.sql

for f in packages/db/migrations/0*.up.sql; do
  psql -p 54332 -U azimut -d azimut -v ON_ERROR_STOP=1 -q -f "$f"
done

DATABASE_URL='postgres://azimut@127.0.0.1:54332/azimut' pnpm seed:reference

AZIMUT_TEST_DATABASE_URL='postgres://azimut@127.0.0.1:54332/azimut' pnpm test:db
```

`pnpm seed:reference` verse les référentiels globaux depuis leurs fichiers —
aujourd'hui les pays de Q9. Il s'exécute dans tous les environnements, à chaque
déploiement, à la différence de `db:reset` qui refuse hors du local : un
référentiel absent en production ferait refuser des créations de site pour une
raison qui n'a rien de métier.

`pnpm test:rls` lance la même suite : c'est elle que ce script annonçait sans
l'avoir.

## Rôle de décor du banc

Question 6 de la matrice, décision d'Oss53pa du 28 novembre 2026. Un essai sur
base pose son décor (organisation, premier membre, lignes de départ) et le
retire hors du cloisonnement : aucun membre n'existe encore pour l'écrire. Il
ne le fait plus en levant `FORCE ROW LEVEL SECURITY`, ce qui changeait la
posture du schéma pour toutes les suites en cours. Il bascule, le temps d'une
instruction et par `SET LOCAL`, vers le rôle `azimut_fixture`.

Ce rôle passe outre le cloisonnement (`BYPASSRLS`), ne porte que des droits de
données, et n'a ni modification, ni suppression, ni vidage sur les tables en
insertion seule (A12.3). Aucune migration ne le crée : le montage du banc le
pose, après les migrations, sur chaque base d'essai.

```
scripts/role-decor.sh postgres://postgres@127.0.0.1:5433 azimut
```

Un banc qui ne l'a pas monté échoue à la première bascule. Hors migrations,
`tests/no-rls-posture-change.test.ts` refuse toute instruction qui lève
`FORCE`, désactive le cloisonnement ou touche une politique.

## Étanchéité par PostgREST

A10.4 nº 2 veut l'étanchéité « y compris par canal indirect », et A6.1 nomme
ces canaux : message d'erreur, compteur, temps de réponse. Aucun n'est
traversé par une connexion SQL directe. L'application parle à PostgREST, qui
décide du rôle depuis un jeton, expose un schéma, rend des compteurs en
en-tête et formule ses propres messages. La suite
`a10-4-etancheite-postgrest.db.test.ts` passe donc par ce chemin.

Elle ne s'exécute que si `AZIMUT_TEST_POSTGREST` désigne un binaire PostgREST.
Sans lui, elle est ignorée plutôt que fausse : un essai d'étanchéité qui
passerait sans avoir rien interrogé serait pire que son absence.

Deux rôles sont posés une fois, par un compte d'administration, parce que le
propriétaire de la base n'a pas le droit d'en créer :

```sql
CREATE ROLE anon NOLOGIN NOINHERIT;
CREATE ROLE authenticator LOGIN NOINHERIT;
GRANT anon, authenticated TO authenticator;
GRANT USAGE ON SCHEMA azimut TO anon;
```

`auth.uid()` est installé par la suite elle-même. C'est un objet de la
plateforme, que Supabase fournit en production et que la base de développement
n'a pas ; sa définition reproduit celle de Supabase, la revendication `sub` du
jeton. Il n'entre dans aucune migration : la partie Q le range du côté de la
plateforme, pas du produit.

Le rôle n'a pas de mot de passe : la base de développement est jointe en
`trust` depuis le bouclage. Sur une installation qui en demande un, il se pose
localement et se porte dans `AZIMUT_TEST_POSTGREST_DB_URI` — jamais dans le
dépôt, que A2.4 et A6.3 interdisent l'un et l'autre.

```
AZIMUT_TEST_DATABASE_URL='postgres://azimut@127.0.0.1:5433/azimut' \
AZIMUT_TEST_POSTGREST_DB_URI='postgres://authenticator@127.0.0.1:5433/azimut' \
AZIMUT_TEST_JWT_SECRET="$(openssl rand -hex 32)" \
AZIMUT_TEST_POSTGREST=/chemin/vers/postgrest \
pnpm test:rls
```

`AZIMUT_TEST_JWT_SECRET` est le secret de signature des jetons du banc. Aucune
valeur n'est écrite dans le dépôt et aucune valeur de repli n'existe : un
secret par défaut signerait avec une valeur connue de tout lecteur du dépôt.

Sans `AZIMUT_TEST_POSTGREST`, la suite d'étanchéité se saute : c'est la
tolérance d'un poste qui n'a pas le binaire, et elle s'arrête là. Une chaîne
dont c'est le travail pose en plus `AZIMUT_REQUIRE_POSTGREST=1`, et un binaire
manquant la fait alors échouer au lieu de la sauter — un essai qu'aucune chaîne
n'exécute n'existe pas. La chaîne d'A13.2 le pose, et installe PostgREST
12.2.3, version figée et empreinte vérifiée.

## Connexion réelle, avec le service d'authentification

AUTH.2 éprouve une connexion délivrée par le service d'authentification de
Supabase, et non un jeton signé par le banc. Ce service installe son propre
schéma `auth`, qui ne cohabite pas avec celui de `bootstrap-standalone.sql` :
la suite tourne donc sur une seconde base, `azimut_auth`, où le service migre
son schéma avant le corpus, et où le préalable ne passe pas.

```
scripts/monter-base-authentification.sh /chemin/vers/auth 127.0.0.1:54332
```

Le binaire du service est celui de la version 2.177.0, que la chaîne
télécharge et vérifie par son empreinte ; ses migrations sont livrées à côté de
lui. La suite demande, en plus des variables de PostgREST :

```
AZIMUT_TEST_AUTH_DATABASE_URL=postgres://azimut@127.0.0.1:54332/azimut_auth
AZIMUT_TEST_AUTH_DB_URI=postgres://supabase_auth_admin@127.0.0.1:54332/azimut_auth
AZIMUT_TEST_AUTH_POSTGREST_DB_URI=postgres://authenticator@127.0.0.1:54332/azimut_auth
AZIMUT_TEST_AUTH_BINARY=/chemin/vers/auth
```

Sans elles, la suite se saute ; la chaîne pose `AZIMUT_REQUIRE_AUTH=1`, et un
service manquant la fait alors échouer.
