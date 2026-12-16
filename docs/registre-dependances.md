# Registre des dépendances

D16 impose que toute dépendance nouvelle passe par la procédure d'arrêt et de
demande, que sa version soit figée, et qu'aucune ne soit adoptée sans examen.
Le cahier des charges ne prévoit pas où consigner le résultat de cet examen ;
ce registre le fait, et n'ajoute aucune règle.

Une entrée porte : ce que la dépendance fait, qui l'a autorisée, à quelles
conditions, sa licence, et si elle est distribuée au client. Une dépendance
sans entrée n'a pas été autorisée.

## Préautorisées par A3.3

`zod` pour la validation, `date-fns` pour les dates, `nanoid` pour les
identifiants non métier. Elles n'ont pas besoin d'entrée ici.

## Autorisées au cas par cas

### Deno (environnement d'exécution des fonctions serveur)

| | |
| --- | --- |
| **Version** | 2.1.4, binaire figé, empreinte SHA-256 vérifiée par la chaîne |
| **Portée** | Chaîne d'intégration seulement (`.github/workflows/ci.yml`), aucune déclaration de paquet |
| **Licence** | MIT |
| **Distribuée** | Non. La plateforme Supabase fournit son propre environnement d'exécution des fonctions ; le dépôt ne livre que le code de `supabase/functions/` |
| **Autorisée le** | 16 décembre 2026, par Oss53pa (AUTH.7, réponse « Oui, version figée ») |
| **Emploi** | `deno check` et `deno lint` de la fonction `comptes`, puis son exécution contre le service d'authentification et PostgREST (`o3-fonction-comptes.db.test.ts`) |

La fonction n'importe aucun module tiers : elle n'emploie que `fetch`,
`Request`, `Response` et `Deno.serve`.

### axe-core

| | |
| --- | --- |
| **Version** | 4.13.0, exacte, figée au fichier de verrouillage |
| **Portée** | `devDependencies` de la racine, une seule déclaration |
| **Licence** | MPL-2.0 |
| **Distribuée** | Non. Outil d'essai, jamais livrée |
| **Autorisée le** | 22 septembre 2026, par Atlas Studio |
| **Emploi** | Analyse d'accessibilité des écrans, injectée dans la page par Playwright |

**Conditions posées à l'autorisation**, et où chacune est tenue :

| Condition | Tenue par |
| --- | --- |
| Dépendance de développement seulement, version exacte | `tests/a11y-not-shipped.test.ts`, premier essai |
| Jamais dans un livrable, contrôlé par la chaîne d'intégration | `tests/a11y-not-shipped.test.ts` pour la source, et l'étape « axe-core n'est livré nulle part » de `.github/workflows/ci.yml` pour les artefacts construits |
| axe-core seul, aucun paquet d'intégration | Aucune autre dépendance ajoutée ; le fichier est injecté par `page.addScriptTag` |
| Règles bornées aux niveaux A et AA de WCAG 2.0, 2.1 et 2.2 | `tests/e2e/a11y-axe.spec.ts`, constante `WCAG_A_AA` |
| Les cinq écrans de la partie M, leurs états, les deux langues | même fichier, 22 essais |
| Zéro violation, incomplets nommés au relevé | même fichier, et `docs/releve-axe.json` |

**Ce que l'essai établit.** L'absence de violation détectable automatiquement.
Ce n'est pas une attestation de conformité AA : une part des critères de WCAG
ne s'automatise pas, et l'attestation relève de l'audit externe du lot 4.7.

**Licence, et ce qu'elle implique ici.** MPL-2.0 est une licence à réciprocité
par fichier. Elle s'exercerait sur des fichiers modifiés et redistribués ;
axe-core n'est ni modifié ni redistribué, et n'entre dans aucun livrable. Le
contrôle de non-livraison est donc aussi ce qui maintient cette situation.

### @supabase/auth-js

| | |
| --- | --- |
| **Version** | 2.119.0, exacte, figée au fichier de verrouillage. Publiée le 4 novembre 2026 |
| **Portée** | `dependencies` de `apps/studio`, une seule déclaration |
| **Licence** | MIT |
| **Distribuée** | Oui, dans le paquet du studio servi au navigateur |
| **Dépendances propres** | `tslib` seule |
| **Autorisée le** | 21 novembre 2026, par Oss53pa (décision QA1, `docs/decoupage-authentification.md`) |
| **Emploi** | Client du service d'authentification de Supabase : connexion, rafraîchissement du jeton, et, pour AUTH.6, second facteur |

**Motif de l'autorisation.** Le code qui tient une session — rafraîchissement
du jeton, facteurs, défis — est un code de sécurité. L'écrire à la main est
le risque qu'OWASP ASVS, cible d'A6.3, demande d'éviter. Le client officiel
seul est retenu, sans le reste de `supabase-js` : l'atelier lit la base par
PostgREST et n'a pas besoin du reste.

**Disponibilité en installation autonome (A3.4).** Le client parle au service
d'authentification de la distribution Supabase autonome, le même que la CI
éprouve depuis AUTH.2. Aucun service géré n'est requis.

**Analyse de vulnérabilités à l'ajout (D16).** `pnpm audit --prod` ne relève
rien pour ce paquet. Il relève une vulnérabilité élevée sur `zod` 4.5.4,
antérieure à cet ajout et sans lien avec lui.

### Polices de l'interface : Geist et Geist Mono

| | |
| --- | --- |
| **Version** | Geist 1.10.0 (Vercel, avec basement.studio), fichiers WOFF2 variables (graisses 100 à 900) figés dans le dépôt, `packages/design-tokens/src/fonts/`, tirés du paquet npm `geist` sans qu'il devienne une dépendance |
| **Portée** | Interface du studio seulement, déclarées dans `studio-theme.css` |
| **Licence** | SIL Open Font License 1.1, texte joint (`OFL-geist.txt`). Aucune restriction d'incorporation (`fsType` 0) |
| **Distribuée** | Oui, avec l'interface. L'OFL l'autorise tant que la licence et la mention de droits accompagnent les fichiers |
| **Autorisée le** | 16 décembre 2026, par le porteur du projet : Geist pour tout le texte et le logotype, Geist Mono pour les chiffres et les codes. Écart à F3.1, qui nomme IBM Plex Sans et IBM Plex Mono |
| **Emploi** | `--font-sans` (texte), `--font-brand` (logotype, alias de `--font-sans`), `--font-mono` (chiffres et codes, F3.3) |

**Ce qui n'est pas une dépendance.** Aucun paquet n'est ajouté et aucune
requête ne part vers un service de polices : les fichiers sont servis par
l'application elle-même, ce qui tient A3.4 en installation autonome et la
politique `font-src 'self'` (D-9). Ces polices ne concernent pas le rendu des
panneaux, dont les polices relèvent des paquets de règles et de la charte.

**Couverture.** Accents du français, guillemets, euro et signe moins sont
présents. L'espace fine insécable (U+202F), que le format des nombres en
français emploie comme séparateur de milliers, ne l'est pas : le navigateur la
prend dans la police de repli, ce qui ne se voit pas.

**Polices remplacées.** Dosis et Grand Hotel (autorisées le 25 septembre 2026)
et IBM Plex Mono (D-9, 23 octobre 2026) ne servent plus l'interface. Leurs
fichiers et leurs licences restent dans le dépôt sous `tests/fixtures/fonts/`,
comme fichiers d'essai de la mesure des polices (G5.1) : une police statique,
une police décorative, une police variable que l'extracteur doit refuser.
