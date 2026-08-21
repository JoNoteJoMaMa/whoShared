# Facebook Who Shared?

A browser extension that restores an easy way to see **who shared a Facebook post or Reel**, when that information is available to the currently signed-in Facebook account.

The extension adds a small **Who Shared This?** button directly to Facebook posts and Reels and opens a Facebook-style modal showing visible reshares, reactions, comments, replies, group destinations, and related information.

## Features

- Adds a **Who Shared This?** button to normal Facebook posts
- Adds a matching button to Facebook Reels
- Shows visible reshares in a Facebook-style modal
- Supports public and private group share destinations when Facebook exposes them
- Shows post reactions
- Shows comment reactions
- Shows comments and nested replies
- Reaction hover information
- Clickable usernames, profiles, groups, and post timestamps
- Infinite loading for additional visible shares
- Refresh button that reloads data without closing the modal
- Permanent privacy notice:
  - Some posts may not appear due to their privacy settings
- Supports Facebook light mode and dark mode
- Automatically matches Facebook's current interface language
- Excludes Messenger surfaces

## Privacy

Facebook Who Shared? does not provide access to private posts that the current Facebook account cannot already view.

The extension only displays information returned by Facebook for the currently signed-in user.

Some shared posts may therefore not appear because of their privacy or audience settings.

The extension does not send Facebook data to external developer servers.

## Supported Languages

The extension currently includes translations for:

- English
- Thai
- Spanish
- Portuguese
- French
- German
- Italian
- Dutch
- Russian
- Ukrainian
- Polish
- Turkish
- Arabic
- Hindi
- Indonesian
- Malay
- Vietnamese
- Japanese
- Korean
- Simplified Chinese
- Traditional Chinese
- Filipino
- Swedish
- Norwegian
- Danish
- Finnish
- Czech
- Romanian
- Hungarian
- Greek

The extension follows Facebook's own interface language first.

Language detection uses:

1. Facebook's current page language (`document.documentElement.lang`)
2. Browser preferred languages
3. Browser language
4. English as a fallback

This means that if Facebook is set to Thai while the browser itself uses another language, the extension will still use Thai.

## Installation

### Chrome / Edge

1. Download or clone this repository.
2. Extract the extension folder if necessary.
3. Open the extensions page:

Chrome:

`chrome://extensions`

Edge:

`edge://extensions`

4. Enable **Developer mode**.
5. Click **Load unpacked**.
6. Select the extension folder.
7. Open Facebook and refresh the page.

## How to Use

### Facebook Posts

Open Facebook normally.

A small **people icon** will appear next to Facebook's post action buttons.

Click it to open the **People who shared this** window.

### Facebook Reels

Open a Reel.

The extension adds a **Sharers** action underneath Facebook's native Share button in the right-side Reel controls.

Click it to view visible reshares for that Reel.

## How It Works

Facebook Who Shared? runs locally inside the browser.

The extension detects the currently displayed Facebook post or Reel and requests reshare information directly from Facebook using the currently signed-in Facebook session.

The basic flow is:

```text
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

The extension does not run its own GraphQL server.

Executable JavaScript is packaged with the extension and is not downloaded from a remote server.

## Limitations

Facebook controls which reshares are returned.

Therefore:

- Private shares may not appear
- Friends-only shares may not appear
- Private group shares may only appear when the current account has permission to view them
- Deleted or unavailable posts cannot be displayed
- Facebook may change its internal website structure or GraphQL operations at any time

Because Facebook frequently updates its website, extension updates may occasionally be required.

## Version

### v1.4.28

#### Facebook Language Detection Fix

Previously, the extension prioritized the browser language:

```js
navigator.languages
navigator.language
```

This could cause the extension to use English even when Facebook itself was configured to another language.

For example:

```text
Browser locale: mr-IN
Facebook interface: Thai
```

The extension now prioritizes Facebook's own interface language:

```text
document.documentElement.lang
        ↓
navigator.languages
        ↓
navigator.language
        ↓
English fallback
```

The language is also resolved dynamically so newly rendered extension UI can follow changes to Facebook's interface language during the same session.

### Previous Improvements

#### v1.4.27

- Fixed the Love reaction icon color in light mode

#### v1.4.26

- Improved light/dark theme matching
- Improved Reel action alignment
- Refresh now reloads data inside the existing modal instead of closing and reopening it

#### v1.4.25

- Added reliable Reel Share button detection

#### v1.4.22

- Added permanent privacy notice to the modal

#### v1.4.21

- Added group destination display
- Added multilingual interface support

## Disclaimer

Facebook Who Shared? is an independent browser extension and is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc. or Facebook.

Facebook and related names and trademarks belong to their respective owners.
