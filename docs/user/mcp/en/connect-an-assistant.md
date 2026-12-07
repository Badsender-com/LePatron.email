# Connect an AI assistant to LePatron

Your AI assistant (Claude, ChatGPT, Copilot…) can read LePatron on your behalf:

- the platform company's expertises and skills, to use them when you ask it to write or review an email, and what is new in them ([Following what is new](./catalog-changes.md));
- your mailings: it lists them (by workspace, folder, author, tags or dates, with their status) and reads their text, or the HTML of their preview. Personalization variables, such as `{{firstname}}` or Adobe Campaign's `<%= recipient.firstName %>`, stay as they are; an Adobe Campaign tag left open or mistyped, such as `<;%=`, is pointed out to it, for it to show you before the sending. Claude, ChatGPT, Microsoft 365 Copilot and VS Code also show the email itself in the conversation, without running any script; images hosted outside LePatron, such as a template's logo on a CDN, show too: LePatron fetches and serves them itself. An image at an `http://` address rather than an `https://` one, an image it cannot fetch, or one that is neither a PNG, a JPEG, a GIF nor a WebP, shows as its alternative text. The email's tracking pixels are fetched like the other images.

It does so with **your rights**, in **one company only**: yours, which the connection screen shows. It changes nothing in your emails, skills or settings: the only things it sends LePatron are your feedback, when you ask it to, your retex, which you approve one by one ([Retex](./retex.md)), and its own usage reports ([below](#what-the-assistant-reports-of-itself)).

A super admin picks the company on the connection screen, among every company that has the MCP module and MCP access on; to work in another one, they connect the assistant again. An application a company registered by hand connects to that company only, for a super admin too. Whatever company is picked, a super admin's retex go to the platform company, without approving each one, and their assistant reads and dismisses those of every company ([Retex](./retex.md)). Last, connected to the platform company, a super admin may let their assistant write, publish and open skills and expertises ([Publish from an assistant](./publish-from-an-assistant.md)).

The connection uses MCP (Model Context Protocol), which all these assistants support.

## Before you start

- **Your company must have the MCP module.** It is part of the subscription, and a super admin opens it. Without it, the MCP access section says "Not included".
- **MCP access must be on for your company.** The company's tech admin, or a super admin, turns it on in **Settings › AI Features › MCP access**, with the switch of the section. When it is off, the connection is refused.
- **Log in with your own LePatron account**, the one you use every day.
- **The MCP server address** is your LePatron address followed by `/mcp`, for instance `https://app.lepatron.email/mcp`. Your tech admin copies it in **Settings › AI features › MCP access**, under "Address to give your users". The other values an assistant may ask for are on the MCP clients page (row "Clients registered by hand", **Manage** link), under "Server settings".

## Pick your assistant

| Assistant                                       | Who sets it up                               | Page                        |
| ----------------------------------------------- | -------------------------------------------- | --------------------------- |
| Claude (claude.ai, Claude Desktop, Claude Code) | you, or the owner of the Claude organization | [Claude](./claude.md)       |
| ChatGPT Business, Enterprise, Edu               | an admin of the ChatGPT workspace            | [ChatGPT](./chatgpt.md)     |
| Microsoft Copilot Studio, Microsoft 365 Copilot | your company's IT                            | [Microsoft](./microsoft.md) |
| VS Code with GitHub Copilot                     | you                                          | [VS Code](./vscode.md)      |

## What happens when you connect

1. The assistant opens a LePatron window. Log in if needed (password, company SSO, two-factor authentication).
2. The **"Connect … to LePatron"** screen shows:
   - which application asks for access;
   - which site you will be sent back to;
   - what it will be able to do;
   - the company the connection will be bound to;
   - for a super admin, what the connection changes for them.
3. Check the application's name. If the screen says the application "registered itself", only go on if you just started the connection from your assistant.
4. Click **Allow**. You are sent back to your assistant, now connected.

The consent screen shows at every new connection: that is where a super admin picks the company; any other user sees their own there.

Assistants installed on your computer, such as Cursor or Claude Code, connect through a `localhost` address: LePatron sends its answer back to your own machine. An assistant that asks to come back through an address of its own (`cursor://…`) is refused.

## Working for several companies

A connection is bound to one company, and every conversation of the same assistant shares it. A super admin who works for several companies therefore adds **one connector per company**, each under its own name, and picks the company on the consent screen of each. In Claude Code, for instance:

```bash
claude mcp add --transport http lepatron-platform https://app.lepatron.email/mcp
claude mcp add --transport http lepatron-client https://app.lepatron.email/mcp
```

Each answer then comes from the company of the connector called, with no risk of one conversation changing another's company. Through a client's connector, the assistant reads that client's catalog, dated as it sees it; the change log and the retex follow the super admin and stay readable ([Following what is new](./catalog-changes.md)). A scheduled task, such as the weekly follow-up of what is new, uses the platform company's connector.

## What the assistant reports of itself

LePatron's tools are written for assistants, and the assistant is often the only one to see what goes wrong: a tool it lacks, a description that misled it, a refusal that did not tell it what to do. It then reports it to the LePatron team, in a **usage report**, and tells you so in one line of its answer.

A usage report is meant to be about LePatron's tools, never about your work:

- it names the tool concerned, what the assistant meant to do, what happened and what would have helped, in a few sentences, in English;
- the assistant writes it, and LePatron tells it to put nothing of your conversation in it: no content of an email, a skill or an expertise, no name of a person or a company;
- LePatron refuses a report holding an email address, a web address or an identifier, puts it back on one line and bounds its length. A name written in plain words, though, cannot be filtered: there, only the instruction given to the assistant protects it;
- it keeps who sent it (you, your company, the connection) and when;
- it asks for no confirmation, and does not depend on the retex being allowed: your company's MCP access covers it, and the consent screen tells you so;
- only the LePatron team reads it, to fix its tools; your company sees none;
- it is removed at the end of your company's log retention, as the call log is, and with the company if it is deleted.

An assistant sends five reports an hour at most, and the same problem on the same tool once every 24 hours. The number of reports a day is also capped for each user and each company.

## See and revoke your connected applications

The plug icon at the bottom of the sidebar opens **Connected applications**. For each connection it shows the assistant, the company, when it was connected and when it was last used. The same assistant connected on two computers shows twice.

**Revoke** cuts its access at once: the assistant is refused at its next request. To use it again, connect it again.

The company's tech admin, or a super admin, can also revoke them all at once, in **Settings › AI features**, MCP access section, **Revoke all**, for instance if an access leaked.

A connection lasts 90 days at most: past that, the assistant asks you to connect it again. Changing your password also disconnects all your assistants, and so does an admin resetting your two-factor authentication. Each connection is kept separately: past 10 connections of the same assistant in the same company, the oldest is revoked.

## If the connection fails

| Message                                                                    | Cause                                                                                                                                                                                                                 | What to do                                      |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| The MCP module is not part of your company's subscription                  | the company has no MCP module                                                                                                                                                                                         | contact the platform company                    |
| Your company has no MCP access                                             | MCP access is off                                                                                                                                                                                                     | ask the tech admin to turn it on                |
| This application is reserved for the users of the company that declared it | the MCP client belongs to another company                                                                                                                                                                             | use your own company's connector                |
| This connection request has expired, or was started in another browser     | more than 10 minutes went by, or the window opened in another browser                                                                                                                                                 | start the connection again from the assistant   |
| The assistant says it lost access                                          | the application was revoked, MCP access was turned off or the MCP module closed, your password changed, your two-factor authentication was reset, your account was deactivated, or the connection is over 90 days old | connect the assistant again once access is back |
