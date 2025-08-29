chrome.runtime.sendMessage({ type: "youtubeOrNot" }, function (response) {
  if (response) {
    // Note: this replaces your existing setTimeout(...) block.
// It keeps your original flow but fixes the two runtime errors
// (mainDiv not defined + querySelector on null).

setTimeout(() => {
  // 1) Ensure the contentWrapper exists (where the transcript is placed)
  const contentWrapper = document.querySelector(
    'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]'
  );
  if (!contentWrapper) {
    console.warn("Transcript contentWrapper not found — aborting injection.");
    return; // nothing to do if the transcript area is missing
  }

  // 2) Try to find the inner #content element inside the wrapper.
  //    Guard against null to avoid "Cannot read properties of null" errors.
  const contentWrap = contentWrapper.querySelector("#content");
  if (!contentWrap) {
    console.warn("contentWrap (#content) not found inside contentWrapper — aborting.");
    return; // bail out safely
  }

  /***** FIX: declare mainDiv *before* any usage to avoid ReferenceError *****/
  // create main container for our injected UI (declared now)
  const mainDiv = document.createElement("div");

  // create other elements we will use
  const MainParagraph = document.createElement("div");
  MainParagraph.style.paddingTop = "20px";

  const toggleTabs = document.createElement("div");

  // set the basic layout for mainDiv and toggleTabs
  mainDiv.style.display = "flex";
  mainDiv.style.flexDirection = "column";

  toggleTabs.style.display = "flex";
  toggleTabs.style.flexDirection = "row";
  toggleTabs.style.width = "100%";
  toggleTabs.style.marginBottom = "10px";

  // assemble the mainDiv structure
  mainDiv.appendChild(toggleTabs);
  mainDiv.appendChild(MainParagraph);

  // hide the original YouTube transcript while we replace it
  contentWrapper.style.display = "none";

  // insert our custom UI after the original wrapper
  contentWrapper.insertAdjacentElement("afterend", mainDiv);

  // styling for mainDiv (you had this already — kept intact)
  mainDiv.style.cssText = `
    padding: 20px;
    border: 1px solid #ffffff10;
    background-color: #1d1d1d;
    font-family: Arial, sans-serif;
    font-size: 17px;
    color: #ffffff;
    border-radius: 20px;
    overflow-y: auto;
    max-height: 500px;
  `;
  mainDiv.classList.add("mainDiv");

  // transcript array to hold extracted text
  const transcript = [];

  /***** SAFELY extract transcript nodes (guarding nulls) *****/
  // find the transcript renderer inside the contentWrap
  const transcriptRenderer = contentWrap.querySelector("ytd-transcript-renderer");
  if (transcriptRenderer) {
    // find segments container
    const segmentsContainer = transcriptRenderer.querySelector("#segments-container");
    if (segmentsContainer) {
      // collect all text nodes (if any)
      const segmentNodes = segmentsContainer.querySelectorAll("yt-formatted-string");
      if (segmentNodes && segmentNodes.length > 0) {
        segmentNodes.forEach((node) => {
          // prefer textContent to avoid HTML markup, but fall back to innerHTML if needed
          const txt = (node.textContent || node.innerText || node.innerHTML || "").trim();
          if (txt) transcript.push(txt);
        });
      } else {
        console.warn("No transcript segments found (segmentNodes empty).");
      }
    } else {
      console.warn("#segments-container not found inside transcriptRenderer.");
    }
  } else {
    console.warn("ytd-transcript-renderer not found inside contentWrap — transcript extraction skipped.");
  }

  // --------------- Build Tabs & Controls (keeps your initial design) ---------------
  // Helper to create a styled tab button
  function createTab(label, id) {
    const btn = document.createElement("button");
    btn.innerHTML = label;
    btn.id = id;
    btn.style.cssText = `
      padding: 6px 12px;
      border: 1px solid #00000010;
      background-color: #ffffff;
      font-family: Arial, sans-serif;
      font-size: 15px;
      color: #000000;
      border-radius: 20px;
      cursor: pointer;
      margin-left: 8px;
      opacity: 0.95;
    `;
    return btn;
  }

  // create tabs (Summary, Key Insights, Timestamped, Top Comments, Transcript, Chats)
  const tabsSpec = [
    { label: "Summary", id: "summaryTab" },
    { label: "Key Insights", id: "insightsTab" },
    { label: "Timestamped", id: "timestampTab" },
    { label: "Top Comments", id: "commentsTab" },
    { label: "Transcript", id: "transcriptTab" },
    { label: "Chats", id: "chatsTab" },
  ];

  tabsSpec.forEach((t, idx) => {
    const btn = createTab(t.label, t.id);
    // make the first tab visually primary (no left margin)
    if (idx === 0) btn.style.marginLeft = "0px";
    toggleTabs.appendChild(btn);

    // each tab shows a loading placeholder then you can implement its handler
    btn.addEventListener("click", () => {
      MainParagraph.innerHTML = `<p style="color:white">Loading ${t.label}...</p>`;
      // Example: if Transcript tab clicked, show raw transcript
      if (t.id === "transcriptTab") {
        if (transcript.length) {
          MainParagraph.innerHTML = `<div style="white-space:pre-wrap; color:#ddd">${transcript.join("\n\n")}</div>`;
        } else {
          MainParagraph.innerHTML = `<div style="color:#f2a">Transcript not available.</div>`;
        }
      }
      // TODO: implement real handlers for other tabs (call AI, fetch comments, etc.)
    });
  });

  // ----------------- Copy button -----------------
  const copyBtn = document.createElement("button");
  copyBtn.innerText = "Copy";
  copyBtn.style.cssText = `
    padding: 6px 12px;
    margin-left: 8px;
    border: 1px solid #00000010;
    background-color: #ffffff;
    font-family: Arial, sans-serif;
    font-size: 15px;
    color: #000000;
    border-radius: 20px;
    cursor: pointer;
  `;
  toggleTabs.appendChild(copyBtn);

  // copy currently shown content (MainParagraph) to clipboard
  copyBtn.addEventListener("click", async () => {
    try {
      const textToCopy = MainParagraph.innerText || MainParagraph.textContent || "";
      if (!textToCopy) {
        alert("Nothing to copy.");
        return;
      }
      await navigator.clipboard.writeText(textToCopy);
      // small user feedback
      copyBtn.innerText = "Copied ✓";
      setTimeout(() => (copyBtn.innerText = "Copy"), 1200);
    } catch (err) {
      console.error("Copy failed:", err);
      alert("Copy failed — check clipboard permissions.");
    }
  });

  // ----------------- Download dropdown (Text, PDF, DOCX, Markdown) -----------------
  const downloadWrapper = document.createElement("div");
  downloadWrapper.style.position = "relative";
  toggleTabs.appendChild(downloadWrapper);

  const downloadBtn = document.createElement("button");
  downloadBtn.innerText = "Download ▼";
  downloadBtn.style.cssText = `
    padding: 6px 12px;
    margin-left: 8px;
    border: 1px solid #00000010;
    background-color: #ffffff;
    font-family: Arial, sans-serif;
    font-size: 15px;
    color: #000000;
    border-radius: 20px;
    cursor: pointer;
  `;
  downloadWrapper.appendChild(downloadBtn);

  const downloadMenu = document.createElement("div");
  downloadMenu.style.cssText = `
    position: absolute;
    top: 36px;
    left: 0;
    background: #fff;
    color: #000;
    border-radius: 6px;
    padding: 6px;
    display: none;
    flex-direction: column;
    min-width: 120px;
    box-shadow: 0 6px 16px rgba(0,0,0,0.2);
    z-index: 9999;
  `;

  ["Text", "PDF", "DOCX", "Markdown"].forEach((format) => {
    const opt = document.createElement("div");
    opt.innerText = format;
    opt.style.cssText = "padding:6px; cursor:pointer; border-radius:4px;";
    opt.addEventListener("click", () => {
      const content = MainParagraph.innerText || transcript.join("\n\n") || "";
      if (!content) {
        alert("No content to download.");
        downloadMenu.style.display = "none";
        return;
      }

      // Minimal implementations:
      if (format === "Text") {
        const blob = new Blob([content], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "summary.txt";
        a.click();
        URL.revokeObjectURL(url);
      } else if (format === "Markdown") {
        const md = content; // TODO: convert HTML to markdown if needed
        const blob = new Blob([md], { type: "text/markdown" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "summary.md";
        a.click();
        URL.revokeObjectURL(url);
      } else if (format === "PDF") {
        alert("PDF download: not implemented in this snippet (requires a library like jsPDF).");
        // Integrate jsPDF or server-side conversion in a production build.
      } else if (format === "DOCX") {
        alert("DOCX download: not implemented here (requires a library).");
      }

      downloadMenu.style.display = "none";
    });
    downloadMenu.appendChild(opt);
  });

  downloadWrapper.appendChild(downloadMenu);

  downloadBtn.addEventListener("click", () => {
    downloadMenu.style.display = downloadMenu.style.display === "flex" ? "none" : "flex";
  });

  // --------------- Settings (language select) ----------------
  const settingsWrapper = document.createElement("div");
  settingsWrapper.style.position = "relative";
  toggleTabs.appendChild(settingsWrapper);

  const settingsBtn = document.createElement("button");
  settingsBtn.innerText = "⚙️";
  settingsBtn.style.cssText = `
    margin-left: 8px;
    padding: 6px 10px;
    background: #fff;
    border: none;
    border-radius: 8px;
    cursor: pointer;
  `;
  settingsWrapper.appendChild(settingsBtn);

  const settingsMenu = document.createElement("div");
  settingsMenu.style.cssText = `
    position: absolute;
    top: 36px;
    left: 0;
    background: #fff;
    color: #000;
    border-radius: 6px;
    padding: 8px;
    display: none;
    z-index: 9999;
  `;
  const langLabel = document.createElement("div");
  langLabel.innerText = "Language";
  langLabel.style.marginBottom = "6px";
  settingsMenu.appendChild(langLabel);

  const langSelect = document.createElement("select");
  ["en", "es", "fr", "de"].forEach((code) => {
    const opt = document.createElement("option");
    opt.value = code;
    opt.innerText = code.toUpperCase();
    langSelect.appendChild(opt);
  });
  settingsMenu.appendChild(langSelect);
  settingsWrapper.appendChild(settingsMenu);

  settingsBtn.addEventListener("click", () => {
    settingsMenu.style.display = settingsMenu.style.display === "flex" ? "none" : "flex";
  });

  // ---------------- Profile dropdown ----------------
  const profileWrapper = document.createElement("div");
  profileWrapper.style.position = "relative";
  toggleTabs.appendChild(profileWrapper);

  const profileBtn = document.createElement("img");
  profileBtn.src = "https://www.gravatar.com/avatar/?d=mp";
  profileBtn.style.cssText = "margin-left:8px; width:30px; height:30px; border-radius:50%; cursor:pointer;";
  profileWrapper.appendChild(profileBtn);

  const profileMenu = document.createElement("div");
  profileMenu.style.cssText = `
    position:absolute; top:36px; right:0; background:#fff; color:#000; border-radius:6px; padding:8px; display:none; z-index:9999;
  `;
  ["My Plans", "Support", "Logout"].forEach((label) => {
    const opt = document.createElement("div");
    opt.innerText = label;
    opt.style.cssText = "padding:6px; cursor:pointer;";
    opt.addEventListener("click", () => {
      alert(`${label} clicked — implement action.`);
      profileMenu.style.display = "none";
    });
    profileMenu.appendChild(opt);
  });
  profileWrapper.appendChild(profileMenu);

  profileBtn.addEventListener("click", () => {
    profileMenu.style.display = profileMenu.style.display === "flex" ? "none" : "flex";
  });

  // ---------------- Ask input area (kept from your version) ----------------
  const inputWrapper = document.createElement("div");
  inputWrapper.style.display = "flex";
  inputWrapper.style.marginTop = "14px";
  inputWrapper.style.gap = "8px";
  mainDiv.appendChild(inputWrapper);

  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "Ask a Question";
  input.style.cssText = `
    border-radius: 20px;
    width: 80%;
    border: 1px solid #ffffff10;
    background-color: #1d1d1d;
    color: #ffffff;
    padding: 10px;
    outline: none;
    font-size: 15px;
  `;
  inputWrapper.appendChild(input);

  const askBtn = document.createElement("button");
  askBtn.innerText = "Ask";
  askBtn.style.cssText = `
    padding: 6px 12px; border-radius: 20px; border: 1px solid #00000010; background:#fff; cursor:pointer;
  `;
  askBtn.addEventListener("click", () => {
    const question = input.value.trim();
    if (!question) {
      alert("Type a question first.");
      return;
    }
    // TODO: send `question` + `transcript` to background.js for AI answer
    MainParagraph.innerHTML = `<div style="color:#ddd">Asking: ${question} (not implemented)</div>`;
  });
  inputWrapper.appendChild(askBtn);

  // Add an initial placeholder message
  MainParagraph.innerHTML = `<div style="color:#ddd">Ready. Select a tab to start (e.g., Transcript or Summary).</div>`;

  // end of setTimeout
}, 3000);


  } else {
    console.log("This is not a youtube video page");
  }
});


