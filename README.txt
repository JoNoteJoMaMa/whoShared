<h1>Who Shared?</h1>

<p>
  A browser extension that restores an easy way to see
  <strong>who shared a Facebook post or Reel</strong>,
  when that information is available to the currently signed-in Facebook account.
</p>

<p>
  The extension adds a small <strong>Who Shared This?</strong> button directly to
  Facebook posts and Reels and opens a Facebook-style modal showing visible
  reshares, reactions, comments, replies, group destinations, and related information.
</p>

<h2>✨ Features</h2>

<ul>
  <li>Adds a <strong>Who Shared This?</strong> button to normal Facebook posts</li>
  <li>Adds a matching button to Facebook Reels</li>
  <li>Shows visible reshares in a Facebook-style modal</li>
  <li>Supports public and private group share destinations when Facebook exposes them</li>
  <li>Shows post reactions</li>
  <li>Shows comment reactions</li>
  <li>Shows comments and nested replies</li>
  <li>Reaction hover information</li>
  <li>Clickable usernames, profiles, groups, and post timestamps</li>
  <li>Infinite loading for additional visible shares</li>
  <li>Refresh button that reloads data without closing the modal</li>
  <li>Supports Facebook light mode and dark mode</li>
  <li>Automatically matches Facebook's current interface language</li>
  <li>Excludes Messenger surfaces</li>
</ul>

<blockquote>
  <strong>Privacy notice:</strong><br>
  Some posts may not appear due to their privacy settings.
</blockquote>

<h2>🔒 Privacy</h2>

<p>
  <strong>Who Shared?</strong> does not provide access to private posts
  that the current Facebook account cannot already view.
</p>

<p>
  The extension only displays information returned by Facebook for the currently
  signed-in user.
</p>

<p>
  Some shared posts may therefore not appear because of their privacy or audience settings.
</p>

<p>
  <strong>The extension does not send Facebook data to external developer servers.</strong>
</p>

<p>
  See the
  <a href="./PRIVACY.md">Privacy Policy</a>
  for more information.
</p>

<h2>🌍 Supported Languages</h2>

<p>The extension currently includes translations for:</p>

<ul>
  <li>English</li>
  <li>Thai</li>
  <li>Spanish</li>
  <li>Portuguese</li>
  <li>French</li>
  <li>German</li>
  <li>Italian</li>
  <li>Dutch</li>
  <li>Russian</li>
  <li>Ukrainian</li>
  <li>Polish</li>
  <li>Turkish</li>
  <li>Arabic</li>
  <li>Hindi</li>
  <li>Indonesian</li>
  <li>Malay</li>
  <li>Vietnamese</li>
  <li>Japanese</li>
  <li>Korean</li>
  <li>Simplified Chinese</li>
  <li>Traditional Chinese</li>
  <li>Filipino</li>
  <li>Swedish</li>
  <li>Norwegian</li>
  <li>Danish</li>
  <li>Finnish</li>
  <li>Czech</li>
  <li>Romanian</li>
  <li>Hungarian</li>
  <li>Greek</li>
</ul>

<p>
  The extension follows <strong>Facebook's own interface language first</strong>.
</p>

<p>Language detection order:</p>

<ol>
  <li>Facebook's current page language: <code>document.documentElement.lang</code></li>
  <li>Browser preferred languages: <code>navigator.languages</code></li>
  <li>Browser language: <code>navigator.language</code></li>
  <li>English fallback</li>
</ol>

<p>
  This means that if Facebook is set to Thai while the browser itself uses another
  language, the extension will still use Thai.
</p>

<h2>📦 Installation</h2>

<h3>Chrome</h3>

<ol>
  <li>Download or clone this repository.</li>
  <li>Extract the extension folder if necessary.</li>
  <li>Open <code>chrome://extensions</code></li>
  <li>Enable <strong>Developer mode</strong>.</li>
  <li>Click <strong>Load unpacked</strong>.</li>
  <li>Select the <code>chrome</code> folder.</li>
  <li>Open Facebook and refresh the page.</li>
</ol>

<h3>Firefox</h3>

<ol>
  <li>Download or clone this repository.</li>
  <li>Open <code>about:debugging#/runtime/this-firefox</code></li>
  <li>Click <strong>Load Temporary Add-on</strong>.</li>
  <li>Select <code>firefox/manifest.json</code>.</li>
  <li>Open Facebook and refresh the page.</li>
</ol>

<h3>Microsoft Edge</h3>

<ol>
  <li>Download or clone this repository.</li>
  <li>Extract the extension folder if necessary.</li>
  <li>Open <code>edge://extensions</code></li>
  <li>Enable <strong>Developer mode</strong>.</li>
  <li>Click <strong>Load unpacked</strong>.</li>
  <li>Select the <code>chrome</code> folder.</li>
  <li>Open Facebook and refresh the page.</li>
</ol>

<h2>👥 How to Use</h2>

<h3>Facebook Posts</h3>

<p>
  Open Facebook normally.
</p>

<p>
  A small <strong>people icon</strong> will appear next to Facebook's post action buttons.
</p>

<p>
  Click it to open the <strong>People who shared this</strong> window.
</p>

<h3>Facebook Reels</h3>

<p>
  Open a Facebook Reel.
</p>

<p>
  The extension adds a <strong>Sharers</strong> action underneath Facebook's
  native Share button in the right-side Reel controls.
</p>

<p>
  Click it to view visible reshares for that Reel.
</p>

<h2>⚙️ How It Works</h2>

<p>
  <strong>Who Shared?</strong> runs locally inside the browser.
</p>

<p>
  The extension detects the currently displayed Facebook post or Reel and
  requests reshare information directly from Facebook using the currently
  signed-in Facebook session.
</p>

<p>The basic flow is:</p>

<pre>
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
</pre>

<p>
  The extension does not run its own GraphQL server.
</p>

<p>
  Executable JavaScript is packaged with the extension and is not downloaded
  from a remote server.
</p>

<h2>⚠️ Limitations</h2>

<p>
  Facebook controls which reshares are returned.
</p>

<ul>
  <li>Private shares may not appear</li>
  <li>Friends-only shares may not appear</li>
  <li>Private group shares may only appear when the current account has permission to view them</li>
  <li>Deleted or unavailable posts cannot be displayed</li>
  <li>Facebook may change its internal website structure or GraphQL operations at any time</li>
</ul>

<p>
  Because Facebook frequently updates its website, extension updates may
  occasionally be required.
</p>

<h2>📌 Current Version</h2>

<h3>v1.4.59</h3>

<ul>
  <li>Renamed the extension to <strong>Who Shared?</strong></li>
  <li>Chrome / Edge build is in <code>chrome/</code>, Firefox build is in <code>firefox/</code></li>
</ul>

<h2>📝 Previous Improvements</h2>

<h3>v1.4.28</h3>

<h4>Facebook Language Detection Fix</h4>

<p>
  Previously, the extension prioritized the browser language:
</p>

<pre>
navigator.languages
navigator.language
</pre>

<p>
  This could cause the extension to use English even when Facebook itself was
  configured to another language.
</p>

<p>For example:</p>

<pre>
Browser locale: mr-IN
Facebook interface: Thai
</pre>

<p>The extension now prioritizes Facebook's own interface language:</p>

<pre>
document.documentElement.lang
        ↓
navigator.languages
        ↓
navigator.language
        ↓
English fallback
</pre>

<p>
  The language is also resolved dynamically so newly rendered extension UI can
  follow changes to Facebook's interface language during the same session.
</p>

<h3>v1.4.27</h3>

<ul>
  <li>Fixed the Love reaction icon color in light mode</li>
</ul>

<h3>v1.4.26</h3>

<ul>
  <li>Improved light/dark theme matching</li>
  <li>Improved Reel action alignment</li>
  <li>Refresh now reloads data inside the existing modal instead of closing and reopening it</li>
</ul>

<h3>v1.4.25</h3>

<ul>
  <li>Added reliable Facebook Reel Share button detection</li>
</ul>

<h3>v1.4.22</h3>

<ul>
  <li>Added a permanent privacy notice to the modal</li>
</ul>

<h3>v1.4.21</h3>

<ul>
  <li>Added group destination display</li>
  <li>Added multilingual interface support</li>
</ul>

<h2>ℹ️ Disclaimer</h2>

<p>
  <strong>Who Shared?</strong> is an independent browser extension
  and is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc.
  or Facebook.
</p>

<p>
  Facebook and related names and trademarks belong to their respective owners.
</p>
