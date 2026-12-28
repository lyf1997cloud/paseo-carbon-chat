# Carbon Chat for Paseo

[简体中文](#中文) · [Light preview](assets/light.png)

Scan a conversation by color without changing its content. Prompts get a cool blue bubble. In dark mode, headings are pale yellow, bold text is soft red, inline code is cyan and links are light blue. Light mode uses deeper shades for contrast. Links and clickable file paths have a thin underline that gets thicker on hover or keyboard focus. Only clickable text gets an underline. Code blocks keep the syntax theme selected in Paseo.

![Carbon Chat in Paseo with a mock conversation about retries](assets/carbon.png)

## Install

Enable plugins on your Paseo host, then run the following command on that host.

```sh
paseo plugin install github:lyf1997cloud/paseo-carbon-chat
```

Approve the plugin in the client if prompted. Chat accents follow your current light or dark theme. For the matching charcoal background, select **Settings → Appearance → Carbon Chat**. The plugin leaves your global theme selection alone.

To restore the default look, choose a built-in theme and disable the plugin.

```sh
paseo plugin disable paseo-carbon-chat
```

## Compatibility and privacy

- Tested with Paseo 0.22.4. Desktop and modern web clients support message accents. Native iOS and Android get the optional theme only.
- The plugin registers a palette with Paseo and scopes a stylesheet to existing conversation elements. It does not replace message renderers, read message data or run a server. There are no runtime dependencies.
- Accents depend on Paseo's markup and browser support for `light-dark()`. If the markup changes, individual accents may revert to Paseo defaults. Forced color modes keep their system colors.
- Plugins are trusted code. You can review the complete runtime in [index.client.ts](index.client.ts) and [client/web.ts](client/web.ts).

## Development

Use Node.js 22+, the Paseo CLI and Chromium. The test starts a temporary loopback-only daemon with a local demo provider and a separate browser profile. It sends no prompts to external models.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run typecheck
npm test
```

Set `CARBON_BROWSER` to use an existing Chromium executable instead. Test captures are written to `test-results/`.

## 中文

这是一个独立的 Paseo 对话配色插件。蓝色气泡显示你的提问，深色模式用淡黄色标标题、浅红色标重点、青色标行内代码、淡蓝色标链接。浅色模式会加深这些颜色以提高对比度。普通链接和可点击的文件路径默认带细下划线，悬停或键盘聚焦时加粗。普通代码不加线。代码块、工具状态、复制和搜索继续使用 Paseo 自带的组件。

在主机上启用插件，运行上面的安装命令。桌面端和网页版的消息配色会自动跟随深浅色模式。想要完整的炭灰背景，可以在「设置 → 外观」选择 **Carbon Chat**。原生 iOS 和 Android 客户端仅支持整体主题。

插件不读取、保存或上传聊天内容。逐项着色依赖 Paseo 的页面结构和浏览器支持，升级后部分颜色可能恢复默认。要恢复原来的显示，选回内置主题并停用插件即可。

## Credits

Inspired by the [Runner Carbon theme](https://github.com/yicheng47/runner/blob/main/crates/runner-app/src/theme.rs) and its [terminal colors](https://github.com/yicheng47/runner/blob/main/crates/runner-terminal/src/palette.rs). The test harness draws on [Workspace Sidebar](https://github.com/wxblue/paseo-workspace-sidebar). This is an independent plugin. [MIT license](LICENSE).
