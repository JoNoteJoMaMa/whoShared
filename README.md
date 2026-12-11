# Who Shared?

A browser extension that provides an easy way to see **who shared a Facebook post or Reel**, when that information is available to the currently signed-in Facebook account.

The extension adds a small **Who Shared This?** button directly to Facebook posts and Reels and opens a modal showing visible reshares, reactions, comments, replies, group destinations, and related information.

## ✨ Features

- Adds a **Who Shared This?** button to normal Facebook posts
- Adds a matching button to Facebook Reels
- Shows visible reshares in a clean modal window
- Supports public and private group share destinations when Facebook exposes them
- Shows post reactions
- Shows comment reactions
- Shows comments and nested replies
- Reaction hover information
- Clickable usernames, profiles, groups, and post timestamps
- Infinite loading for additional visible shares
- Refresh button that reloads data without closing the modal
- Supports Facebook light mode and dark mode
- Automatically matches Facebook's current interface language
- Excludes Messenger surfaces

> **Privacy notice:**
> Some posts may not appear due to their privacy settings.

## 🔒 Privacy

**Who Shared?** does not provide access to private posts that the current Facebook account cannot already view.

The extension only displays information returned by Facebook for the currently signed-in user. Some shared posts may therefore not appear because of their privacy or audience settings.

**The extension does not send Facebook data to external developer servers.**

See the [Privacy Policy](./PRIVACY.md) for more information.

## 🌍 Supported Languages

The extension currently includes translations for:

English, Thai, Spanish, Portuguese, French, German, Italian, Dutch, Russian, Ukrainian, Polish, Turkish, Arabic, Hindi, Indonesian, Malay, Vietnamese, Japanese, Korean, Simplified Chinese, Traditional Chinese, Filipino, Swedish, Norwegian, Danish, Finnish, Czech, Romanian, Hungarian, Greek

The extension follows **Facebook's own interface language first**.

Language detection order:

1. Facebook's current page language: `document.documentElement.lang`
2. Browser preferred languages: `navigator.languages`
3. Browser language: `navigator.language`
4. English fallback

This means that if Facebook is set to Thai while the browser itself uses another language, the extension will still use Thai.

## 📦 Installation

| Folder | Browser |
| --- | --- |
| [`chrome/`](./chrome) | Chrome and Microsoft Edge |
| [`firefox/`](./firefox) | Firefox |

### Chrome

1. Download or clone this repository.
2. Open `chrome://extensions`
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select the `chrome` folder.
6. Open Facebook and refresh the page.

### Firefox

1. Download or clone this repository.
2. Open `about:debugging#/runtime/this-firefox`
3. Click **Load Temporary Add-on**.
4. Select `firefox/manifest.json`.
5. Open Facebook and refresh the page.

### Microsoft Edge

1. Download or clone this repository.
2. Open `edge://extensions`
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select the `chrome` folder.
6. Open Facebook and refresh the page.

## 👥 How to Use

### Facebook Posts

Open Facebook normally. A small **people icon** will appear next to Facebook's post action buttons.

Click it to open the **People who shared this** window.

### Facebook Reels

Open a Facebook Reel. The extension adds a **Sharers** action underneath Facebook's native Share button in the right-side Reel controls.

Click it to view visible reshares for that Reel.

## ⚙️ How It Works

**Who Shared?** runs locally inside the browser.

The extension detects the currently displayed Facebook post or Reel and requests reshare information directly from Facebook using the currently signed-in Facebook session.

The basic flow is:

```
Facebook page
    ↓
Extension content script
    ↓
Facebook page bridge
    ↓
Facebook GraphQL
    ↓
Visible reshare data
    ↓
Extension modal
```

The extension does not run its own GraphQL server. Executable JavaScript is packaged with the extension and is not downloaded from a remote server.

## ⚠️ Limitations

Facebook controls which reshares are returned.

- Private shares may not appear
- Friends-only shares may not appear
- Private group shares may only appear when the current account has permission to view them
- Deleted or unavailable posts cannot be displayed
- Facebook may change its internal website structure or GraphQL operations at any time

Because Facebook frequently updates its website, extension updates may occasionally be required.

## 📌 Current Version

### v1.4.59

- Renamed the extension to **Who Shared?**
- Chrome / Edge build is in `chrome/`, Firefox build is in `firefox/`

## 📝 Previous Improvements

### v1.4.28 — Facebook Language Detection Fix

Previously, the extension prioritized the browser language (`navigator.languages`, `navigator.language`). This could cause the extension to use English even when Facebook itself was configured to another language, for example:

```
Browser locale: mr-IN
Facebook interface: Thai
```

The extension now prioritizes Facebook's own interface language:

```
document.documentElement.lang
        ↓
navigator.languages
        ↓
navigator.language
        ↓
English fallback
```

The language is also resolved dynamically so newly rendered extension UI can follow changes to Facebook's interface language during the same session.

### v1.4.27

- Fixed the Love reaction icon color in light mode

### v1.4.26

- Improved light/dark theme matching
- Improved Reel action alignment
- Refresh now reloads data inside the existing modal instead of closing and reopening it

### v1.4.25

- Added reliable Facebook Reel Share button detection

### v1.4.22

- Added a permanent privacy notice to the modal

### v1.4.21

- Added group destination display
- Added multilingual interface support

## ℹ️ Disclaimer

**Who Shared?** is an independent browser extension and is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc. or Facebook.

Facebook and related names and trademarks belong to their respective owners.
