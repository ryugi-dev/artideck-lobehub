# Artideck for LobeHub

[English](./README.md)

[Artideck](https://artideck.dev) 让编程 agent 写文档、画板、表格等作品，由你来看、评论和拍板。这个插件把它接进 [LobeHub](https://lobehub.com)：LobeHub 里的 agent 可以直接用，你不用离开对话。

- **面板：** 作品在对话旁边打开，列表最前面是这个对话做过的作品。
- **反馈：** 你提交答案或写评论后，写这份作品的对话会接着往下做。
- **首页：** agent 停下来、还有问题等你回答时，首页的「Needs you」里会出现一张卡片，答完就消失。
- **卡片：** 回复下面会列出它做过的作品，点一下就在面板里打开。

LobeHub 自带的 agent，以及通过 LobeHub 运行的 Claude Code、Codex 都能用。

> [!NOTE]
> 对话的执行位置要选「This computer」。在 Cloud sandbox 里，agent 写在另一台机器上，那里没有你的 Artideck，也没有这个插件：面板打不开它写的作品，回复下面也没有 Artideck 卡片。

## 需要什么

- Artideck 2.3.6 或更新版本。等 Artideck 把评论内容一起交给插件后，反馈会显示成卡片；在那之前是一条普通消息
- LobeHub 桌面端，并打开 `mcp_apps` 功能开关。网页版不显示本机的连接器
- LobeHub 的命令行 `lh`，已用 `lh login` 登录
- Node.js 20 或更新版本

首页卡片需要带有 [#25471](https://github.com/lobehub/lobehub/pull/25471) 的 LobeHub，回复下的卡片和列表里的「这个对话」分组需要 [#25474](https://github.com/lobehub/lobehub/pull/25474)。没有它们，面板和反馈照样能用。

## 安装

```sh
git clone https://github.com/ryugi-dev/artideck-lobehub
node artideck-lobehub/src/cli.mjs install
```

它做两件事：

1. 用 `adeck integration add` 把插件复制到 Artideck 的数据目录旁边。
2. 用 `lh connector add` 把 Artideck 面板登记成你个人空间里名为 `artideck` 的连接器，已有同名的会被替换。

它只出现在个人空间的对话里。要在团队空间里用，再运行一次并加上 `--workspace <id>`（`lh workspace list` 能看到 ID）；那个空间的所有成员都会看到这个连接器。

Artideck 不在 `http://127.0.0.1:27319` 时，加上 `--hub <地址>`。`node artideck-lobehub/src/cli.mjs uninstall` 会撤销这两步，作品不受影响。

## 原理

Artideck 本身不认识 LobeHub。[`integration.json`](./integration.json) 写明 LobeHub 给 agent 设置了哪些环境变量，`adeck` 据此知道作品出自哪个对话。作品有动静时，Artideck 会运行 [`src/main.mjs`](./src/main.mjs)：

| 事件       | 什么时候                                  | 插件做什么                      |
| ---------- | ----------------------------------------- | ------------------------------- |
| `feedback` | 你提交了答案或写了评论，而 agent 没在工作 | 用 `lh topic send` 发进那个对话，显示成卡片 |
| `waiting`  | agent 停了，还有东西等你                  | `lh brief create`               |
| `settled`  | 没有东西等你了                            | `lh brief resolve`              |
| `checked`  | agent 在自己的这一轮里检查了作品          | `lh work create`                |

事件名是最后一个参数，数据是标准输入里的 JSON。插件不保存 LobeHub 的凭据：`lh` 用你自己的登录状态，或者 LobeHub 发给当前这一轮的令牌。完整约定见 `adeck integration --help`，别的应用也可以照着接。

## 开发

```sh
node --test
```

`LH_BIN` 和 `ADECK_BIN` 可以指定用来代替 `lh` 和 `adeck` 的程序。

## 许可证

[MIT](./LICENSE)
