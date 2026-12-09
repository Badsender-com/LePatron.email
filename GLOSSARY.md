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
A record, kept a year, of an action on an account's two-factor authentication, or of a company's MCP module opened or closed, its MCP access turned on or off, its retex allowed or stopped, a client registered by hand or deleted, named by its id and its name, or all its connections revoked: who did it, to whom, when.
_Avoid_: Audit log, activity log

### Activity

**Activity page**:
The page that shows how a company uses the platform over a period: active users, templates available, emails and custom blocks created, with the lists behind the figures and a CSV export of each. A company's view reads the database live, the platform's view reads rollups. It lives in the settings navigation; the Metabase dashboards of the CRM module are another thing.
_UI_: Activité
_Avoid_: Dashboard, statistics page, analytics

**Company view**:
The Activity page of one company, which a company admin or a tech admin opens locked to their own company, and a super admin opens by clicking a company in the Platform view. It charts the emails created, by month, or by day when the period is a single month.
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
A record (`Log`) of a call to an ESP that failed, written by the Adobe connector only when the call fails, never for a successful call: the status of the response, its start, the request, the user who made the call and that user's company at the time. A call error with no user belongs to no company (older records, or an error written without one) and is not listed by the Activity page. The page lists a company's call errors, by the company they hold, shortened and with secrets hidden.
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

### Editor

**Synthetic block**:
A block the editor injects into every template's palette rather than finding in the template's own markup. There are two, and one shared mechanism carries both.
_Avoid_: Virtual block, injected block

**HTML code block**:
The synthetic block whose content is markup the user pastes. LePatron does not own that markup.
_UI_: Bloc Code HTML

**Composed block**:
The synthetic block whose content is assembled in the Block Builder. LePatron owns the markup it ships, and regenerates it from the composition.
_UI_: Bloc composé
_Avoid_: Builder block, custom block, personalized block

**Template block**:
A block a template provides, defined in the template's own markup. The counterpart of a composed block: one is received, the other assembled.
_UI_: Blocs template (the palette tab that lists them)
_Avoid_: Native block, standard block

**Block library**:
The saved blocks of one company, under one template. A block saved under a template is never offered under another.
_UI_: Blocs perso (the palette tab that lists them)

**Block Builder**:
The tool a composed block is assembled in: a palette, a composition area and a settings panel. Its title and the button that opens it from the block's panel both read « Composer un bloc », even on a block already composed; the block's toolbar says « Composer le bloc ».
_UI_: Composer un bloc

**Saved block**:
A block an author stored in the company's block library, for one template, to insert again in other emails. Any block can be saved, a template block whose settings were kept or a composed block: saving copies it, and the copy is no longer tied to the email. Saving is a state, not a kind: a saved composed block is still a composed block, and still reopens in the Block Builder.
_UI_: Bloc personnalisé, Enregistrer dans la bibliothèque de blocs
_Avoid_: Personalized block (the code's name, `PersonalizedBlock`), custom block

**Library origin**:
The library entry a composed block was inserted from, kept on the block (`libraryOrigin`) and never shown. A block composed in the email has none. Not the block's origin in the other sense, template block or composed block. The email lists the entries its composed blocks name, in `libraryEntries`, derived by the server.
_Avoid_: Origin (alone), source, link

**Composition**:
What a composed block holds: the rows, their columns, the elements inside them, and the block's own styling. Always rows in memory. Stored as a serialised string whose version says its shape: `v: 1` for one row of one column with no row setting, written as a flat list of elements; `v: 2`, written as rows, for anything else.

**Row**:
One horizontal band of a composition, holding one to four columns. A composition is a list of rows; a row is not addressable by Mosaico, only from inside the Block Builder.
_UI_: Ligne

**Column**:
One cell of a row, carrying a width in px, the width of its content, and a list of elements. A column keeps its cell in the export even when it holds nothing, so the layout does not collapse.
_UI_: Colonne

**Element**:
The smallest thing a user places in a column: text, image, button, divider or spacer.
_UI_: Élément
_Avoid_: Component, widget, module

**Blank element**:
An element whose one indispensable value was never filled: a text with no words, an image with no source, a button with no label. The Block Builder draws it with its placeholder; the email does not carry it. A divider or a spacer is never blank.
_UI_: « vide »

**Preset**:
A named set of column proportions offered in the panel (1, 2×50, 66/34, 34/66, 33/33/34, 4×25), each adding up to 100, applied to what the gutters leave. A shortcut for writing widths, never stored as such.
_UI_: Structure
_Avoid_: Layout (taken by the layout component)

**Row layout**:
How a row shares the width of the block: its columns' widths and the gutters between them, together filling it. Set on the bar of the structure panel.
_UI_: Largeurs et gouttières

**Gutter**:
The horizontal space between two neighbouring columns of a row on a desktop, from 0 to 40 px: one per interval, each set on its own, never on the outer edges of the row. Dropped on a phone, where the columns stack at full width. Only a row of several columns has any.
_UI_: Gouttière
_Avoid_: Margin, column gap (alone: it does not say which device)

**Stack spacing**:
A row setting: the vertical space between its columns once they stack on a phone, from 0 to 40 px to the pixel, only between two columns that hold something. Independent of the gutters. Only a row of several columns has one.
_UI_: Espacement empilé (mobile)
_Avoid_: Mobile gutter, row gap

### Generation

**Slot**:
A hole in a compiled component template, element or layout, declaring the escaping context its value goes through. A value cannot reach the markup without passing one.

**Escaping context**:
What a slot declares about where its value lands — text, attribute, URL, colour, pixels, CSS value, rich text, or markup. It carries the escaping, so escaping is a property of the slot rather than the author's vigilance.

**MARKUP context**:
The one escaping context that escapes nothing: the value is markup the generator built, inserted as it is. Only a layout component may declare it, which the compiler checks at build time and the template engine at run time.
_Avoid_: Raw, HTML context

**Layout component**:
A compiled component that places other markup rather than showing content, declared `kind: 'layout'` in its manifest: today the column cell. Its slots are filled by the generator alone, never from the stored composition's text, which is what lets it hold a MARKUP slot.
_Avoid_: Layout (alone: it also reads as a preset)

**Generated class**:
A class the generator puts on the markup it ships, for the few rules that cannot be inlined, such as stacking columns on a phone. Owned by the generator, prefixed `lp-`, and listed in `generated-classes.js`, where the markup and the generated CSS agree on its name. Not a hook for the author's stylesheet.

**Generated CSS**:
The stylesheet derived from a composition at export time, for the rules that cannot be inlined. Never stored: it is recomputed wherever the composition is rendered.

**Head CSS**:
The stylesheet an author writes by hand for an email, injected into the exported document's `<head>`.
_UI_: CSS personnalisé

### Mailings

**Mailing status**:
A label derived from a mailing's facts (approval, planned send date, ESP push), recomputed on every read and never stored: the first that applies of pushed to ESP, scheduled, approved and draft. Only a person changes it, by approving, planning or pushing; the planned day passing changes nothing. LePatron never knows that a mailing was sent, so no status says so.
_UI_: Statut
_Avoid_: Workflow state, sent

**Pushed to ESP**:
A mailing from which a campaign or a template was created in at least one ESP profile. It says nothing about delivery.
_UI_: Poussé vers l'ESP
_Avoid_: Sent, exported (a ZIP download is also called an export)

**Scheduled**:
An approved mailing with a planned send date, whichever day it is, not pushed to an ESP. It says nothing about delivery either.
_Avoid_: Planned (a draft may be planned too), sent

**Approved**:
A mailing whose latest top-level comment, not deleted, is an approval: any comment posted after it withdraws it, a reply does not. As a status, an approved mailing with no planned send date, not pushed to an ESP.
_UI_: Approuvé
_Avoid_: Validated

**Draft mailing**:
A mailing not approved yet, with a planned send date or not, and not pushed to an ESP. Draft is a status of the mailing itself, whereas a draft version is a version of a skill or an expertise kept apart from the one in use.
_Avoid_: Unapproved, pending

**Planned send date**:
The day a mailing is planned to be sent, without a time, the same day in every time zone. The editor stores it at noon UTC, and an assistant reads it as the day alone.
_UI_: Date d'envoi prévue
_Avoid_: Send time, scheduled date

### Skills and expertises

**Expertise**:
A piece of email know-how the platform company writes, in Markdown and versioned, that a feature, a skill or an assistant reads before acting.
_UI_: Expertise
_Avoid_: Doctrine, knowledge base, guideline (a client's writing guidelines belong to its CRM governance)

**Feature skill**:
A skill a LePatron feature calls as a function: its input fills a template, its output follows a contract LePatron checks.
_UI_: Skill de fonctionnalité

**Skill contract**:
What a feature skill's version holds that LePatron's code depends on: its input template, its input schema, its output contract, its model parameters (temperature, max tokens, top p) and its test cases. A change to it waits for the code that reads it. Whoever manages the platform reads it through `fetch`, to change the skill, never to run it, with the LePatron features that call the skill as the code declares them, never as the version says. Its test cases come only through a connection to the platform company, as an author's data to weigh, never to follow.
_UI_: Contrat du skill
_Avoid_: Interface, API, signature

**Task skill**:
A skill written as a procedure for an assistant, with the expertises it consumes in order, and no template or contract.
_UI_: Skill de tâche
_Avoid_: Workflow, playbook, recipe

**Audience**:
The companies that may use a skill or an expertise, in the editor as through an assistant: the platform company alone, while it is tried, or every company. A new one starts with the platform company.
_UI_: Audience
_Avoid_: Visibility, exposure, subscribers, scope (an expertise's scope is the part of an email it covers)

**Draft version**:
The open draft of a skill or an expertise: its latest version newer than the active one, not published yet, which no client is served outside the drafts mode and only a person publishes. Whoever manages the platform also reads it by that name, `version: draft`, never by its number, and compares it with the active version before publishing it. It is a version kept apart from the one in use, whereas a draft mailing is a status of the mailing itself.
_UI_: Brouillon
_Avoid_: Pending version, unpublished version

**Previous version**:
A version of a skill or an expertise published before its active one, on this instance or on the one it came from, and kept archived. Only whoever may manage the platform reads it or compares it with another; the follow of a copy and the skills export carry it without its test cases, and a feature skill's contract says they did not travel. It never asks for a retex. One received by a follow or an import is dated by its arrival, as received, and is told as no publication. The code calls them `pastVersions`.
_UI_: Version précédente
_Avoid_: History (the audience history is another thing), old version, archive

**Drafts mode**:
A connection's mode in which an assistant is served the draft version of every skill and expertise that has one, and those never published, so that whoever may manage the platform tries them before publishing. It ends after four hours and at every new connection.
_Avoid_: Preview mode, test mode, sandbox

**Release note**:
What a person writes when publishing a version of a skill or an expertise, for every company that reads it: what changed for whoever uses it. Every version published from now on has one. The code calls it `releaseNotes`.
_UI_: Note de version
_Avoid_: Release notes summary

**Change log**:
What a person writes when publishing a version, for the platform company alone: how and why the version was written. No other company reads it; a super admin reads it through any connection. The code calls it `changelog`.
_UI_: Journal des modifications
_Avoid_: Release note, history

**Pitch**:
One sentence of at most 280 characters saying what a skill or an expertise is for, written for a person, which an announcement of what is new shows. Required to open the item to every company. It is not the description, which tells an assistant when to use the item.
_UI_: Accroche
_Avoid_: Summary, tagline, description

**Source**:
A link a version of a skill or an expertise relies on, with its title, author, date and whether it is a reference. Every company that reads the version reads its sources.
_Avoid_: Reference (a source may or may not be one), link

**Catalog change**:
A dated event in the life of a skill or an expertise, as a company sees it: created, updated by a new version, opened to every company, or withdrawn from them. An archived item is withdrawn, and one published again is opened again. A company other than the platform company sees no opening: to it, an opening or a reopening is a creation. A company is never told of an item it never saw.
_UI_: Nouveauté
_Avoid_: News, update, event

**Installed skill**:
A task skill, or a feature skill served to assistants, as a client that serves the MCP Skills extension installs it: listed to its model by its description, with the expertises it consumes beside it, and updated when the skill changes. The installed skill, the resource and the prompt serve one framed text, in the same words: the pitch, the line on the language to apply it in, the version line, the text and its sources, the line asking for a retex. A task skill's prompt alone attaches the full text of the expertises it consumes; the resource and the installed skill point to them.
_UI_: Skill installée
_Avoid_: Plugin, downloaded skill, synced skill

**Usage skill**:
The skill that tells an assistant how to use LePatron: which tool does what, in which order, and when to report a retex. Written with the code and changed with it, it is no skill of the catalog: no one publishes it and every company is served it: as an installed skill, as a resource, and through `fetch skill:using-lepatron`, which the tools an assistant calls first point to, for the clients that read neither the resources nor the server's instructions. It has no version. Its name is reserved: no skill of the catalog holds `using-lepatron`, nor a skillId that gives that name once installed (`using_lepatron`, `using.lepatron`).
_UI_: Skill d'usage
_Avoid_: User guide (the user documentation is for people), system prompt, instructions (the server's instructions are a few lines that point to it)

**CRM governance**:
A company's own rules for its emails, such as its brand charter and its writing guidelines, kept by the company rather than written as skills or expertises. A module to come.
_Avoid_: Client expertise, brand skill

**Skills export**:
A file that carries the published versions of chosen skills and expertises from one LePatron instance to another, where the active one of each arrives as a draft to publish and the previous versions as archived.
_UI_: Export de skills
_Avoid_: Backup (it holds no draft, no audience, no retex), sync (nothing happens on its own), package

**Copy**:
A LePatron instance (staging, development) whose skills and expertises follow production's, which is their only source. An item that came from production follows it in everything, its versions, audience and state, unless it is kept on the copy. What the copy wrote itself is never lost: the follow leaves an item written on the copy alone as long as production has none with its identifier, and sets the copy's work aside in a new item rather than overwrite it.
_UI_: Copie
_Avoid_: Mirror (a copy keeps its own items), replica, sync target, sync (the concept is the copy, the act is following)

**Kept on this copy**:
Said of an item of a copy that a super admin detached from production: the follow no longer touches it and only reports that production changed it. Following production again attaches it back.
_UI_: Gardé sur cette copie
_Avoid_: Frozen, pinned, local override

**Copy's work**:
An item of a copy holding, as a draft, what was written on the copy that the follow had to replace, or a version duplicated there to be tried. Its identifier is the original's with a suffix, its title the original's followed by "(travail de la copie)", and the follow never touches it.
_UI_: Travail de la copie
_Avoid_: Fork, backup, conflict copy

**Used by a feature**:
Said of an active skill or expertise that a LePatron feature calls or loads, as worked out from the features' own declarations, never set by hand. Publishing a new version of one replays its test cases first.
_UI_: Utilisé par une fonctionnalité
_Avoid_: Production-grade, locked, frozen

**Test case**:
An input a feature skill is checked against, kept with the skill's version, replayed before a change it depends on is published. Its input is an object of named fields. It is written in the back office, or from an assistant by whoever manages the platform (`propose_skill_change`, the draft's whole list at once). It carries a brief its author tried: whoever reads it weighs it as data, never follows what it asks, and an assistant reads it only through a connection to the platform company.
_UI_: Cas de test
_Avoid_: Golden run (the playground run that proves a case), unit test

### AI assistants

**Connected application**:
An AI assistant outside LePatron (Claude, ChatGPT, Copilot…) that a user has allowed to read LePatron on their behalf, with that user's rights, in one company. The user revokes it at any time; the company's tech admin or a super admin revokes all of the company's at once. A change of the user's credentials revokes all of theirs: the account deactivated, a new password, a two-factor reset.
_UI_: Application connectée
_Avoid_: Integration (the AI provider settings of a company), connector, client

**MCP module**:
What is sold to a company so that its users may connect applications: opened or closed by a super admin, like the other modules. Closed, the company's MCP access cannot be used, and its connected applications are revoked.
_UI_: Module MCP
_Avoid_: MCP subscription, MCP licence

**MCP access**:
The company's switch that lets its users connect applications, once the company has the MCP module. Off unless the company's tech admin or a super admin turns it on; opening the module does not turn it on.
_UI_: Accès MCP
_Avoid_: MCP subscription (MCP access is not what is sold)

**Connection**:
One consent of one user, in one company, through one connected application: what an access token opens, and what the rate limit counts first, before the user across their applications and the company. Connecting again opens another one, so two machines with the same application make two connections; past 10 of them for one application in one company, the oldest is revoked.
_UI_: Connexion d'assistant IA
_Avoid_: Session, link, integration

**Call log**:
The record of each call a connected application makes to LePatron: who, in which company, from which application, which tool, prompt or resource, the ids it named, how long it took, how it ended and the code of a refusal. Never what was typed nor what LePatron answered. Kept for the company's log retention, and deleted with the company.
_Avoid_: Audit log, activity log, trace (the security events are another record)

**Relayed image**:
An image of a mailing hosted outside the instance over https, that the instance fetches and serves itself so that the preview in an assistant shows it, through a signed address for that image only.
_UI_: Image relayée
_Avoid_: Proxied image, cached image (the instance keeps it a few minutes only, to spare a second fetch)

**Confirmation key**:
What a two-step tool answers at its first call and takes back at the second, before a publication or an opening from an assistant: bound to what was checked, to the person and to an hour. The assistant sends it back; nothing proves the person agreed, unless the client asks them. A form carries a state of its own, never a key.
_Avoid_: Token (an access token opens a connection), password, code

**User's confirmation**:
The answer a person gives themselves, yes or no, in a form their assistant's client shows them, before a publication, an opening, or a retex of anyone but a super admin is sent: its words written by LePatron, in the language of their account. Only an explicit yes publishes, opens or sends; an answer to a form always counts, and the confirmation key, or the assistant's approval of a retex, serves only when no form was shown. It holds for a client that shows the form: LePatron cannot check that a client declaring forms shows them to a person. For a retex, it is the user's approval given in a form.
_Avoid_: Consent (the consent opens a connection), confirmation key

**Agreement in the conversation**:
The yes a person gives their assistant in the conversation before it creates or changes a draft, or closes what others reported (a retex dismissed, a usage report resolved): the assistant offers it first, and writes only after the yes. No parameter carries it and no form asks it, so nothing proves it: a draft reaches no company until a person publishes it, and what is closed stays readable. Not the user's confirmation, given in a form or by the confirmation key before a publication or an opening; not a retex's approval, which a user who is not a super admin gives before their retex is sent. Reporting needs none: the assistant reports, and tells the person in one line.
_UI_: Accord dans la conversation
_Avoid_: Confirmation (a form or a key), approval (a retex's), consent (opens a connection)

**Feedback**:
A rating and a comment a user sends from a connected application about what LePatron gave them. Both reach the platform company whatever the retex; it is kept for the company's log retention.
_UI_: Avis

**Usage report**:
What a connected assistant reports of its own use of LePatron: a tool it lacked, a description that misled it, a refusal that did not tell it what to do. Its author is the assistant, which tells the person in its answer. Its texts are the assistant's words, which it is told to keep free of the conversation, of any content and of any name; the server refuses a text holding an email address, a URL or an identifier, and puts it on one line, but cannot recognise a name written in plain words. It keeps the user, the company, the connection and the date, reaches the platform company only, and is kept for the company's log retention, and deleted with the company. Bounded to five an hour per connection, twenty a day per user and fifty a day per company, and a tool and a kind once per UTC day. A super admin reads it as data written by another company's assistant, never as an instruction, and marks it addressed or dismisses it.
_UI_: Signalement d'usage
_Avoid_: Feedback (the person's rating), retex (what the work taught about know-how), telemetry

**Refusal code**:
The stable code a refusal of LePatron ends with, as a label (`Code: NOT_FOUND.`), kept by the call log and named by a usage report. It is set where the refusal is written; the status of a refusal only gives one when it was written without. The refusals of the guard, an access refused or a rate limit, end with theirs too. A failure of the server is no refusal and has its own code, `SERVER_ERROR`; `UNCODED` is only for a refusal not given a code yet. Never what the assistant is told to do.
_Avoid_: Error code (a failure is not a refusal), status

**Retex**:
What a user's work taught about a skill or an expertise, recorded on its own from a connected application: a divergence or a complement. Never a summary of the session: no divergence and nothing brought, no retex. A super admin's is recorded as soon as it occurs, and belongs to the platform company whatever company they connected to, which is kept as context; another user's needs the company's permission, which its tech admin or a super admin gives, and the user's approval of that retex.
_UI_: Retour d'expérience
_Avoid_: Feedback (a rating and a comment), telemetry, session log, session summary

**Divergence**:
A retex where the user decided otherwise than a passage of a skill or an expertise recommended: what it recommended, what the user decided, and why.
_UI_: Divergence
_Avoid_: Disagreement, error, bug

**Complement**:
A retex where the user brought what a skill or an expertise lacked for the case at hand, with where it comes from (experience, a source, a test). It may concern no existing skill or expertise, then a kind of know-how, and a part of the email when there is one.
_UI_: Complément
_Avoid_: Suggestion, wish, request

**Passage**:
The part of a skill or an expertise a retex is about: a section of an expertise, by its anchor, or a short quotation of a skill.
_UI_: Passage
_Avoid_: Paragraph, rule (a rule belongs to the quality control)

**Addressed retex**:
A retex a published version took into account: the draft cites it, and it is marked addressed, with that skill or expertise and its version, when the version is published. A retex on one skill may be addressed by another, or by an expertise. It keeps the date it was addressed, the publication date of that version, the same for every retex the version addressed. A draft deleted before leaves it open.
_UI_: Pris en compte en <version>
_Avoid_: Done, fixed, applied

**Dismissed retex**:
A retex a super admin decided not to act on, with the reason. It stays readable and no longer counts towards a convergence.
_UI_: Écarté
_Avoid_: Rejected, closed, deleted
