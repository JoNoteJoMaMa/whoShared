Facebook Visible Reshares v1.4.28

FACEBOOK-LANGUAGE LOCALIZATION FIX

Problem:
The extension previously used:
  navigator.languages
  navigator.language

before anything else.

Facebook's own UI language can be different from the browser/DevTools locale.
For example:
  navigator.language = mr-IN
  Facebook interface = Thai

That caused FBVR to fall back to English even though Facebook itself was Thai.

Fix:
The extension now chooses language in this order:

1. document.documentElement.lang
   -> Facebook's current UI/site language
2. navigator.languages
3. navigator.language
4. English fallback

The locale is also resolved dynamically whenever translated UI text is needed,
instead of being cached once when the extension first loads.

So when Facebook is Thai:
  <html lang="th">
FBVR uses Thai, regardless of navigator.language being mr-IN or another locale.

If Facebook's language changes during an SPA session, newly rendered FBVR UI
will follow the new Facebook language without requiring the extension locale
to be restarted.

All v1.4.27 reaction fixes and v1.4.26 Reel/theme/refresh behavior remain.
