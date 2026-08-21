# Facebook Visible Reshares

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

Facebook Visible Reshares does not provide access to private posts that the current Facebook account cannot already view.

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
3. Open:

   Chrome:

   ```text
   chrome://extensions
