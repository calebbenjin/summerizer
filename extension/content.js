chrome.runtime.sendMessage({ type: "youtubeOrNot" }, function (response) {
  if (response) {
    // Note: this replaces your existing setTimeout(...) block.
// It keeps your original flow but fixes the two runtime errors
// (mainDiv not defined + querySelector on null).

setTimeout(() => {
  const linkEl = document.createElement('link');
  linkEl.rel = 'stylesheet';
  linkEl.href = 'https://fonts.googleapis.com/icon?family=Material+Icons';
  document.head.appendChild(linkEl);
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
  MainParagraph.style.paddingTop = "4px";

  // Tooltop styles (for buttons with title attributes)
  const tooltipStyles = document.createElement('style');
  tooltipStyles.textContent = `
      [data-tooltip] {
        position: relative;
        z-index: 1;
      }

      /* Default tooltip placement (bottom); JS may flip by setting data-tooltip-pos */
      [data-tooltip]::before {
        content: attr(data-tooltip);
        position: absolute;
        left: 50%;
        top: calc(100% + 10px);
        transform: translateX(-50%);
        padding: 8px 12px;
        background-color: #111827;
        color: #ffffff;
        font-size: 12px;
        font-weight: 600;
        border-radius: 8px;
        opacity: 0;
        visibility: hidden;
        transition: opacity 0.15s ease, visibility 0.15s ease, transform 0.15s ease;
        box-shadow: 0 8px 24px rgba(0,0,0,0.3);
        border: 1px solid #ffffff;
        white-space: nowrap;
        pointer-events: none;
        z-index: 2147483647;
      }

      [data-tooltip]::after {
        content: '';
        position: absolute;
        left: 50%;
        top: calc(100% + 4px);
        transform: translateX(-50%);
        border-width: 0 6px 6px 6px;
        border-style: solid;
        border-color: transparent transparent #ffffff transparent;
        opacity: 0;
        visibility: hidden;
        transition: opacity 0.15s ease, visibility 0.15s ease;
        z-index: 2147483647;
      }

      /* Top variant when space below is insufficient */
      [data-tooltip][data-tooltip-pos="top"]::before {
        bottom: calc(100% + 10px);
        top: auto;
        transform: translateX(-50%);
      }
      [data-tooltip][data-tooltip-pos="top"]::after {
        bottom: calc(100% + 4px);
        top: auto;
        border-width: 6px 6px 0 6px;
        border-color: #ffffff transparent transparent transparent;
      }

      [data-tooltip]:hover::before,
      [data-tooltip]:focus-visible::before,
      [data-tooltip]:hover::after,
      [data-tooltip]:focus-visible::after {
        opacity: 1;
        visibility: visible;
      }
  `;
  document.head.appendChild(tooltipStyles);

  // Create header container
  const headerContainer = document.createElement("div");
  headerContainer.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    width: 100%;
    margin-bottom: 20px;
  `;

  // Left side - tabs container
  const tabsContainer = document.createElement("div");
  tabsContainer.style.cssText = `
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    background-color: #2e2e2e;
    padding: 8px;
    width: fit-content;
    border-radius: 10px;
  `;

  // Right side - actions container
  const actionsContainer = document.createElement("div");
  actionsContainer.style.cssText = `
    display: flex;
    align-items: center;
    gap: 2px;
    backgound-color: #2e2e2e;
  `;

  // Modify the existing structure
  mainDiv.appendChild(headerContainer);
  headerContainer.appendChild(tabsContainer);
  headerContainer.appendChild(actionsContainer);

  mainDiv.appendChild(MainParagraph);

  // hide the original YouTube transcript while we replace it
  contentWrapper.style.display = "none";

  // insert our custom UI after the original wrapper
  // Try to place our UI at the very top of the right sidebar; fallback to after transcript
  const sidebarContainer =
    document.querySelector('#secondary-inner') ||
    document.querySelector('ytd-watch-flexy #secondary-inner') ||
    document.querySelector('#secondary');

  if (sidebarContainer) {
    sidebarContainer.insertAdjacentElement('afterbegin', mainDiv);
  } else {
  contentWrapper.insertAdjacentElement("afterend", mainDiv);
  }

  // styling for mainDiv (you had this already — kept intact)
  mainDiv.style.cssText = `
    padding: 16px;
    border: 1px solid #ffffff10;
    background-color: #1d1d1d;
    font-family: Arial, sans-serif;
    font-size: 17px;
    color: #ffffff;
    border-radius: 20px;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    overflow-x: hidden;
    max-height: 500px;
    min-height: 400px;
    position: sticky;
    top: 0;
    z-index: 2147483647;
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

  const COLORS = {
    tabInactive: '#3a3a3a',
    tabActive: '#4a4a4a',
    tabHover: '#505050',
    iconInactive: '#999999',
    iconActive: '#ffffff',
    actionBgColor: '#3a3a3a',
    actionHoverBgColor: '#4a4a4a'
  };


  // Helper to create a styled tab button
  function createTab(label, id, isActive = false) {
    const btn = document.createElement("button");
    btn.innerHTML = label;
    btn.id = id;
    const tooltipText = tabsSpec.find(t => t.id === id)?.tooltip || '';
    // Remove native tooltip and use custom one
    btn.removeAttribute('title');
    btn.setAttribute('data-tooltip', tooltipText);
    // Keep accessible name without triggering native tooltip
    if (tooltipText) btn.setAttribute('aria-label', tooltipText);
    btn.style.cssText = `
      padding: 4px;
      border: none;
      background-color: ${isActive ? COLORS.tabActive : COLORS.tabInactive};
      font-family: Arial, sans-serif;
      color: ${isActive ? COLORS.iconActive : COLORS.iconInactive};
      border-radius: 10px;
      cursor: pointer;
      margin-left: 2px;
      opacity: 0.95;
      display: flex;
      align-items: center;
      justify-content: center;
      width: 35px;
      height: 35px;
    `;
    
    // Style the Material Icons
    const iconEl = btn.querySelector('.material-icons');
    if (iconEl) {
      iconEl.style.cssText = `
        font-size: 20px;
        line-height: 1;
        color: ${isActive ? COLORS.iconActive : COLORS.iconInactive};
        transition: color 0.2s ease;
      `;
    }
    
    // Add hover effects
    btn.addEventListener('mouseenter', () => {
      if (!isActive) {
        btn.style.backgroundColor = COLORS.tabHover;
        if (iconEl) {
          iconEl.style.color = COLORS.iconActive;
        }
      }
    });

    btn.addEventListener('mouseleave', () => {
      if (!isActive) {
        btn.style.backgroundColor = COLORS.tabInactive;
        if (iconEl) {
          iconEl.style.color = COLORS.iconInactive;
        }
      }
    });
    
    return btn;
}

  // create tabs (Summary, Key Insights, Timestamped, Top Comments, Transcript, Chats)
  const tabsSpec = [
    { label: '<span class="material-icons">lightbulb</span>', id: "insightsTab", tooltip: "Key Insights " },
    { label: '<span class="material-icons">schedule</span>', id: "timestampTab", tooltip: "Key Timestamps" },
    { label: '<span class="material-icons">comment</span>', id: "commentsTab", tooltip: "Top Comments" },
    { label: '<span class="material-icons">description</span>', id: "transcriptTab", tooltip: "Transcript Summary" },
  ];



  // Update your tabsSpec forEach to append to tabsContainer instead of toggleTabs
  tabsSpec.forEach((t, idx) => {
     const btn = createTab(t.label, t.id, idx === 0);
    if (idx === 0) {
        btn.style.marginLeft = "0px";
        activeTab = btn; // Store reference to active tab
    }
    tabsContainer.appendChild(btn); // Changed from toggleTabs to tabsContainer

    // each tab shows a loading placeholder then you can implement its handler
    btn.addEventListener("click", () => {
       // Update active state visuals
        if (activeTab) {
            activeTab.style.backgroundColor = COLORS.tabInactive;
        }
        btn.style.backgroundColor = COLORS.tabActive;
        activeTab = btn;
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


  // Create a reusable style for action buttons
  const actionButtonStyle = `
    border: none;
    background-color: #1d1d1d;
    font-family: Arial, sans-serif;
    color: ${COLORS.iconInactive};
    border-radius: 10px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s ease;
  `;

  // ----------------- Copy button -----------------
  const copyBtn = document.createElement("button");
  copyBtn.innerHTML = '<span class="material-icons">content_copy</span>';
  copyBtn.style.cssText = actionButtonStyle;
  actionsContainer.appendChild(copyBtn);

  // copy currently shown content (MainParagraph) to clipboard
  copyBtn.addEventListener("click", async () => {
  try {
    const textToCopy = MainParagraph.innerText || MainParagraph.textContent || "";
    if (!textToCopy) {
      alert("Nothing to copy.");
      return;
    }
    await navigator.clipboard.writeText(textToCopy);
    // Update to show check icon
    copyBtn.innerHTML = '<span class="material-icons">check</span>';
    setTimeout(() => {
      copyBtn.innerHTML = '<span class="material-icons">content_copy</span>';
      styleIcons(copyBtn);
    }, 1200);
  } catch (err) {
    console.error("Copy failed:", err);
    alert("Copy failed — check clipboard permissions.");
  }
});

  // ----------------- Download dropdown (Text, PDF, DOCX, Markdown) -----------------
  const downloadWrapper = document.createElement("div");
  downloadWrapper.style.position = "relative";
  actionsContainer.appendChild(downloadWrapper);
  // toggleTabs.appendChild(downloadWrapper);

  const downloadBtn = document.createElement("button");
  downloadBtn.innerHTML = '<span class="material-icons">download</span>';
  downloadBtn.style.cssText = actionButtonStyle;
  downloadWrapper.appendChild(downloadBtn);

  const downloadMenu = document.createElement("div");
  downloadMenu.style.cssText = `
    position: absolute;
    top: 34px;
    left: 0;
    background: #1f1f1f;
    color: #e5e7eb;
    border-radius: 12px;
    padding: 10px 8px;
    display: none;
    flex-direction: column;
    min-width: 120px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    border: 1px solid #2f2f2f;
    max-height: 300px;
    overflow-y: auto;
    overscroll-behavior: contain;
  `;

  const sectionTitleStyle = `
    font-size: 12px;
    letter-spacing: 1px;
    color: #9ca3af;
    padding: 8px 12px;
    margin-top: 4px;
    margin-bottom: 4px;
  `;

  const itemStyleBase = `
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    border-radius: 8px;
    cursor: pointer;
    user-select: none;
  `;

  const createMenuItem = (label, materialIconName, onClick) => {
    const item = document.createElement('div');
    item.style.cssText = itemStyleBase;
    const icon = document.createElement('span');
    icon.className = 'material-icons';
    icon.textContent = materialIconName;
    icon.style.cssText = 'font-size:16px; color:#e5e7eb;';
    const text = document.createElement('span');
    text.textContent = label;
    text.style.cssText = 'font-size:14px; color:#e5e7eb;';
    item.appendChild(icon);
    item.appendChild(text);
    item.addEventListener('mouseenter', () => { item.style.background = '#2a2a2a'; });
    item.addEventListener('mouseleave', () => { item.style.background = 'transparent'; });
    item.addEventListener('click', onClick);
    return item;
  };

  const addSectionTitle = (title) => {
    const t = document.createElement('div');
    t.textContent = title;
    t.style.cssText = sectionTitleStyle;
    downloadMenu.appendChild(t);
  };

  const closeMenu = () => { downloadMenu.style.display = 'none'; };

  // COPY section
  addSectionTitle('COPY');
  const copyLink = createMenuItem('Link', 'link', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
    } catch (e) {
      console.error('Copy link failed', e);
      alert('Copy link failed.');
    }
    closeMenu();
  });
  const copyText = createMenuItem('Text', 'text_snippet', async () => {
      const content = MainParagraph.innerText || transcript.join("\n\n") || "";
      if (!content) {
      alert('No text to copy.');
      closeMenu();
        return;
      }
    try {
      await navigator.clipboard.writeText(content);
    } catch (e) {
      console.error('Copy text failed', e);
      alert('Copy text failed.');
    }
    closeMenu();
  });
  downloadMenu.appendChild(copyLink);
  downloadMenu.appendChild(copyText);

  // EXPORT section
  addSectionTitle('EXPORT');
  const exportTxt = createMenuItem('Txt', 'note', () => {
    const content = MainParagraph.innerText || transcript.join("\n\n") || "";
    if (!content) { alert('No content to export.'); closeMenu(); return; }
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'summary.txt'; a.click();
        URL.revokeObjectURL(url);
    closeMenu();
  });
  const exportDoc = createMenuItem('Doc', 'description', () => {
    const content = MainParagraph.innerText || transcript.join("\n\n") || "";
    if (!content) { alert('No content to export.'); closeMenu(); return; }
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><pre style="font-family:Arial, sans-serif; white-space:pre-wrap;">${content.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</pre></body></html>`;
    const blob = new Blob([html], { type: 'application/msword' });
        const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'summary.doc'; a.click();
        URL.revokeObjectURL(url);
    closeMenu();
  });
  const exportPdf = createMenuItem('PDF', 'picture_as_pdf', () => {
    const content = MainParagraph.innerText || transcript.join("\n\n") || "";
    if (!content) { alert('No content to export.'); closeMenu(); return; }
    // Print-to-PDF approach so user can save as PDF without extra libs
    const win = window.open('', '_blank');
    if (!win) { alert('Popup blocked. Allow popups to export PDF.'); closeMenu(); return; }
    win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Export PDF</title></head><body><pre style="white-space:pre-wrap; font-family:Arial, sans-serif; font-size:14px;">${content.replace(/</g,'&lt;').replace(/>/g,'&gt;')}</pre></body></html>`);
    win.document.close();
    win.focus();
    win.print();
    closeMenu();
  });
  const exportMd = createMenuItem('Markdown', 'code', () => {
    const content = MainParagraph.innerText || transcript.join("\n\n") || "";
    if (!content) { alert('No content to export.'); closeMenu(); return; }
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'summary.md'; a.click();
    URL.revokeObjectURL(url);
    closeMenu();
  });
  downloadMenu.appendChild(exportTxt);
  downloadMenu.appendChild(exportDoc);
  downloadMenu.appendChild(exportPdf);
  downloadMenu.appendChild(exportMd);

  // Append the dropdown to mainDiv so we can align to its right edge
  mainDiv.appendChild(downloadMenu);

  downloadBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    // Position relative to mainDiv's right edge, matching the provided spec
    const mainRect = mainDiv.getBoundingClientRect();
    const btnRect = downloadBtn.getBoundingClientRect();
    const menuWidth = Math.min(300, Math.max(120, downloadMenu.offsetWidth || 200));
    downloadMenu.style.left = "auto";
    downloadMenu.style.right = "0px"; // align to mainDiv right edge
    const horizontalPadding = 16;
    const maxWidth = Math.max(180, mainRect.width - horizontalPadding * 2);
    downloadMenu.style.maxWidth = `${maxWidth}px`;
    // Compute vertical flip relative to mainDiv
    const spaceBelow = mainRect.bottom - btnRect.bottom;
    const spaceAbove = btnRect.top - mainRect.top;
    const verticalOffset = 30; // match CSS top default
    if (spaceBelow < 260 && spaceAbove > spaceBelow) {
      downloadMenu.style.top = "auto";
      downloadMenu.style.bottom = `${mainRect.bottom - btnRect.top + 6}px`;
    } else {
      downloadMenu.style.bottom = "auto";
      downloadMenu.style.top = `${btnRect.bottom - mainRect.top + verticalOffset - 30}px`;
    }
    downloadMenu.style.display = downloadMenu.style.display === "flex" ? "none" : "flex";
  });

  document.addEventListener('click', (e) => {
    if (!downloadWrapper.contains(e.target) && !downloadMenu.contains(e.target)) {
      downloadMenu.style.display = 'none';
    }
  });

  // --------------- Settings (language select) ----------------
  const settingsWrapper = document.createElement("div");
  settingsWrapper.style.position = "relative";
  actionsContainer.appendChild(settingsWrapper);

  const settingsBtn = document.createElement("button");
  settingsBtn.innerHTML = '<span class="material-icons">settings</span>';
  settingsBtn.style.cssText = actionButtonStyle;
  settingsWrapper.appendChild(settingsBtn);

  // Styled Settings dropdown (similar to downloadMenu)
  const settingsMenu = document.createElement("div");
  settingsMenu.style.cssText = `
    position: absolute;
    top: 34px;
    left: 0;
    background: #1f1f1f;
    color: #e5e7eb;
    border-radius: 12px;
    padding: 10px 8px;
    display: none;
    flex-direction: column;
    min-width: 200px;
    max-height: 300px;
    overflow-y: auto;
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    border: 1px solid #2f2f2f;
  `;

  const settingsTitle = document.createElement('div');
  settingsTitle.textContent = 'LANGUAGE';
  settingsTitle.style.cssText = `
    font-size: 12px; letter-spacing: 1px; color: #9ca3af; padding: 8px 12px; margin-top: 4px; margin-bottom: 4px;
  `;
  settingsMenu.appendChild(settingsTitle);

  const languages = [
    { code: 'en', label: 'English' },
    { code: 'es', label: 'Spanish' },
    { code: 'fr', label: 'French' },
    { code: 'de', label: 'German' }
  ];

  const makeLangItem = (lang) => {
    const item = document.createElement('div');
    item.style.cssText = `display:flex; align-items:center; justify-content:space-between; gap:12px; padding:10px 12px; border-radius:8px; cursor:pointer;`;
    const name = document.createElement('span');
    name.textContent = lang.label;
    name.style.cssText = 'font-size:14px; color:#e5e7eb;';
    const check = document.createElement('span');
    check.className = 'material-icons';
    check.textContent = 'check';
    check.style.cssText = 'font-size:18px; color:#10b981; visibility:hidden;';
    item.appendChild(name);
    item.appendChild(check);
    item.addEventListener('mouseenter', () => { item.style.background = '#2a2a2a'; });
    item.addEventListener('mouseleave', () => { item.style.background = 'transparent'; });
    item.addEventListener('click', () => {
      localStorage.setItem('preferredLanguage', lang.code);
      Array.from(settingsMenu.querySelectorAll('.material-icons')).forEach(i => { i.style.visibility = 'hidden'; });
      check.style.visibility = 'visible';
      settingsMenu.style.display = 'none';
    });
    return item;
  };

  languages.forEach(l => settingsMenu.appendChild(makeLangItem(l)));

  // Append settings menu to mainDiv to align to its right edge
  mainDiv.appendChild(settingsMenu);

  const positionSettingsMenu = () => {
    const mainRect = mainDiv.getBoundingClientRect();
    const btnRect = settingsBtn.getBoundingClientRect();
    settingsMenu.style.left = 'auto';
    settingsMenu.style.right = '0px';
    const spaceBelow = mainRect.bottom - btnRect.bottom;
    const spaceAbove = btnRect.top - mainRect.top;
    if (spaceBelow < 240 && spaceAbove > spaceBelow) {
      settingsMenu.style.top = 'auto';
      settingsMenu.style.bottom = `${mainRect.bottom - btnRect.top + 6}px`;
    } else {
      settingsMenu.style.bottom = 'auto';
      settingsMenu.style.top = `${btnRect.bottom - mainRect.top + 4}px`;
    }
  };

  // Restore previously selected language
  const savedLang = localStorage.getItem('preferredLanguage');
  if (savedLang) {
    const idx = languages.findIndex(l => l.code === savedLang);
    if (idx >= 0) {
      const chosen = settingsMenu.querySelectorAll('.material-icons')[idx];
      if (chosen) chosen.style.visibility = 'visible';
    }
  }

  settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    positionSettingsMenu();
    settingsMenu.style.display = settingsMenu.style.display === 'flex' ? 'none' : 'flex';
  });

  document.addEventListener('click', (e) => {
    if (!settingsWrapper.contains(e.target) && !settingsMenu.contains(e.target)) {
      settingsMenu.style.display = 'none';
    }
  });


  // ---------------- Profile dropdown ----------------
  const profileWrapper = document.createElement("div");
  profileWrapper.style.position = "relative";
  actionsContainer.appendChild(profileWrapper);

  const profileBtn = document.createElement("img");
  profileBtn.src = "https://www.gravatar.com/avatar/?d=mp";
  profileBtn.style.cssText = "margin-left:8px; width:30px; height:30px; border-radius:50%; cursor:pointer;";
  profileWrapper.appendChild(profileBtn);

  // Profile dropdown styled like other menus, aligned to right edge of mainDiv
  const profileMenu = document.createElement('div');
  profileMenu.style.cssText = `
    position: absolute;
    top: 34px;
    right: 0;
    background: #1f1f1f;
    color: #e5e7eb;
    border-radius: 12px;
    padding: 8px;
    display: none;
    flex-direction: column;
    min-width: 200px;
    max-height: 300px;
    overflow-y: auto;
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    border: 1px solid #2f2f2f;
  `;

  const createProfileItem = (label, { isLink = false, href = '#' } = {}, onClick) => {
    const item = document.createElement(isLink ? 'a' : 'div');
    item.style.cssText = `display:flex; align-items:center; gap:10px; padding:10px 12px; border-radius:8px; cursor:pointer; text-decoration:none; color:#e5e7eb;`;
    item.textContent = label;
    if (isLink) {
      item.href = href;
      item.target = '_blank';
      item.rel = 'noopener noreferrer';
    }
    item.addEventListener('mouseenter', () => { item.style.background = '#2a2a2a'; });
    item.addEventListener('mouseleave', () => { item.style.background = 'transparent'; });
    if (onClick) item.addEventListener('click', onClick);
    return item;
  };

  const menuTitle = document.createElement('div');
  menuTitle.textContent = 'ACCOUNT';
  menuTitle.style.cssText = 'font-size:12px; letter-spacing:1px; color:#9ca3af; padding:8px 12px; margin:4px 0;';
  profileMenu.appendChild(menuTitle);

  profileMenu.appendChild(createProfileItem('My plans', { isLink: true, href: 'https://example.com/plans' }));
  profileMenu.appendChild(createProfileItem('Contact us', { isLink: true, href: 'https://example.com/support' }));
  profileMenu.appendChild(createProfileItem('Log out', {}, () => {
    // Placeholder logout action; replace with real auth logout if available
    try {
      // e.g., chrome.storage.clear or token removal can go here
      alert('Logged out.');
    } catch (e) {
      console.error('Logout failed', e);
    }
    profileMenu.style.display = 'none';
  }));

  // Append to mainDiv so it aligns to its right edge and flips if needed
  mainDiv.appendChild(profileMenu);

  const positionProfileMenu = () => {
    const mainRect = mainDiv.getBoundingClientRect();
    const btnRect = profileBtn.getBoundingClientRect();
    profileMenu.style.left = 'auto';
    profileMenu.style.right = '0px';
    const spaceBelow = mainRect.bottom - btnRect.bottom;
    const spaceAbove = btnRect.top - mainRect.top;
    if (spaceBelow < 240 && spaceAbove > spaceBelow) {
      profileMenu.style.top = 'auto';
      profileMenu.style.bottom = `${mainRect.bottom - btnRect.top + 6}px`;
    } else {
      profileMenu.style.bottom = 'auto';
      profileMenu.style.top = `${btnRect.bottom - mainRect.top + 4}px`;
    }
  };

  profileBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    positionProfileMenu();
    profileMenu.style.display = profileMenu.style.display === 'flex' ? 'none' : 'flex';
  });

  document.addEventListener('click', (e) => {
    if (!profileWrapper.contains(e.target) && !profileMenu.contains(e.target)) {
      profileMenu.style.display = 'none';
    }
  });

  // ---------------- Ask input area (kept from your version) ----------------
  const inputWrapper = document.createElement("div");
  inputWrapper.style.display = "flex";
  inputWrapper.style.marginTop = "auto"; // push to bottom
  inputWrapper.style.gap = "8px";
  inputWrapper.style.position = "sticky";
  inputWrapper.style.bottom = "0";
  inputWrapper.style.background = "#1d1d1d";
  inputWrapper.style.paddingTop = "12px";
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


  // Update the icon styling function
  const styleIcons = (button) => {
    const iconEl = button.querySelector('.material-icons');
    if (iconEl) {
      iconEl.style.cssText = `
        font-size: 20px;
        line-height: 1;
        color: ${COLORS.iconInactive};
        transition: color 0.2s ease;
      `;
    }
  };

  // Smart tooltip flipping: decide top/bottom based on viewport space
  const attachSmartTooltip = (el) => {
    if (!el || !el.getAttribute('data-tooltip')) return;
    const setPosition = () => {
      el.removeAttribute('data-tooltip-pos');
      const rect = el.getBoundingClientRect();
      const tooltipHeight = 36; // approx box height
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      if (spaceBelow < tooltipHeight && spaceAbove > spaceBelow) {
        el.setAttribute('data-tooltip-pos', 'top');
      }
    };
    el.addEventListener('mouseenter', setPosition);
    el.addEventListener('focus', setPosition, true);
    window.addEventListener('resize', setPosition);
    window.addEventListener('scroll', setPosition, true);
  };

  // Add hover effects to action buttons
  const addActionButtonHoverEffects = (button) => {
    button.addEventListener('mouseenter', () => {
      const iconEl = button.querySelector('.material-icons');
      if (iconEl) {
        iconEl.style.color = COLORS.iconActive;
      }
    });

    button.addEventListener('mouseleave', () => {
      const iconEl = button.querySelector('.material-icons');
      if (iconEl) {
        iconEl.style.color = COLORS.iconInactive;
      }
    });
  };

  // Apply styling and hover effects to all action buttons
  [copyBtn, downloadBtn, settingsBtn].forEach(button => {
    styleIcons(button);
    addActionButtonHoverEffects(button);
    attachSmartTooltip(button);
  });

  // end of setTimeout
}, 3000);


  } else {
    console.log("This is not a youtube video page");
  }
});


