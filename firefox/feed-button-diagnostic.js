// In Firefox Inspector, select the affected Share icon or its wrapper.
// Run this in the developer console BEFORE hovering the post timestamp.
// Copies layout diagnostics only: no post text, account IDs, or URLs.
(() => {
  const selected = $0;
  const markerSelector = '[data-ad-rendering-role="share_button"]';
  const actionSelector = '.fbvr-inline-button, .fbvr-action-clean, .fbvr-action-clone';
  let scope = selected;
  let marker = null;
  for (let i = 0; scope && i < 5; i++, scope = scope.parentElement) {
    marker = scope.matches?.(markerSelector) ? scope : scope.querySelector?.(markerSelector);
    if (marker) break;
  }
  if (!marker) throw new Error('Select the affected Share icon in Inspector first.');
  const describe = el => {
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return {
      tag: el.tagName, role: el.getAttribute('role'),
      pagelet: el.getAttribute('data-pagelet'),
      renderingRole: el.getAttribute('data-ad-rendering-role'),
      extensionClasses: [...el.classList].filter(name => name.startsWith('fbvr-')),
      rect: {x: rect.x, y: rect.y, width: rect.width, height: rect.height},
      display: style.display, visibility: style.visibility, opacity: style.opacity,
      overflow: style.overflow, position: style.position,
      flexDirection: style.flexDirection, contentVisibility: style.contentVisibility
    };
  };
  const ancestors = [];
  for (let el = marker, depth = 0; el && depth < 32; el = el.parentElement, depth++) {
    ancestors.push({depth, ...describe(el),
      linkTypes: [...el.querySelectorAll('a[href]')].reduce((counts, a) => {
        const href = a.getAttribute('href') || '';
        const type = /comment_id=|reply_comment_id=/.test(href) ? 'comment' :
          /story_fbid=|\/(posts|permalink)\//.test(href) ? 'post' :
          /\/(photo|video|watch|reel)/.test(href) ? 'media' :
          /[?&]__cft__|[?&]__tn__|#\?/.test(href) ? 'tracking' : 'other';
        counts[type] = (counts[type] || 0) + 1;
        return counts;
      }, {}),
      nativeShareCount: el.querySelectorAll(markerSelector).length,
      actions: [...el.querySelectorAll(actionSelector)].slice(0, 12).map(action => ({
        ...describe(action), parent: describe(action.parentElement),
        parentContainsMarker: action.parentElement.contains(marker)
      }))
    });
    if (el.matches('body, [role="feed"], [role="main"]')) break;
  }
  const report = JSON.stringify({handled: marker.getAttribute('data-fbvr-handled'),
    resolution: marker.getAttribute('data-fbvr-resolution'),
    resolutionError: marker.getAttribute('data-fbvr-resolution-error'),
    documentHidden: document.hidden, ancestors}, null, 2);
  console.log(report);
  if (typeof copy === 'function') copy(report);
  return 'Diagnostic printed and copied if the console copy helper is available.';
})();
