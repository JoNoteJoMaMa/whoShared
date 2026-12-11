Who Shared? v1.4.49

Fixes post targeting, Messenger exclusions, GraphQL error handling, pagination recovery, and scanning behavior in Chrome and Firefox.

Who Shared? v1.4.47

1. RESHARED POST ATTRIBUTION FIX:
   Fixes issue where clicking "Who Shared" on a reshared post showed the
   original embedded post's share count/data (e.g. 500) instead of the
   reshared post's own reshares (e.g. 4). Outer posts and inner attached_story
   elements are now properly isolated.

2. MEDIA (PHOTO / VIDEO) RESHARES:
   Fixes issue where sharing photos or videos inside posts returned post
   reshares instead of media reshares. Added support for photo and video
   feedback targets and URLs (/photo/?fbid=, /photo.php, /watch/?v=, /videos/).

3. MULTI-LANGUAGE & MODERN URL RESOLUTION:
   Fixes "Could not resolve this post" in English, Spanish, French, German,
   Japanese, Chinese, Vietnamese, and all 30+ supported languages. Replaced
   language-specific timestamp patterns with structural and multi-lingual
   detection, added multi-lingual share controls, and support for Facebook's
   modern /share/p/, /share/v/, /share/r/ links.

FIREFOX BUILD — Who Shared? v1.4.46

Fixes the Firefox Reel slide/snap animation triggered when opening the Who Shared modal.

FIREFOX BUILD — Who Shared? v1.4.45

Uses a string-only JSON page/extension bridge to eliminate Firefox XrayWrapper objects from extension working data.

FIREFOX BUILD — Who Shared? v1.4.44

Fixes Firefox XrayWrapper failure by executing pageBridge.js as a real Facebook page script.

Who Shared? v1.4.43

LOCALIZED RESHARE RELATIVE TIME

Relative timestamps are now localized using Facebook's current UI language.

Previously:
  2h
  15m
  3d
  2w

Examples now:
  English:  2 hours
  Thai:     2 ชั่วโมง
  Spanish:  2 horas
  French:   2 heures
  German:   2 Stunden
  Japanese: 2 時間
  Korean:   2시간
  Chinese:  2小时 / 2 小時

The formatter covers:
  seconds
  minutes
  hours
  days
  weeks

It uses Intl.NumberFormat unit formatting, so pluralization and native wording
are handled automatically for every one of the extension's 30 supported UI
languages:

  English, Thai, Spanish, Portuguese, French, German, Italian, Dutch,
  Russian, Ukrainian, Polish, Turkish, Arabic, Hindi, Indonesian, Malay,
  Vietnamese, Japanese, Korean, Simplified Chinese, Traditional Chinese,
  Filipino, Swedish, Norwegian, Danish, Finnish, Czech, Romanian,
  Hungarian and Greek.

Facebook's own page language remains the first language preference.

The same relative-time formatter is shared by reshare timestamps and comment/
reply timestamps, so time wording stays consistent throughout the modal.

All v1.4.42 Reel swipe/fresh-HTML resolution behavior remains unchanged.
