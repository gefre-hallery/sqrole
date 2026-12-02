const SUPABASE_URL = "https://xvpjzvtuprlkayjtelqa.supabase.co";
const SUPABASE_KEY = "sb_publishable_45PC2hq64KW5znROnP4FFw_Fx7IOyhZ";
const STORAGE_BUCKET = "videos";
const LOCAL_CACHE_KEY = "learning_scroll_supabase_cache_v1";

const DEFAULT_CATEGORIES = ["All", "Tech", "Psychology", "History", "Business"];

const sbClient =
  window.supabase && typeof window.supabase.createClient === "function"
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

let state = loadCachedState();
let activeCategory = "All";
let activeTab = "stream";
let autoScrollEnabled = false;
let searchQuery = "";
let isGlobalMuted = false;

const streamView = document.getElementById("streamView");
const savedView = document.getElementById("savedView");
const savedList = document.getElementById("savedList");
const savedCount = document.getElementById("savedCount");
const savedSearchInput = document.getElementById("savedSearchInput");
const savedFilterLabel = document.getElementById("savedFilterLabel");
const categoryBar = document.getElementById("categoryBar");
const addCategoryBtn = document.getElementById("addCategoryBtn");
const tabStream = document.getElementById("tabStream");
const tabSaved = document.getElementById("tabSaved");
const autoScrollBtn = document.getElementById("autoScrollBtn");
const openAddModalBtn = document.getElementById("openAddModalBtn");
const addVideoModal = document.getElementById("addVideoModal");
const closeAddModalBtn = document.getElementById("closeAddModalBtn");
const cancelAddModalBtn = document.getElementById("cancelAddModalBtn");
const addVideoForm = document.getElementById("addVideoForm");
const videoTitleInput = document.getElementById("videoTitleInput");
const videoCategorySelect = document.getElementById("videoCategorySelect");
const videoUrlInput = document.getElementById("videoUrlInput");
const videoFileInput = document.getElementById("videoFileInput");
const fileUploadLabel = document.getElementById("fileUploadLabel");
const videoTakeawayInput = document.getElementById("videoTakeawayInput");
const formErrorText = document.getElementById("formErrorText");
const submitVideoBtn = document.getElementById("submitVideoBtn");

function normalizeCategories(cats, videos = []) {
  const merged = ["All"];
  const sourceCats = Array.isArray(cats) ? cats : [];

  [...DEFAULT_CATEGORIES, ...sourceCats, ...videos.map((v) => v.category)].forEach((cat) => {
    if (!cat || typeof cat !== "string") return;
    const trimmed = cat.trim();
    if (!trimmed) return;
    const exists = merged.some((c) => c.toLowerCase() === trimmed.toLowerCase());
    if (!exists) {
      merged.push(trimmed);
    }
  });

  return merged;
}

function loadCachedState() {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) {
      return { categories: [...DEFAULT_CATEGORIES], videos: [] };
    }
    const parsed = JSON.parse(raw);
    const videos = Array.isArray(parsed.videos) ? parsed.videos : [];
    const categories = normalizeCategories(parsed.categories, videos);
    return { categories, videos };
  } catch {
    return { categories: [...DEFAULT_CATEGORIES], videos: [] };
  }
}

function saveCachedState() {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
  updateSavedCount();
}

function mapRowToVideo(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category || "Tech",
    sourceType: row.source_type || "direct",
    url: row.url || "",
    embedUrl: row.embed_url || row.url || "",
    fileName: row.file_name || "",
    takeaway: row.takeaway || "",
    saved: Boolean(row.saved),
    createdAt: row.created_at || "",
  };
}

function mapVideoToRow(video) {
  return {
    id: video.id,
    title: video.title,
    category: video.category,
    source_type: video.sourceType || "direct",
    url: video.url || "",
    embed_url: video.embedUrl || video.url || "",
    file_name: video.fileName || "",
    takeaway: video.takeaway || "",
    saved: Boolean(video.saved),
  };
}

async function syncFromSupabase() {
  if (!sbClient) return;

  try {
    const { data, error } = await sbClient
      .from("videos")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Supabase load error:", error.message);
      return;
    }

    const videos = Array.isArray(data) ? data.map(mapRowToVideo) : [];
    state.videos = videos;
    state.categories = normalizeCategories(state.categories, videos);
    saveCachedState();
    renderCategories();
    updateSavedCount();

    if (activeTab === "stream") {
      renderStream();
    } else {
      renderSaved();
    }
  } catch (err) {
    console.error("Sync error:", err);
  }
}

async function upsertVideoRow(video) {
  saveCachedState();
  if (!sbClient) return;

  const row = mapVideoToRow(video);
  const { error } = await sbClient.from("videos").upsert(row, { onConflict: "id" });
  if (error) {
    console.error("Supabase upsert error:", error.message);
  }
}

function extractStoragePathFromUrl(url) {
  if (!url || typeof url !== "string") return null;
  const marker = `/storage/v1/object/public/${STORAGE_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length).split("?")[0]);
}

async function deleteVideoEverywhere(video) {
  const previousVideos = [...state.videos];
  state.videos = state.videos.filter((v) => v.id !== video.id);
  saveCachedState();

  if (!sbClient) return;

  const storagePath = extractStoragePathFromUrl(video.url);
  if (storagePath) {
    const { error: storageError } = await sbClient.storage
      .from(STORAGE_BUCKET)
      .remove([storagePath]);
    if (storageError) {
      console.error("Storage delete warning:", storageError.message);
    }
  }

  const { data: deletedRows, error: dbError } = await sbClient
    .from("videos")
    .delete()
    .eq("id", video.id)
    .select();

  if (dbError) {
    console.error("Supabase delete error:", dbError.message);
    state.videos = previousVideos;
    saveCachedState();
    alert(`ბაზიდან წაშლის შეცდომა: ${dbError.message}`);
    return;
  }

  if (!deletedRows || deletedRows.length === 0) {
    console.warn("Supabase delete affected 0 rows. Check RLS DELETE policy.");
    state.videos = previousVideos;
    saveCachedState();
    alert("ბაზიდან 0 ჩანაწერი წაიშალა — შეამოწმე videos ცხრილის DELETE RLS policy.");
  }
}

/* "დარწმუნებული ხარ?" ფანჯარა — კი / არა */
function askDeleteConfirmation(videoTitle) {
  return new Promise((resolve) => {
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.style.zIndex = "80";

    const card = document.createElement("div");
    card.className = "confirm-modal-card";
    card.innerHTML = `
      <div class="confirm-title">დარწმუნებული ხარ?</div>
      <div class="confirm-sub">ვიდეო „${escapeHtml(videoTitle)}“ წაიშლება.</div>
      <div class="confirm-actions">
        <button type="button" class="confirm-yes-btn" data-choice="yes">კი</button>
        <button type="button" class="confirm-no-btn" data-choice="no">არა</button>
      </div>
    `;

    backdrop.appendChild(card);
    document.body.appendChild(backdrop);

    function finish(answer) {
      backdrop.remove();
      resolve(answer);
    }

    card.querySelector('[data-choice="yes"]').addEventListener("click", (e) => {
      e.stopPropagation();
      finish(true);
    });

    card.querySelector('[data-choice="no"]').addEventListener("click", (e) => {
      e.stopPropagation();
      finish(false);
    });

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) {
        finish(false);
      }
    });
  });
}

async function uploadVideoToBucket(file) {
  if (!sbClient) {
    throw new Error("Supabase client is not initialized.");
  }

  const ext = file.name && file.name.includes(".")
    ? file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "")
    : "mp4";
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext || "mp4"}`;
  const filePath = `uploads/${safeName}`;

  const { error: uploadError } = await sbClient.storage
    .from(STORAGE_BUCKET)
    .upload(filePath, file, {
      contentType: file.type || "video/mp4",
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = sbClient.storage.from(STORAGE_BUCKET).getPublicUrl(filePath);
  if (!data || !data.publicUrl) {
    throw new Error("Could not get public video URL.");
  }

  return data.publicUrl;
}

/* YouTube და Google Drive ბმულების ავტომატური ამოცნობა */
function parseVideoLink(rawUrl) {
  const url = rawUrl.trim();

  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch) {
    const id = ytMatch[1];
    return {
      sourceType: "youtube",
      embedUrl: `https://www.youtube.com/embed/${id}?rel=0&playsinline=1`,
      originalUrl: url,
    };
  }

  const driveMatch = url.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([a-zA-Z0-9_-]+)/);
  if (driveMatch) {
    const id = driveMatch[1];
    return {
      sourceType: "drive",
      embedUrl: `https://drive.google.com/file/d/${id}/preview`,
      originalUrl: url,
    };
  }

  return {
    sourceType: "direct",
    embedUrl: url,
    originalUrl: url,
  };
}

function updateSavedCount() {
  const count = state.videos.filter((v) => v.saved).length;
  savedCount.textContent = String(count);
}

function renderCategories() {
  categoryBar.innerHTML = "";
  state.categories.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `cat-btn ${cat === activeCategory ? "active" : ""}`;
    btn.dataset.category = cat;
    btn.textContent = cat;
    categoryBar.appendChild(btn);
  });

  syncCategorySelect();
}

function syncCategorySelect() {
  const selectable = state.categories.filter((c) => c !== "All");
  videoCategorySelect.innerHTML = "";
  selectable.forEach((cat) => {
    const opt = document.createElement("option");
    opt.value = cat;
    opt.textContent = cat;
    videoCategorySelect.appendChild(opt);
  });
}

function getFilteredVideos() {
  if (activeCategory === "All") {
    return state.videos;
  }
  return state.videos.filter((v) => v.category === activeCategory);
}

function applyGlobalMuteState() {
  document.querySelectorAll("video").forEach((vid) => {
    vid.muted = isGlobalMuted;
  });
  document.querySelectorAll("[data-mute-btn]").forEach((btn) => {
    btn.textContent = isGlobalMuted ? "Unmute" : "Mute";
  });
}

/* სტრიმისა და Saved-ის ერთიანი სლაიდ-კომპონენტი */
function createVideoSlideElement(video, index, options = {}) {
  const isSavedCard = Boolean(options.isSavedCard);
  const scrollContainer = options.scrollContainer || streamView;

  const slide = document.createElement("article");
  slide.className = isSavedCard ? "saved-card" : "video-slide";
  slide.dataset.index = String(index);

  const mediaStage = document.createElement("div");
  mediaStage.className = "media-stage";

  const hudOverlay = document.createElement("div");
  hudOverlay.className = "hud-overlay hud-hidden";

  const topTrashBtn = document.createElement("button");
  topTrashBtn.type = "button";
  topTrashBtn.className = "top-delete-btn";
  topTrashBtn.textContent = "🗑";
  topTrashBtn.setAttribute("aria-label", "ვიდეოს წაშლა");

  topTrashBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    const confirmed = await askDeleteConfirmation(video.title);
    if (!confirmed) return;

    topTrashBtn.disabled = true;
    await deleteVideoEverywhere(video);

    if (activeTab === "saved") {
      renderSaved();
    } else {
      renderStream();
    }
  });

  hudOverlay.appendChild(topTrashBtn);

  const sourceType = video.sourceType || "direct";
  let videoEl = null;
  let centerPlayBtn = null;
  let badgeText = "Direct";

  function syncPlayButtonIcon() {
    if (!videoEl || !centerPlayBtn) return;
    centerPlayBtn.textContent = videoEl.paused ? "▶" : "❚❚";
    centerPlayBtn.setAttribute("aria-label", videoEl.paused ? "გაშვება" : "დაპაუზება");
  }

  function toggleHud() {
    hudOverlay.classList.toggle("hud-hidden");
    syncPlayButtonIcon();
  }

  if (sourceType === "youtube" || sourceType === "drive") {
    badgeText = sourceType === "youtube" ? "YouTube" : "Google Drive";
    const iframe = document.createElement("iframe");
    iframe.className = "embed-frame";
    iframe.src = video.embedUrl || video.url;
    iframe.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    iframe.allowFullscreen = true;
    iframe.loading = "lazy";
    mediaStage.appendChild(iframe);
  } else {
    badgeText = sourceType === "uploaded" ? "Cloud Video" : "Direct";
    videoEl = document.createElement("video");
    videoEl.className = "video-player";
    videoEl.src = video.url;
    videoEl.playsInline = true;
    videoEl.setAttribute("webkit-playsinline", "");
    videoEl.muted = isGlobalMuted;
    videoEl.loop = !autoScrollEnabled;
    videoEl.preload = "metadata";

    const fallback = document.createElement("div");
    fallback.className = "video-fallback hidden";
    fallback.innerHTML = `
      <p>ვიდეო ვერ ჩაიტვირთა. შეამოწმე ბმული ან Bucket-ის წვდომა.</p>
    `;

    videoEl.addEventListener("loadedmetadata", () => {
      fallback.classList.add("hidden");
    });

    videoEl.addEventListener("error", () => {
      fallback.classList.remove("hidden");
    });

    videoEl.addEventListener("loadeddata", () => {
      fallback.classList.add("hidden");
    });

    videoEl.addEventListener("play", syncPlayButtonIcon);
    videoEl.addEventListener("pause", syncPlayButtonIcon);

    videoEl.addEventListener("ended", () => {
      syncPlayButtonIcon();
      if (!autoScrollEnabled) return;
      const nextSlide = scrollContainer.querySelector(`[data-index="${index + 1}"]`);
      if (nextSlide) {
        nextSlide.scrollIntoView({ behavior: "smooth" });
      }
    });

    mediaStage.appendChild(videoEl);
    mediaStage.appendChild(fallback);

    centerPlayBtn = document.createElement("button");
    centerPlayBtn.type = "button";
    centerPlayBtn.className = "center-play-btn";
    centerPlayBtn.textContent = "❚❚";
    centerPlayBtn.setAttribute("aria-label", "დაპაუზება");

    centerPlayBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (videoEl.paused) {
        videoEl.muted = isGlobalMuted;
        videoEl.play().catch(() => {});
      } else {
        videoEl.pause();
      }
      syncPlayButtonIcon();
    });

    hudOverlay.appendChild(centerPlayBtn);
  }

  mediaStage.addEventListener("click", (e) => {
    if (e.target.closest("iframe")) return;
    toggleHud();
  });

  hudOverlay.addEventListener("click", (e) => {
    if (e.target === hudOverlay) {
      toggleHud();
    }
  });

  slide.appendChild(mediaStage);

  const gradient = document.createElement("div");
  gradient.className = "video-gradient";

  const metaTop = document.createElement("div");
  metaTop.className = "video-meta-top";

  const metaBadges = document.createElement("div");
  metaBadges.className = "meta-badges";

  const catPill = document.createElement("span");
  catPill.className = "category-pill";
  catPill.textContent = video.category;

  const srcBadge = document.createElement("span");
  srcBadge.className = "source-badge";
  srcBadge.textContent = badgeText;

  metaBadges.appendChild(catPill);
  metaBadges.appendChild(srcBadge);

  const controlsRow = document.createElement("div");
  controlsRow.className = "video-controls-row";

  if (videoEl) {
    const muteBtn = document.createElement("button");
    muteBtn.type = "button";
    muteBtn.className = "mini-btn";
    muteBtn.setAttribute("data-mute-btn", "true");
    muteBtn.textContent = isGlobalMuted ? "Unmute" : "Mute";
    muteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      isGlobalMuted = !isGlobalMuted;
      applyGlobalMuteState();
      if (!isGlobalMuted && !videoEl.paused) {
        videoEl.play().catch(() => {});
      }
    });
    controlsRow.appendChild(muteBtn);
  }

  const noteBtn = document.createElement("button");
  noteBtn.type = "button";
  noteBtn.className = "mini-btn";
  noteBtn.textContent = video.takeaway && video.takeaway.trim() ? "Edit Note" : "+ Note";
  controlsRow.appendChild(noteBtn);

  if (!isSavedCard) {
    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = `mini-btn ${video.saved ? "saved" : ""}`;
    saveBtn.textContent = video.saved ? "Saved ★" : "Save ☆";
    saveBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      video.saved = !video.saved;
      saveBtn.className = `mini-btn ${video.saved ? "saved" : ""}`;
      saveBtn.textContent = video.saved ? "Saved ★" : "Save ☆";
      await upsertVideoRow(video);
      if (activeTab === "saved") {
        renderSaved();
      }
    });
    controlsRow.appendChild(saveBtn);
  } else {
    const unsaveBtn = document.createElement("button");
    unsaveBtn.type = "button";
    unsaveBtn.className = "danger-link";
    unsaveBtn.textContent = "წაშლა Saved-დან";
    unsaveBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      video.saved = false;
      await upsertVideoRow(video);
      renderSaved();
      if (activeTab === "stream") {
        renderStream();
      }
    });
    controlsRow.appendChild(unsaveBtn);
  }

  metaTop.appendChild(metaBadges);
  metaTop.appendChild(controlsRow);

  const titleEl = document.createElement("h2");
  titleEl.className = "video-title";
  titleEl.textContent = video.title;

  const takeawayBox = document.createElement("div");
  takeawayBox.className = "takeaway-box";

  const takeawayDisplay = document.createElement("div");
  takeawayDisplay.className = "saved-card-note";
  takeawayDisplay.textContent = video.takeaway || "";

  const takeawayEditor = document.createElement("div");
  takeawayEditor.className = "hidden";
  takeawayEditor.style.display = "none";
  takeawayEditor.style.flexDirection = "column";
  takeawayEditor.style.gap = "5px";

  const takeawayInput = document.createElement("textarea");
  takeawayInput.className = "takeaway-input";
  takeawayInput.rows = 2;
  takeawayInput.placeholder = "ჩაწერე ან შეცვალე მთავარი აზრი...";
  takeawayInput.value = video.takeaway || "";

  const editorActions = document.createElement("div");
  editorActions.style.display = "flex";
  editorActions.style.justifyContent = "flex-end";
  editorActions.style.gap = "6px";

  const statusEl = document.createElement("span");
  statusEl.className = "takeaway-status";
  statusEl.style.marginRight = "auto";

  const cancelNoteBtn = document.createElement("button");
  cancelNoteBtn.type = "button";
  cancelNoteBtn.className = "mini-btn";
  cancelNoteBtn.textContent = "გაუქმება";

  const saveNoteBtn = document.createElement("button");
  saveNoteBtn.type = "button";
  saveNoteBtn.className = "mini-btn saved";
  saveNoteBtn.textContent = "შენახვა";

  editorActions.appendChild(statusEl);
  editorActions.appendChild(cancelNoteBtn);
  editorActions.appendChild(saveNoteBtn);
  takeawayEditor.appendChild(takeawayInput);
  takeawayEditor.appendChild(editorActions);

  function refreshTakeawayVisibility() {
    const hasText = Boolean(video.takeaway && video.takeaway.trim().length > 0);
    takeawayDisplay.textContent = video.takeaway || "";
    takeawayDisplay.classList.toggle("hidden", !hasText);
    noteBtn.textContent = hasText ? "Edit Note" : "+ Note";
  }

  function openNoteEditor() {
    hudOverlay.classList.remove("hud-hidden");
    takeawayInput.value = video.takeaway || "";
    statusEl.textContent = "";
    takeawayDisplay.classList.add("hidden");
    takeawayEditor.classList.remove("hidden");
    takeawayEditor.style.display = "flex";
    takeawayInput.focus();
  }

  function closeNoteEditor() {
    takeawayEditor.classList.add("hidden");
    takeawayEditor.style.display = "none";
    statusEl.textContent = "";
    refreshTakeawayVisibility();
  }

  noteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isEditing = !takeawayEditor.classList.contains("hidden");
    if (isEditing) {
      closeNoteEditor();
    } else {
      openNoteEditor();
    }
  });

  cancelNoteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    closeNoteEditor();
  });

  saveNoteBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    const nextText = takeawayInput.value.trim();
    video.takeaway = nextText;
    if (nextText.length > 0) {
      video.saved = true;
    }
    statusEl.textContent = "ინახება...";
    await upsertVideoRow(video);
    closeNoteEditor();
    if (activeTab === "saved") {
      renderSaved();
    } else {
      renderStream();
    }
  });

  refreshTakeawayVisibility();
  takeawayBox.appendChild(takeawayDisplay);
  takeawayBox.appendChild(takeawayEditor);

  gradient.appendChild(metaTop);
  gradient.appendChild(titleEl);
  gradient.appendChild(takeawayBox);

  hudOverlay.appendChild(gradient);
  slide.appendChild(hudOverlay);

  return slide;
}

function renderStream() {
  const list = getFilteredVideos();
  streamView.innerHTML = "";

  if (list.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const message =
      activeCategory === "All"
        ? "ფიდში ჯერ ვიდეო არ არის. დააჭირე „+ Add Video“-ს და დაამატე პირველი ვიდეო."
        : `კატეგორიაში „${escapeHtml(activeCategory)}“ ჯერ ვიდეო არ არის.`;

    empty.innerHTML = `
      <p>${message}</p>
      ${
        activeCategory !== "All"
          ? '<button id="resetCategoryBtn" class="primary-btn" type="button">All კატეგორიაზე დაბრუნება</button>'
          : ""
      }
    `;
    streamView.appendChild(empty);

    const resetBtn = document.getElementById("resetCategoryBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => setCategory("All"));
    }
    return;
  }

  list.forEach((video, index) => {
    const slide = createVideoSlideElement(video, index, {
      isSavedCard: false,
      scrollContainer: streamView,
    });
    streamView.appendChild(slide);
  });

  applyGlobalMuteState();
  observeSlides(streamView, ".video-slide");
}

function observeSlides(container, selector) {
  const slides = container.querySelectorAll(selector);
  if (!slides.length || !("IntersectionObserver" in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const isVisible = entry.isIntersecting && entry.intersectionRatio >= 0.55;
        entry.target.classList.toggle("is-active", isVisible);

        const vid = entry.target.querySelector("video");
        const playBtn = entry.target.querySelector(".center-play-btn");
        if (!vid) return;

        if (isVisible) {
          vid.muted = isGlobalMuted;
          vid.play().catch(() => {});
          if (playBtn) {
            playBtn.textContent = "❚❚";
            playBtn.setAttribute("aria-label", "დაპაუზება");
          }
        } else {
          vid.pause();
          if (playBtn) {
            playBtn.textContent = "▶";
            playBtn.setAttribute("aria-label", "გაშვება");
          }
        }
      });
    },
    { threshold: [0.2, 0.55, 0.85] }
  );

  slides.forEach((slide) => observer.observe(slide));
}

function renderSaved() {
  const q = searchQuery.trim().toLowerCase();
  const savedItems = state.videos.filter((v) => {
    if (!v.saved) return false;
    if (activeCategory !== "All" && v.category !== activeCategory) return false;
    if (!q) return true;
    return (
      v.title.toLowerCase().includes(q) ||
      v.category.toLowerCase().includes(q) ||
      (v.takeaway || "").toLowerCase().includes(q)
    );
  });

  if (savedFilterLabel) {
    savedFilterLabel.textContent =
      activeCategory === "All"
        ? "კატეგორია: All (ყველა შენახული)"
        : `კატეგორია: ${activeCategory}`;
  }

  savedList.innerHTML = "";

  if (savedItems.length === 0) {
    savedList.innerHTML = `
      <div class="empty-state">
        <p>${
          activeCategory === "All"
            ? "შენახული ვიდეოები ჯერ არ მოიძებნა."
            : `კატეგორიაში „${escapeHtml(activeCategory)}“ შენახული ვიდეო ჯერ არ არის.`
        }</p>
      </div>
    `;
    return;
  }

  savedItems.forEach((item, index) => {
    const card = createVideoSlideElement(item, index, {
      isSavedCard: true,
      scrollContainer: savedList,
    });
    savedList.appendChild(card);
  });

  applyGlobalMuteState();
  observeSlides(savedList, ".saved-card");
}

function setCategory(cat) {
  activeCategory = cat;
  renderCategories();
  if (activeTab === "saved") {
    renderSaved();
  } else {
    renderStream();
  }
}

function switchTab(tab) {
  activeTab = tab;
  const isStream = tab === "stream";
  tabStream.classList.toggle("active", isStream);
  tabSaved.classList.toggle("active", !isStream);
  streamView.classList.toggle("hidden", !isStream);
  savedView.classList.toggle("hidden", isStream);

  if (!isStream) {
    streamView.querySelectorAll("video").forEach((v) => v.pause());
    renderSaved();
  } else {
    savedList.querySelectorAll("video").forEach((v) => v.pause());
    renderStream();
  }
}

function openModal() {
  syncCategorySelect();
  formErrorText.classList.add("hidden");
  fileUploadLabel.textContent = "📁 აირჩიე ვიდეო ფაილი მოწყობილობიდან";
  addVideoModal.classList.remove("hidden");
  videoTitleInput.focus();
}

function closeModal() {
  addVideoModal.classList.add("hidden");
  addVideoForm.reset();
  formErrorText.classList.add("hidden");
  fileUploadLabel.textContent = "📁 აირჩიე ვიდეო ფაილი მოწყობილობიდან";
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function escapeAttr(str) {
  return escapeHtml(str).replaceAll("'", "&#39;");
}

/* მობილურ ბრაუზერში სქროლისას მისამართის ზოლის ჩასაკეცი მცირე სიგნალი */
function attachBrowserChromeNudge(el) {
  if (!el) return;
  let prevTop = el.scrollTop;
  el.addEventListener(
    "scroll",
    () => {
      const currentTop = el.scrollTop;
      if (currentTop > prevTop && currentTop > 24 && window.scrollY === 0) {
        window.scrollTo(0, 1);
      }
      prevTop = currentTop;
    },
    { passive: true }
  );
}

attachBrowserChromeNudge(streamView);
attachBrowserChromeNudge(savedList);

categoryBar.addEventListener("click", (e) => {
  const btn = e.target.closest(".cat-btn");
  if (!btn) return;
  setCategory(btn.dataset.category);
});

categoryBar.addEventListener(
  "wheel",
  (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      categoryBar.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  },
  { passive: false }
);

addCategoryBtn.addEventListener("click", () => {
  const name = prompt("ახალი კატეგორიის სახელი:");
  if (!name) return;
  const trimmed = name.trim();
  if (!trimmed) return;
  const exists = state.categories.some((c) => c.toLowerCase() === trimmed.toLowerCase());
  if (!exists) {
    state.categories.push(trimmed);
    saveCachedState();
  }
  setCategory(trimmed);
  categoryBar.scrollLeft = categoryBar.scrollWidth;
});

tabStream.addEventListener("click", () => switchTab("stream"));
tabSaved.addEventListener("click", () => switchTab("saved"));

autoScrollBtn.addEventListener("click", () => {
  autoScrollEnabled = !autoScrollEnabled;
  autoScrollBtn.classList.toggle("active", autoScrollEnabled);
  autoScrollBtn.textContent = autoScrollEnabled ? "Auto: ON" : "Auto: OFF";
  if (activeTab === "saved") {
    renderSaved();
  } else {
    renderStream();
  }
});

savedSearchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderSaved();
});

videoFileInput.addEventListener("change", () => {
  const file = videoFileInput.files && videoFileInput.files[0];
  if (file) {
    fileUploadLabel.textContent = `✅ არჩეულია: ${file.name}`;
    if (!videoTitleInput.value.trim()) {
      videoTitleInput.value = file.name.replace(/\.[^/.]+$/, "");
    }
  } else {
    fileUploadLabel.textContent = "📁 აირჩიე ვიდეო ფაილი მოწყობილობიდან";
  }
});

openAddModalBtn.addEventListener("click", openModal);
closeAddModalBtn.addEventListener("click", closeModal);
cancelAddModalBtn.addEventListener("click", closeModal);

addVideoModal.addEventListener("click", (e) => {
  if (e.target === addVideoModal) {
    closeModal();
  }
});

addVideoForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  formErrorText.classList.add("hidden");

  const title = videoTitleInput.value.trim();
  const category = videoCategorySelect.value || "Tech";
  const rawUrl = videoUrlInput.value.trim();
  const file = videoFileInput.files && videoFileInput.files[0];
  const takeaway = videoTakeawayInput.value.trim();

  if (!title) return;

  if (!rawUrl && !file) {
    formErrorText.textContent = "ჩასვი ვიდეოს ბმული ან აირჩიე ფაილი მოწყობილობიდან.";
    formErrorText.classList.remove("hidden");
    return;
  }

  submitVideoBtn.disabled = true;
  submitVideoBtn.textContent = file ? "იტვირთება..." : "ინახება...";

  try {
    const id = `vid-${Date.now()}`;
    let newVideo;

    if (file) {
      const publicUrl = await uploadVideoToBucket(file);
      newVideo = {
        id,
        title,
        category,
        sourceType: "uploaded",
        fileName: file.name,
        url: publicUrl,
        embedUrl: publicUrl,
        takeaway,
        saved: takeaway.length > 0,
      };
    } else {
      const parsed = parseVideoLink(rawUrl);
      newVideo = {
        id,
        title,
        category,
        sourceType: parsed.sourceType,
        embedUrl: parsed.embedUrl,
        url: parsed.originalUrl,
        takeaway,
        saved: takeaway.length > 0,
      };
    }

    state.videos.unshift(newVideo);
    await upsertVideoRow(newVideo);
    closeModal();
    setCategory("All");
  } catch (err) {
    formErrorText.textContent = `შეცდომა: ${err.message || "შენახვა ვერ მოხერხდა."}`;
    formErrorText.classList.remove("hidden");
  } finally {
    submitVideoBtn.disabled = false;
    submitVideoBtn.textContent = "შენახვა ფიდში";
  }
});

renderCategories();
updateSavedCount();
renderStream();
syncFromSupabase();