# Tilt Hourglass (`sand-glass`)

[Open Hourglass](https://peterkuo.github.io/sand-glass/) · [Browse more apps by TaiOne](https://peterkuo.github.io/webApps/)

A minimalist physical glass hourglass for iPhone, iPad, Android phones and tablets, and desktop browsers. Built to calm focus without ticking countdown digits.

## Features

- **Physical flip & tilt**: Enable motion sensors in **?** to flip your phone 180° to reverse the remaining sand, or gently tilt to shift the sand slope and slow the flow (stops past 72°). A single **Flip** button and desktop arrow keys (**← / →**) work everywhere.
- **Mineral sand palette**: Switch anytime between **Silica** (white quartz), **Iron** (black magnetite), and **Amber** (warm golden sand).
- **Duration presets**: Choose **1, 3, 5, 15, or 25 minutes**. No ticking countdown digits.
- **Subtle procedural sand sound**: Delicate synthesized grain whispers play only while sand flows and sound is unmuted, with an optional gentle chime on completion.
- **Native Wake Lock**: Requests Screen Wake Lock while sand flows (never uses silent audio keep-awake).
- **Share presets**: Open **? → Share this preset** to copy a clean preset URL (`#min=5&sand=amber`).

## Updates and offline use

Browser tabs check for a new release when opened or reloaded. An installed home-screen app keeps a separate copy and updates only when you choose **? → Check for updates and install**.

Save a fixed offline copy anytime with Ctrl+S, ⌘S, or **? → Download offline HTML**. The downloaded file works completely offline without external dependencies and never updates itself.

For iPhone and iPad, open the live URL in Safari and choose Share → Add to Home Screen. For Android, open in Chrome and choose Install or Add to Home screen.

## Languages and privacy

Supports 18 languages (`en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `es`, `pt`, `fr`, `de`, `it`, `ru`, `tr`, `ar`, `hi`, `bn`, `id`, `vi`, `th`). Only language and local display preferences are stored in `localStorage`.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/sand-glass/` with a fixed title and no URL parameters, fragments, or user actions. Local previews, offline launches, and downloaded HTML files never send analytics.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root.

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
