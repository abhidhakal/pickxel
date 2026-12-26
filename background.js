// The popup closes while picking. Bring it back once a color is picked.
// If the browser refuses, the message on the page still shows the color.
chrome.runtime.onMessage.addListener(message => {
  if (message === 'picked') chrome.action.openPopup().catch(() => {});
});
