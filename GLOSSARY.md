# LePatron.email

An email builder for marketing teams: each client company designs its emails in a shared editor, from templates it is given, and exports them to its sending platform.

## Language

### Organization

**Company**:
A client company: it owns users, workspaces, templates and ESP profiles. Users never understood "group"; the code keeps `Group` and `_company`.
_UI_: Entreprise
_Avoid_: Group, organization, account

**Platform company**:
The company of the operator running the platform. It is the home of the super admins and of the AI playground. An environment has at most one, flagged by a super admin when the platform is set up.
_UI_: Entreprise plateforme
_Avoid_: Platform group, Badsender company, admin company

**Selected company**:
The company a super admin is working in, chosen in the company selector and shared by the modules and the settings. Every other user's selected company is their own company.
_UI_: Entreprise sélectionnée
_Avoid_: Selected group, current company, active company

### Roles

**Regular user**:
A member of a company who designs emails in the workspaces they are given.
_UI_: Utilisateur

**Writer**:
A member of a company who edits the content of emails and declines them into variants, without touching their structure or style, creating or deleting one.
_UI_: Rédacteur

**Reviewer**:
A member of a company who reads, comments, approves, tests and exports emails, and changes none.
_UI_: Relecteur
_Avoid_: Validator, viewer

**Company admin**:
A member of a company who also administers that company: its users, workspaces and settings, apart from its technical settings.
_UI_: Administrateur de l'entreprise
_Avoid_: Group admin, owner

**Tech admin**:
A company admin who also administers the company's technical settings: integrations, AI features, content feeds and tracking.
_UI_: Admin technique
_Avoid_: Technical admin, integrator

**Super admin**:
A person operating the platform, with full rights on every company. A super admin belongs to the platform company and is an ordinary account otherwise.
_UI_: Super administrateur
_Avoid_: Admin, platform admin (in prose and UI text; the code keeps its `admin` guard and flag)

**Bootstrap account**:
The super admin account defined by the deployment configuration, outside the database. It creates the first super admin of an environment and is never listed, demoted or removed.
_Avoid_: Env admin, hardcoded admin, legacy admin

**Capability**:
One thing a role allows, anywhere it applies, such as deleting an email or managing a company's technical settings. A role is its list of capabilities; what it does not list, it cannot do.
_Avoid_: Permission, right (for this list; "rights" stays fine in prose)

### Sign-in

**Two-factor authentication**:
A second proof asked after the password, a code only the account's owner can get. A company requires it of all its members or of none; a super admin always has it.
_UI_: Double authentification
_Avoid_: 2FA, MFA (in UI text), two-step verification

**Verification method**:
How a member gets their verification codes: an authenticator app or an email. Each member has one, chosen when they set up two-factor authentication.
_UI_: Application d'authentification, Code par email

**Verification code**:
The short code a verification method gives, valid a few minutes.
_UI_: Code de vérification
_Avoid_: OTP, token, PIN

**Recovery code**:
One of the codes given once at setup, each standing in for a verification code a single time, for a member without their verification method at hand.
_UI_: Code de secours
_Avoid_: Backup code

**Trusted device**:
A browser a member chose to remember after a verification: for thirty days, signing in from it asks the password only, unless the sign-in is suspicious.
_UI_: Appareil de confiance
_Avoid_: Remembered device, known device

**Suspicious sign-in**:
A sign-in from a trusted device that asks the verification code all the same, because something about it does not match the device remembered.
_Avoid_: Risky login, unusual activity

**Two-factor reset**:
A tech admin or a super admin erasing a member's two-factor setup, trusted devices included, so that the member sets it up again at their next sign-in. Changing the address of a member whose method is the code by email does it too.
_UI_: Réinitialiser la double authentification
_Avoid_: Disable two-factor, remove two-factor

**Security event**:
A record, kept a year, of an action on an account's two-factor authentication: who did it, to whom, when.
_Avoid_: Audit log, activity log

### Activity

**Activity page**:
The page that shows how a company uses the platform over a period: active users, templates available, emails and custom blocks created, with the lists behind the figures and a CSV export of each. A company's view reads the database live, the platform's view reads rollups. It lives in the settings navigation; the Metabase dashboards of the CRM module are another thing.
_UI_: Activité
_Avoid_: Dashboard, statistics page, analytics

**Company view**:
The Activity page of one company, which a company admin or a tech admin opens locked to their own company, and a super admin opens by narrowing to a company. It charts the emails created, by month, or by day when the period is a single month.
_UI_: Vue entreprise

**Platform view**:
The Activity page across every company, with a comparison between companies. A super admin lands on it by default, whatever their selected company; it lists the active companies unless other statuses are ticked.
_UI_: Vue plateforme
_Avoid_: Global view, admin view

**Active user**:
A user who, in the Paris month, signed in at least once or created an email, a custom block, a comment or a review decision; counted once a month, whatever the conditions met. Sign-ins come from the sign-in events (recorded since the release day); contributions give a history before that. Over a period of several months the page shows the figure of the period's last month, never a sum.
_UI_: Utilisateur actif
_Avoid_: Last activity (that date says when a user was last seen, not which months they were active)

**Sign-in event**:
A record, kept two years, of one sign-in: which user, which company, when. It holds no other data.
_Avoid_: Login log, session

**ESP export**:
One entry of an email's `espIds`: the email was sent to an ESP, through a profile, as a campaign the provider identifies. It stores the date of the export (`exportedAt`) for the exports made since it was added; an older export holds none, and the Activity page shows a dash, never a date made up from the email. The page lists both the creation date of the email and the date of the export, and shows a connector it cannot name as Unknown. An email sent to two profiles has two exports.
_UI_: Export ESP
_Avoid_: sending

**Call error**:
A record (`Log`) of a call to an ESP that failed, written by the Adobe connector only when the call fails, never for a successful call: the status of the response, its start, the request, the user who made the call. A call error with no user belongs to no company (older records, or an error written without one) and is not listed by the Activity page. The page lists a company's call errors, those of its users, shortened and with secrets hidden.
_UI_: Erreur d'appel API et ESP
_Avoid_: Call log, API log (the record is an error log, not a journal of all calls)

**Period**:
The range of Paris calendar months the Activity page shows, from a first to a last month, both included, 20 years at most (a safety limit). It opens on the current month. Chosen in one select: presets (this month, previous month, this quarter, current year, previous year, since the start, which begins at the first month that holds data) or a custom range of months.
_UI_: Période
_Avoid_: Time window, date range

**Templates available**:
The number of templates a company can use now, a total with no period; the template filter of the page does not narrow it.
_UI_: Templates disponibles
_Avoid_: Templates created

**Rollup**:
The count of one metric for one company in one month, computed ahead of time so that the Platform view reads small documents instead of scanning every company's emails.
_Avoid_: Aggregate, snapshot, cache

### Image gallery

**Gallery**:
The images the editor offers for the image blocks of an email. Removing an image takes it out of the gallery, not out of storage, so the emails that use it keep it.
_UI_: Galerie
_Avoid_: Media library, image bank

**Mailing gallery**:
The gallery of one email: the images uploaded while designing it.
_UI_: Spécifique à l'email
_Avoid_: Email images, local gallery

**Template gallery**:
The gallery of one template, shared by every email made from it.
_UI_: Commun au template
_Avoid_: Shared gallery, common gallery

**Stored name**:
The name a gallery image is stored and addressed under, derived from its content. It never changes, and every email that uses the image points at it.
_Avoid_: File name, image id, hash

**Label**:
The name of a gallery image as users read, search and rename it. An upload starts with the name of the file the user sent; renaming changes the label, never the stored name.
_UI_: Libellé
_Avoid_: Title, file name, original name

**Numbered copy**:
The new gallery image that editing an image produces, labelled after it with the next free number of its series (`photo (2).png`). The original is never replaced.
_Avoid_: Version, revision, edited image

### Email listing

**Workspace**:
A place of a company where its emails are designed, whose members it lists. It holds emails and folders.
_UI_: Espace de travail

**Folder**:
A place inside a workspace that holds emails. A folder may hold subfolders, which hold emails but no folders.
_UI_: Dossier
_Avoid_: Directory

**Location**:
The workspace or folder an email sits in, shown from the workspace down: workspace, folder, subfolder. An email has exactly one.
_UI_: Emplacement
_Avoid_: Parent, path (for the place itself)

**Accessible workspace**:
A workspace whose emails a user may read: one they are a member of, every workspace of their company for a company admin or when the company opens all workspaces to its users, and every workspace of the selected company for a super admin.
_Avoid_: Allowed workspace, my workspace

**Search scope**:
What the email search looks through: the emails sitting directly in the current location, or every email of the user's accessible workspaces, in any folder.
_UI_: Dossier courant, Tous mes espaces de travail
_Avoid_: Search mode, global search (in UI text)
