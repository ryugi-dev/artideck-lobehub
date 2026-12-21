# Artideck for LobeHub

[简体中文](./README.zh-CN.md)

[Artideck](https://artideck.dev) lets coding agents write documents, artboards, tables and other artifacts that you review and answer. This plugin connects it to [LobeHub](https://lobehub.com), so agents in LobeHub can use it without you leaving the conversation.

- **Panel.** An artifact opens beside the conversation. The list starts with what this conversation worked on.
- **Feedback.** When you submit answers or comment on an artifact, the conversation that made it continues.
- **Home page.** When an agent stops with a question open, the conversation gets a card under "Needs you". The card goes away once you answer.
- **Cards.** A reply shows the artifacts it worked on, and a click opens them in the panel.

It works with LobeHub's own agents and with Claude Code or Codex run through LobeHub.

> [!NOTE]
> Set the conversation to run on **This computer**. In a cloud sandbox the agent writes on another machine, where neither your Artideck nor this plugin is installed: the panel cannot open the result and the reply gets no Artideck card.

## Requirements

- Artideck 2.3.6 or later. Feedback shows as a card once Artideck sends the comments along; before that it is a plain message.
- The LobeHub desktop app, with the `mcp_apps` feature flag on. The web app does not show connectors on your computer.
- The LobeHub CLI `lh`, signed in with `lh login`
- Node.js 20 or later

The home page card needs a LobeHub with [#25471](https://github.com/lobehub/lobehub/pull/25471), and the cards under a reply and the "This conversation" group need [#25474](https://github.com/lobehub/lobehub/pull/25474). The panel and the feedback work without them.

## Install

```sh
git clone https://github.com/ryugi-dev/artideck-lobehub
node artideck-lobehub/src/cli.mjs install
```

This does two things:

1. `adeck integration add` copies the plugin next to your Artideck data.
2. `lh connector add` registers the Artideck panel as a connector named `artideck` in your personal space, replacing one with that name.

You see it in conversations of your personal space. To use it in a workspace, run the command again with `--workspace <id>` (`lh workspace list` shows the ids); every member of that workspace sees the connector.

Use `--hub <url>` when Artideck does not run at `http://127.0.0.1:27319`. `node artideck-lobehub/src/cli.mjs uninstall` undoes both; your artifacts stay.

## How it works

Artideck knows nothing about LobeHub. [`integration.json`](./integration.json) names the environment variables LobeHub sets for its agents, so `adeck` can tell which conversation an artifact was made in. Artideck then runs [`src/main.mjs`](./src/main.mjs) when something happens to that artifact:

| Event      | When                                                             | What the plugin does                  |
| ---------- | ---------------------------------------------------------------- | ------------------------------------- |
| `feedback` | You submitted answers or commented, and the agent is not working | `lh topic send`, shown as a card     |
| `waiting`  | The agent stopped and something waits for you                    | `lh brief create`                     |
| `settled`  | Nothing waits any more                                           | `lh brief resolve`                    |
| `checked`  | The agent checked an artifact, from inside its own turn          | `lh work create`                      |

The event name is the last argument, and the data is JSON on stdin. The plugin stores no LobeHub credentials: `lh` uses your sign-in, or the token LobeHub gave the running turn. Run `adeck integration --help` for the full contract, which works for other apps too.

## Development

```sh
node --test
```

`LH_BIN` and `ADECK_BIN` name other executables to use instead of `lh` and `adeck`.

## License

[MIT](./LICENSE)
