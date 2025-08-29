chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (message.type === "youtubeOrNot") {
    chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
      const currentTab = tabs[0];
      function isYouTubeVideo(url) {
        return url.includes("youtube.com") && url.includes("/watch");
      }

      const isYouTube = isYouTubeVideo(currentTab.url);
      sendResponse(isYouTube); // Send the result back to the content script
    });

    // Return true to indicate that sendResponse will be used asynchronously
    return true;
  }
});