const SUPABASE_URL = "https://xvpjzvtuprlkayjtelqa.supabase.co";
const SUPABASE_KEY = "sb_publishable_45PC2hq64KW5znROnP4FFw_Fx7IOyhZ";
const STORAGE_BUCKET = "videos";
const LOCAL_CACHE_KEY = "gefre_academy_catalog_cache_v3";
const WATCHED_STORAGE_KEY = "gefre_academy_watched_v1";
const HINT_SEEN_STORAGE_KEY = "gefre_academy_hint_seen_v1";
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MB

const DEFAULT_CATEGORIES = ["All", "Tech", "Psychology", "History", "Business"];
const PLAYBACK_RATES = [1, 1.25, 1.5];

const sbClient =
  window.supabase && typeof window.supabase.createClient === "function"
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

let currentUser = null;
let isAdminUser = false;
let authModalMode = "login"; // "login" | "register"
let targetSaveVideoId = null;
let targetEditVideoId = null;
let lastAllFirstVideoId = null;
let pendingSharedVideoId = new URLSearchParams(window.location.search).get("v");

let watchedVideoIds = loadWatchedSet();
let state = loadCachedState();
let activeCategory = "All";
let activeTab = "stream";
let autoScrollEnabled = false;
let searchQuery = "";
let isGlobalMuted = false;
let globalPlaybackRate = 1;
let shareToastTimer = null;

const appShell = document.querySelector(".app-shell");
const brandHomeLink = document.getElementById("brandHomeLink");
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
const bottomActionBtn = document.getElementById("bottomActionBtn");
const shareToast = document.getElementById("shareToast");

/* ვიდეოს შენახვის მოდალის DOM ელემენტები */
const saveVideoModal = document.getElementById("saveVideoModal");
const saveModalTitle = document.getElementById("saveModalTitle");
const closeSaveModalBtn = document.getElementById("closeSaveModalBtn");
const cancelSaveModalBtn = document.getElementById("cancelSaveModalBtn");
const saveVideoForm = document.getElementById("saveVideoForm");
const saveModalVideoPreview = document.getElementById("saveModalVideoPreview");
const saveModalNoteInput = document.getElementById("saveModalNoteInput");
const unsaveFromModalBtn = document.getElementById("unsaveFromModalBtn");
const confirmSaveVideoBtn = document.getElementById("confirmSaveVideoBtn");

/* ავტორიზაციისა და ადმინის DOM ელემენტები */
const authMenuBtn = document.getElementById("authMenuBtn");
const authModal = document.getElementById("authModal");
const closeAuthModalBtn = document.getElementById("closeAuthModalBtn");
const cancelAuthModalBtn = document.getElementById("cancelAuthModalBtn");
const closeAccountDoneBtn = document.getElementById("closeAccountDoneBtn");
const authGuestSection = document.getElementById("authGuestSection");
const authUserSection = document.getElementById("authUserSection");
const authTabLogin = document.getElementById("authTabLogin");
const authTabRegister = document.getElementById("authTabRegister");
const authForm = document.getElementById("authForm");
const authEmailInput = document.getElementById("authEmailInput");
const authPasswordLabel = document.getElementById("authPasswordLabel");
const authPasswordInput = document.getElementById("authPasswordInput");
const authErrorText = document.getElementById("authErrorText");
const authSuccessText = document.getElementById("authSuccessText");
const authSubmitBtn = document.getElementById("authSubmitBtn");
const authUserRoleBadge = document.getElementById("authUserRoleBadge");
const authUserEmail = document.getElementById("authUserEmail");
const adminCategoryManager = document.getElementById("adminCategoryManager");
const adminCategoryList = document.getElementById("adminCategoryList");
const logoutBtn = document.getElementById("logoutBtn");

/* ვიდეოს დამატების მოდალის DOM ელემენტები */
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

/* ვიდეოს რედაქტირების მოდალის DOM ელემენტები (Admin) */
const editVideoModal = document.getElementById("editVideoModal");
const closeEditModalBtn = document.getElementById("closeEditModalBtn");
const cancelEditModalBtn = document.getElementById("cancelEditModalBtn");
const editVideoForm = document.getElementById("editVideoForm");
const editVideoTitleInput = document.getElementById("editVideoTitleInput");
const editVideoCategorySelect = document.getElementById("editVideoCategorySelect");
const editVideoTakeawayInput = document.getElementById("editVideoTakeawayInput");
const editFormErrorText = document.getElementById("editFormErrorText");
const submitEditVideoBtn = document.getElementById("submitEditVideoBtn");

/* PNG აიქონების გენერაცია, რომ Chrome-მა PWA აპლიკაციად დააინსტალიროს */
function renderPngIconDataUrl(size) {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";

    ctx.fillStyle = "#0c0b09";
    ctx.fillRect(0, 0, size, size);

    const pad = Math.round(size * 0.06);
    const radius = Math.round(size * 0.16);
    const w = size - pad * 2;
    const h = size - pad * 2;

    ctx.strokeStyle = "#e6b85c";
    ctx.lineWidth = Math.max(2, Math.round(size * 0.022));
    ctx.beginPath();
    ctx.moveTo(pad + radius, pad);
    ctx.lineTo(pad + w - radius, pad);
    ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + radius);
    ctx.lineTo(pad + w, pad + h - radius);
    ctx.quadraticCurveTo(pad + w, pad + h, pad + w - radius, pad + h);
    ctx.lineTo(pad + radius, pad + h);
    ctx.quadraticCurveTo(pad, pad + h, pad, pad + h - radius);
    ctx.lineTo(pad, pad + radius);
    ctx.quadraticCurveTo(pad, pad, pad + radius, pad);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = "#ffd479";
    ctx.beginPath();
    ctx.moveTo(size * 0.4, size * 0.31);
    ctx.lineTo(size * 0.71, size * 0.5);
    ctx.lineTo(size * 0.4, size * 0.69);
    ctx.closePath();
    ctx.fill();

    return canvas.toDataURL("image/png");
  } catch {
    return "";
  }
}

function setupInstallableManifest() {
  const manifestLink = document.getElementById("appManifestLink");
  if (!manifestLink) return;

  const icon192 = renderPngIconDataUrl(192);
  const icon512 = renderPngIconDataUrl(512);
  if (!icon192 || !icon512) return;

  const appleIcon = document.getElementById("appleTouchIcon");
  if (appleIcon) {
    appleIcon.href = icon192;
  }

  const baseDirUrl = new URL("./", window.location.href).href;
  const manifestData = {
    id: baseDirUrl,
    name: "GEFRE - ACADEMY",
    short_name: "GEFRE - ACADEMY",
    start_url: baseDirUrl,
    scope: baseDirUrl,
    display: "standalone",
    background_color: "#0c0b09",
    theme_color: "#0c0b09",
    icons: [
      {
        src: icon192,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: icon512,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };

  manifestLink.href = `data:application/manifest+json;charset=utf-8,${encodeURIComponent(
    JSON.stringify(manifestData)
  )}`;
}

function isYouTubeVideo(videoOrUrl) {
  if (!videoOrUrl) return false;
  if (typeof videoOrUrl === "string") {
    return /(?:youtube\.com|youtu\.be)/i.test(videoOrUrl);
  }
  return (
    videoOrUrl.sourceType === "youtube" ||
    videoOrUrl.source_type === "youtube" ||
    /(?:youtube\.com|youtu\.be)/i.test(String(videoOrUrl.url || "")) ||
    /(?:youtube\.com|youtu\.be)/i.test(String(videoOrUrl.embedUrl || videoOrUrl.embed_url || ""))
  );
}

function formatVideoTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const totalSec = Math.floor(sec);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function clearPendingSharedVideo() {
  if (!pendingSharedVideoId) return;
  pendingSharedVideoId = null;
  if (window.location.search) {
    window.history.replaceState({}, "", window.location.pathname);
  }
}

function loadWatchedSet() {
  try {
    const raw = localStorage.getItem(WATCHED_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function markVideoAsWatched(videoId) {
  if (!videoId || watchedVideoIds.has(videoId)) return;
  watchedVideoIds.add(videoId);
  try {
    const trimmed = Array.from(watchedVideoIds).slice(-500);
    watchedVideoIds = new Set(trimmed);
    localStorage.setItem(WATCHED_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
}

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

function getUserNotesStorageKey() {
  return `gefre_academy_notes_${currentUser ? currentUser.id : "guest"}`;
}

function loadLocalUserNotes() {
  try {
    const raw = localStorage.getItem(getUserNotesStorageKey());
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalUserNotes(notesMap) {
  try {
    localStorage.setItem(getUserNotesStorageKey(), JSON.stringify(notesMap));
  } catch {
    // ignore quota error
  }
}

function loadCachedState() {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) {
      return { categories: [...DEFAULT_CATEGORIES], videos: [] };
    }
    const parsed = JSON.parse(raw);
    const notesMap = loadLocalUserNotes();
    const videos = Array.isArray(parsed.videos)
      ? parsed.videos
          .filter((v) => !isYouTubeVideo(v))
          .map((v) => {
            const noteEntry = notesMap[v.id];
            return {
              ...v,
              takeaway: noteEntry ? noteEntry.takeaway : "",
              saved: noteEntry ? Boolean(noteEntry.saved) : false,
            };
          })
      : [];
    const categories = normalizeCategories(parsed.categories, videos);
    return { categories, videos };
  } catch {
    return { categories: [...DEFAULT_CATEGORIES], videos: [] };
  }
}

/* საერთო ქეშში ინახება მხოლოდ ვიდეოების კატალოგი — მომხმარებლის პირადი ჩანიშვნების გარეშე */
function saveCachedState() {
  try {
    const sanitizedCatalog = {
      categories: state.categories,
      videos: state.videos.map((v) => ({
        id: v.id,
        title: v.title,
        category: v.category,
        sourceType: v.sourceType || "direct",
        url: v.url || "",
        embedUrl: v.embedUrl || v.url || "",
        fileName: v.fileName || "",
        createdAt: v.createdAt || "",
      })),
    };
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(sanitizedCatalog));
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
    saved: false,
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

function fisherYatesShuffle(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* All სექციის ვიდეოების არევა: ჯერ უნახავი ვიდეოები, შემდეგ ნანახები + გაზიარებული ბმულის პრიორიტეტი */
function shuffleAllVideos(items) {
  let pool = [...items];
  let pinnedVideo = null;

  if (pendingSharedVideoId) {
    const sharedIdx = pool.findIndex((v) => v.id === pendingSharedVideoId);
    if (sharedIdx !== -1) {
      pinnedVideo = pool[sharedIdx];
      pool.splice(sharedIdx, 1);
    }
  }

  const unwatched = fisherYatesShuffle(pool.filter((v) => !watchedVideoIds.has(v.id)));
  const watched = fisherYatesShuffle(pool.filter((v) => watchedVideoIds.has(v.id)));

  if (!pinnedVideo) {
    const primaryBucket = unwatched.length > 0 ? unwatched : watched;
    if (primaryBucket.length > 1 && lastAllFirstVideoId && primaryBucket[0].id === lastAllFirstVideoId) {
      const swapIdx = 1 + Math.floor(Math.random() * (primaryBucket.length - 1));
      [primaryBucket[0], primaryBucket[swapIdx]] = [primaryBucket[swapIdx], primaryBucket[0]];
    }
  }

  const result = pinnedVideo ? [pinnedVideo, ...unwatched, ...watched] : [...unwatched, ...watched];
  lastAllFirstVideoId = result.length > 0 ? result[0].id : null;
  return result;
}

/* გაზიარების Toast შეტყობინება */
function showShareToast(text) {
  if (!shareToast) return;
  shareToast.textContent = text;
  shareToast.classList.remove("hidden");
  if (shareToastTimer) {
    clearTimeout(shareToastTimer);
  }
  shareToastTimer = setTimeout(() => {
    shareToast.classList.add("hidden");
    shareToastTimer = null;
  }, 2200);
}

async function copyVideoShareLink(video, triggerBtn) {
  const shareUrl = `${window.location.origin}${window.location.pathname}?v=${encodeURIComponent(video.id)}`;
  let copied = false;

  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(shareUrl);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    try {
      const tempInput = document.createElement("textarea");
      tempInput.value = shareUrl;
      tempInput.setAttribute("readonly", "");
      tempInput.style.position = "fixed";
      tempInput.style.opacity = "0";
      document.body.appendChild(tempInput);
      tempInput.select();
      copied = document.execCommand("copy");
      tempInput.remove();
    } catch {
      copied = false;
    }
  }

  if (copied) {
    showShareToast("🔗 ვიდეოს ბმული დაკოპირდა!");
    if (triggerBtn) {
      const prevLabel = triggerBtn.textContent;
      triggerBtn.textContent = "✓ Copied";
      triggerBtn.classList.add("saved");
      setTimeout(() => {
        triggerBtn.textContent = prevLabel;
        triggerBtn.classList.remove("saved");
      }, 1800);
    }
  } else {
    prompt("დააკოპირე ვიდეოს ბმული:", shareUrl);
  }
}

/* მიმდინარე ეკრანზე გაშვებული ვიდეოს პოვნა და ქვედა ღილაკის განახლება */
function getCurrentActiveVideo() {
  const container = activeTab === "saved" ? savedList : streamView;
  const selector = activeTab === "saved" ? ".saved-card" : ".video-slide";
  const activeSlide =
    container.querySelector(`${selector}.is-active`) || container.querySelector(selector);

  if (!activeSlide || !activeSlide.dataset.videoId) {
    return null;
  }

  return state.videos.find((v) => v.id === activeSlide.dataset.videoId) || null;
}

function updateBottomActionButton() {
  if (isAdminUser) {
    bottomActionBtn.textContent = "+ Add Video";
    bottomActionBtn.disabled = false;
    bottomActionBtn.classList.remove("is-saved-state");
    return;
  }

  const currentVideo = getCurrentActiveVideo();
  if (!currentVideo) {
    bottomActionBtn.textContent = "☆ ვიდეოს შენახვა";
    bottomActionBtn.disabled = true;
    bottomActionBtn.classList.remove("is-saved-state");
    return;
  }

  bottomActionBtn.disabled = false;
  if (currentVideo.saved) {
    bottomActionBtn.textContent = "★ შენახულია";
    bottomActionBtn.classList.add("is-saved-state");
  } else {
    bottomActionBtn.textContent = "☆ ვიდეოს შენახვა";
    bottomActionBtn.classList.remove("is-saved-state");
  }
}

/* ავტორიზაცია და ადმინის როლის შემოწმება Supabase-ის მეშვეობით */
async function resolveUserRole(user) {
  if (!user) return false;

  if (user.app_metadata && user.app_metadata.role === "admin") {
    return true;
  }

  if (sbClient) {
    try {
      const { data, error } = await sbClient
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      if (!error && data && data.role === "admin") {
        return true;
      }
    } catch {
      // ignore if profiles table is not accessible
    }
  }

  return false;
}

function updateRoleUI() {
  if (isAdminUser) {
    authMenuBtn.textContent = "👑 Admin";
    authMenuBtn.classList.add("is-admin");
    addCategoryBtn.classList.remove("hidden");
  } else if (currentUser) {
    const shortName = currentUser.email ? currentUser.email.split("@")[0] : "User";
    authMenuBtn.textContent = `👤 ${shortName}`;
    authMenuBtn.classList.remove("is-admin");
    addCategoryBtn.classList.add("hidden");
  } else {
    authMenuBtn.textContent = "🔒 შესვლა";
    authMenuBtn.classList.remove("is-admin");
    addCategoryBtn.classList.add("hidden");
  }

  updateBottomActionButton();
}

async function applyAuthSession(session) {
  currentUser = session && session.user ? session.user : null;
  isAdminUser = await resolveUserRole(currentUser);
  updateRoleUI();
  await syncFromSupabase();
}

function setAuthModalMode(mode) {
  authModalMode = mode;
  authTabLogin.classList.toggle("active", mode === "login");
  authTabRegister.classList.toggle("active", mode === "register");

  authErrorText.classList.add("hidden");
  authSuccessText.classList.add("hidden");

  if (mode === "register") {
    authPasswordLabel.textContent = "პაროლი (მინ. 6 სიმბოლო)";
    authSubmitBtn.textContent = "რეგისტრაცია";
  } else {
    authPasswordLabel.textContent = "პაროლი";
    authSubmitBtn.textContent = "შესვლა";
  }
}

function renderAdminCategoryManager() {
  if (!isAdminUser) {
    adminCategoryManager.classList.add("hidden");
    return;
  }

  adminCategoryManager.classList.remove("hidden");
  adminCategoryList.innerHTML = "";

  state.categories
    .filter((cat) => cat !== "All")
    .forEach((cat) => {
      const chip = document.createElement("span");
      chip.className = "admin-cat-chip";
      chip.innerHTML = `<span>${escapeHtml(cat)}</span>`;

      if (!DEFAULT_CATEGORIES.includes(cat)) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "admin-cat-del";
        delBtn.textContent = "✕";
        delBtn.title = "კატეგორიის წაშლა";
        delBtn.addEventListener("click", async () => {
          await deleteCategoryAsAdmin(cat);
        });
        chip.appendChild(delBtn);
      }

      adminCategoryList.appendChild(chip);
    });
}

function openAuthModal() {
  authErrorText.classList.add("hidden");
  authSuccessText.classList.add("hidden");

  if (currentUser) {
    authGuestSection.classList.add("hidden");
    authUserSection.classList.remove("hidden");
    authUserEmail.textContent = currentUser.email || "";
    authUserRoleBadge.textContent = isAdminUser ? "👑 ადმინისტრატორი" : "👤 მომხმარებელი";
    renderAdminCategoryManager();
  } else {
    authUserSection.classList.add("hidden");
    authGuestSection.classList.remove("hidden");
    setAuthModalMode("login");
  }

  authModal.classList.remove("hidden");
}

function closeAuthModal() {
  authModal.classList.add("hidden");
  authForm.reset();
  authErrorText.classList.add("hidden");
  authSuccessText.classList.add("hidden");
}

/* ვიდეოს რედაქტირების მოდალური ფანჯარა (Admin) */
function openEditVideoModal(video) {
  if (!isAdminUser || !video) return;
  targetEditVideoId = video.id;
  syncCategorySelect();

  editVideoTitleInput.value = video.title || "";
  editVideoCategorySelect.value = video.category || "Tech";
  editVideoTakeawayInput.value = video.takeaway || "";
  editFormErrorText.classList.add("hidden");

  editVideoModal.classList.remove("hidden");
  editVideoTitleInput.focus();
}

function closeEditVideoModal() {
  targetEditVideoId = null;
  editVideoModal.classList.add("hidden");
  editVideoForm.reset();
  editFormErrorText.classList.add("hidden");
}

async function updateVideoAsAdmin(video, updates) {
  if (!isAdminUser) {
    throw new Error("რედაქტირება შეუძლია მხოლოდ ადმინს.");
  }

  const prevSnapshot = {
    title: video.title,
    category: video.category,
    takeaway: video.takeaway,
  };

  video.title = updates.title;
  video.category = updates.category;
  video.takeaway = updates.takeaway;
  saveCachedState();

  if (sbClient) {
    const { data, error } = await sbClient
      .from("videos")
      .update({
        title: updates.title,
        category: updates.category,
        takeaway: updates.takeaway,
      })
      .eq("id", video.id)
      .select();

    if (error) {
      Object.assign(video, prevSnapshot);
      saveCachedState();
      throw new Error(error.message);
    }

    if (!data || data.length === 0) {
      Object.assign(video, prevSnapshot);
      saveCachedState();
      throw new Error("ბაზაში განახლება ვერ შესრულდა — შეამოწმე videos ცხრილის Admin UPDATE policy.");
    }
  }

  await upsertUserNote(video);
}

/* ვიდეოს შენახვისა და ჩანიშვნის მოდალური ფანჯრის მართვა */
function openSaveVideoModal(video) {
  if (!video) return;
  targetSaveVideoId = video.id;

  saveModalTitle.textContent = video.saved ? "შენახული ვიდეო და ჩანიშვნა" : "ვიდეოს შენახვა";
  saveModalVideoPreview.innerHTML = `
    <span class="category-pill">${escapeHtml(video.category)}</span>
    <div class="save-video-preview-title">${escapeHtml(video.title)}</div>
  `;

  saveModalNoteInput.value = video.takeaway || "";

  if (video.saved) {
    unsaveFromModalBtn.classList.remove("hidden");
    confirmSaveVideoBtn.textContent = "განახლება";
  } else {
    unsaveFromModalBtn.classList.add("hidden");
    confirmSaveVideoBtn.textContent = "შენახვა";
  }

  saveVideoModal.classList.remove("hidden");
  saveModalNoteInput.focus();
}

function closeSaveVideoModal() {
  targetSaveVideoId = null;
  saveVideoModal.classList.add("hidden");
  saveVideoForm.reset();
}

/* კონკრეტული სლაიდის UI-ს ადგილზე განახლება სქროლის პოზიციის დაუკარგავად */
function syncVideoSlideUI(video) {
  if (!video) return;
  document.querySelectorAll(`[data-video-id="${CSS.escape(video.id)}"]`).forEach((slide) => {
    const saveBtn = slide.querySelector("[data-save-btn]");
    if (saveBtn) {
      saveBtn.className = `mini-btn ${video.saved ? "saved" : ""}`;
      saveBtn.textContent = video.saved ? "Saved ★" : "Save ☆";
    }

    const noteBtn = slide.querySelector("[data-note-btn]");
    const hasText = Boolean(video.takeaway && video.takeaway.trim().length > 0);
    if (noteBtn) {
      noteBtn.textContent = hasText ? "Edit Note" : "+ Note";
    }

    const noteDisplay = slide.querySelector(".saved-card-note");
    if (noteDisplay) {
      noteDisplay.textContent = video.takeaway || "";
      noteDisplay.classList.toggle("hidden", !hasText);
    }
  });
}

async function fetchRemoteCategories() {
  if (!sbClient) return [];
  try {
    const { data, error } = await sbClient
      .from("categories")
      .select("name")
      .order("created_at", { ascending: true });
    if (error || !Array.isArray(data)) return [];
    return data.map((row) => row.name).filter(Boolean);
  } catch {
    return [];
  }
}

async function saveCategoryToSupabase(categoryName) {
  if (!sbClient || !categoryName || !isAdminUser) return;
  try {
    await sbClient
      .from("categories")
      .upsert({ name: categoryName }, { onConflict: "name" });
  } catch {
    // ignore if categories table is not created yet
  }
}

async function deleteCategoryAsAdmin(categoryName) {
  if (!isAdminUser || categoryName === "All") return;

  state.categories = state.categories.filter((c) => c !== categoryName);
  saveCachedState();

  if (sbClient) {
    try {
      await sbClient.from("categories").delete().eq("name", categoryName);
    } catch {
      // ignore if categories table is not created yet
    }
  }

  if (activeCategory === categoryName) {
    activeCategory = "All";
  }
  renderCategories();
  renderAdminCategoryManager();
  if (activeTab === "saved") {
    renderSaved();
  } else {
    renderStream();
  }
}

async function fetchUserNotesMap() {
  const localNotes = loadLocalUserNotes();
  if (!sbClient || !currentUser) {
    return localNotes;
  }

  try {
    const { data, error } = await sbClient
      .from("user_notes")
      .select("video_id, takeaway, saved")
      .eq("user_id", currentUser.id);

    if (error || !Array.isArray(data)) {
      return localNotes;
    }

    const merged = { ...localNotes };
    data.forEach((row) => {
      merged[row.video_id] = {
        takeaway: row.takeaway || "",
        saved: Boolean(row.saved),
      };
    });
    saveLocalUserNotes(merged);
    return merged;
  } catch {
    return localNotes;
  }
}

async function upsertUserNote(video) {
  const notesMap = loadLocalUserNotes();
  notesMap[video.id] = {
    takeaway: video.takeaway || "",
    saved: Boolean(video.saved),
  };
  saveLocalUserNotes(notesMap);
  saveCachedState();
  updateBottomActionButton();

  if (!sbClient || !currentUser) return;

  try {
    await sbClient.from("user_notes").upsert(
      {
        user_id: currentUser.id,
        video_id: video.id,
        takeaway: video.takeaway || "",
        saved: Boolean(video.saved),
      },
      { onConflict: "user_id,video_id" }
    );
  } catch {
    // fallback already saved in localStorage
  }
}

async function syncFromSupabase() {
  if (!sbClient) {
    const notesMap = loadLocalUserNotes();
    state.videos = state.videos.map((v) => {
      const noteEntry = notesMap[v.id];
      return {
        ...v,
        takeaway: noteEntry ? noteEntry.takeaway : "",
        saved: noteEntry ? Boolean(noteEntry.saved) : false,
      };
    });
    updateSavedCount();
    if (activeTab === "stream") {
      renderStream();
    } else {
      renderSaved();
    }
    return;
  }

  try {
    const [videosRes, remoteCategories, userNotesMap] = await Promise.all([
      sbClient.from("videos").select("*").order("created_at", { ascending: false }),
      fetchRemoteCategories(),
      fetchUserNotesMap(),
    ]);

    if (videosRes.error) {
      console.error("Supabase load error:", videosRes.error.message);
      return;
    }

    const videos = Array.isArray(videosRes.data)
      ? videosRes.data
          .map(mapRowToVideo)
          .filter((v) => !isYouTubeVideo(v))
          .map((v) => {
            const noteEntry = userNotesMap[v.id];
            return {
              ...v,
              takeaway: noteEntry ? noteEntry.takeaway : "",
              saved: noteEntry ? Boolean(noteEntry.saved) : false,
            };
          })
      : [];

    state.videos = videos;
    state.categories = normalizeCategories([...state.categories, ...remoteCategories], videos);
    saveCachedState();
    renderCategories();
    updateSavedCount();

    if (activeTab === "stream") {
      renderStream();
    } else {
      renderSaved();
    }

    clearPendingSharedVideo();
  } catch (err) {
    console.error("Sync error:", err);
  }
}

async function insertNewVideoAsAdmin(video) {
  if (!isAdminUser) {
    throw new Error("ვიდეოს დამატება შეუძლია მხოლოდ ადმინს.");
  }

  saveCachedState();
  if (!sbClient) return;

  const row = mapVideoToRow(video);
  const { error } = await sbClient.from("videos").upsert(row, { onConflict: "id" });
  if (error) {
    throw new Error(error.message);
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
  if (!isAdminUser) {
    alert("ვიდეოს წაშლა შეუძლია მხოლოდ ადმინს.");
    return;
  }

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
    state.videos = previousVideos;
    saveCachedState();
    alert("ბაზიდან 0 ჩანაწერი წაიშალა — შეამოწმე videos ცხრილის Admin DELETE RLS policy.");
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
  if (!isAdminUser) {
    throw new Error("ფაილის ატვირთვა შეუძლია მხოლოდ ადმინს.");
  }
  if (!sbClient) {
    throw new Error("Supabase client is not initialized.");
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error("ფაილის ზომა აღემატება 50 MB-ს.");
  }

  const ext =
    file.name && file.name.includes(".")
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

/* Google Drive და პირდაპირი ვიდეო ბმულების დამუშავება */
function parseVideoLink(rawUrl) {
  const url = rawUrl.trim();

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
  let activeBtnEl = null;

  state.categories.forEach((cat) => {
    const btn = document.createElement("button");
    btn.type = "button";
    const isActive = cat === activeCategory;
    btn.className = `cat-btn ${isActive ? "active" : ""}`;
    btn.dataset.category = cat;
    btn.textContent = cat;
    categoryBar.appendChild(btn);
    if (isActive) {
      activeBtnEl = btn;
    }
  });

  if (activeBtnEl) {
    activeBtnEl.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  syncCategorySelect();
}

function syncCategorySelect() {
  const selectable = state.categories.filter((c) => c !== "All");
  [videoCategorySelect, editVideoCategorySelect].forEach((selectEl) => {
    if (!selectEl) return;
    selectEl.innerHTML = "";
    selectable.forEach((cat) => {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      selectEl.appendChild(opt);
    });
  });
}

function getFilteredVideos() {
  if (activeCategory === "All") {
    return shuffleAllVideos(state.videos);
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

function applyGlobalPlaybackRateState() {
  document.querySelectorAll("video").forEach((vid) => {
    vid.playbackRate = globalPlaybackRate;
  });
  document.querySelectorAll("[data-speed-btn]").forEach((btn) => {
    btn.textContent = `${globalPlaybackRate}x`;
  });
}

/* სტრიმისა და Saved-ის ერთიანი სლაიდ-კომპონენტი */
function createVideoSlideElement(video, index, options = {}) {
  const isSavedCard = Boolean(options.isSavedCard);
  const scrollContainer = options.scrollContainer || streamView;

  const slide = document.createElement("article");
  slide.className = isSavedCard ? "saved-card" : "video-slide";
  if (index === 0) {
    slide.classList.add("is-active");
  }
  slide.dataset.index = String(index);
  slide.dataset.videoId = video.id;

  const mediaStage = document.createElement("div");
  mediaStage.className = "media-stage";

  const hudOverlay = document.createElement("div");
  hudOverlay.className = "hud-overlay hud-hidden";

  /* რედაქტირებისა და წაშლის ღილაკები ემატება მხოლოდ ადმინისთვის */
  if (isAdminUser) {
    const topEditBtn = document.createElement("button");
    topEditBtn.type = "button";
    topEditBtn.className = "top-edit-btn";
    topEditBtn.textContent = "✎";
    topEditBtn.title = "ვიდეოს რედაქტირება";
    topEditBtn.setAttribute("aria-label", "ვიდეოს რედაქტირება");

    topEditBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openEditVideoModal(video);
    });

    const topTrashBtn = document.createElement("button");
    topTrashBtn.type = "button";
    topTrashBtn.className = "top-delete-btn";
    topTrashBtn.textContent = "🗑";
    topTrashBtn.title = "ვიდეოს წაშლა";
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

    hudOverlay.appendChild(topEditBtn);
    hudOverlay.appendChild(topTrashBtn);
  }

  const sourceType = video.sourceType || "direct";
  let videoEl = null;
  let centerPlayBtn = null;
  let timeBadgeEl = null;
  let progressWrap = null;
  let progressFill = null;
  let seekBadge = null;
  let seekBadgeTimer = null;
  let badgeText = "Direct";
  let isEditingNote = false;

  function syncPlayButtonIcon() {
    if (!videoEl || !centerPlayBtn) return;
    centerPlayBtn.textContent = videoEl.paused ? "▶" : "❚❚";
    centerPlayBtn.setAttribute("aria-label", videoEl.paused ? "გაშვება" : "დაპაუზება");
  }

  function updateTimeDisplay() {
    if (!videoEl || !timeBadgeEl) return;
    const cur = formatVideoTime(videoEl.currentTime);
    const dur = formatVideoTime(videoEl.duration);
    timeBadgeEl.textContent = `${cur} / ${dur}`;
  }

  function toggleHud() {
    hudOverlay.classList.toggle("hud-hidden");
    syncPlayButtonIcon();
  }

  function showSeekFeedback(isLeft) {
    if (!seekBadge) return;
    seekBadge.textContent = isLeft ? "« -5 წმ" : "+5 წმ »";
    seekBadge.classList.toggle("is-left", isLeft);
    seekBadge.classList.toggle("is-right", !isLeft);
    seekBadge.classList.add("is-visible");

    if (seekBadgeTimer) {
      clearTimeout(seekBadgeTimer);
    }
    seekBadgeTimer = setTimeout(() => {
      seekBadge.classList.remove("is-visible");
      seekBadgeTimer = null;
    }, 650);
  }

  /* ერთჯერადი დაჭერა = HUD-ის გამოჩენა/დამალვა; ორმაგი დაჭერა = ±5 წმ გადახვევა */
  let lastTapTime = 0;
  let tapTimeout = null;

  function handleSurfaceTap(e) {
    if (!videoEl || !Number.isFinite(videoEl.duration) || videoEl.duration <= 0) {
      toggleHud();
      return;
    }

    const now = Date.now();
    const rect = slide.getBoundingClientRect();
    const isLeft = e.clientX - rect.left < rect.width / 2;

    if (now - lastTapTime < 270) {
      if (tapTimeout) {
        clearTimeout(tapTimeout);
        tapTimeout = null;
      }
      lastTapTime = now;
      const delta = isLeft ? -5 : 5;
      videoEl.currentTime = Math.max(0, Math.min(videoEl.duration, videoEl.currentTime + delta));
      updateTimeDisplay();
      showSeekFeedback(isLeft);
      return;
    }

    lastTapTime = now;
    if (tapTimeout) {
      clearTimeout(tapTimeout);
    }
    tapTimeout = setTimeout(() => {
      toggleHud();
      tapTimeout = null;
    }, 235);
  }

  if (sourceType === "drive") {
    badgeText = "Google Drive";
    const iframe = document.createElement("iframe");
    iframe.className = "embed-frame";
    iframe.src = video.embedUrl || video.url;
    iframe.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    iframe.allowFullscreen = true;
    iframe.loading = "lazy";
    mediaStage.appendChild(iframe);
  } else {
    badgeText = sourceType === "uploaded" ? "Cloud Video" : "Direct";

    const loaderEl = document.createElement("div");
    loaderEl.className = "video-loader";
    loaderEl.innerHTML = '<div class="loader-ring"></div>';

    videoEl = document.createElement("video");
    videoEl.className = "video-player";
    videoEl.src = video.url;
    videoEl.playsInline = true;
    videoEl.setAttribute("webkit-playsinline", "");
    videoEl.muted = isGlobalMuted;
    videoEl.playbackRate = globalPlaybackRate;
    videoEl.loop = !autoScrollEnabled;
    videoEl.preload = "metadata";

    const fallback = document.createElement("div");
    fallback.className = "video-fallback hidden";
    fallback.innerHTML = `
      <p>ვიდეო ვერ ჩაიტვირთა. შეამოწმე ბმული ან Bucket-ის წვდომა.</p>
    `;

    function hideLoader() {
      loaderEl.classList.add("hidden");
    }

    function showLoader() {
      if (fallback.classList.contains("hidden")) {
        loaderEl.classList.remove("hidden");
      }
    }

    videoEl.addEventListener("waiting", showLoader);
    videoEl.addEventListener("loadstart", showLoader);

    videoEl.addEventListener("loadedmetadata", () => {
      fallback.classList.add("hidden");
      videoEl.playbackRate = globalPlaybackRate;
      updateTimeDisplay();
    });

    videoEl.addEventListener("loadeddata", () => {
      fallback.classList.add("hidden");
      hideLoader();
    });

    videoEl.addEventListener("canplay", hideLoader);
    videoEl.addEventListener("playing", hideLoader);

    videoEl.addEventListener("error", () => {
      hideLoader();
      fallback.classList.remove("hidden");
    });

    videoEl.addEventListener("play", syncPlayButtonIcon);
    videoEl.addEventListener("pause", syncPlayButtonIcon);

    videoEl.addEventListener("timeupdate", () => {
      updateTimeDisplay();
      if (!progressFill || !Number.isFinite(videoEl.duration) || videoEl.duration <= 0) return;
      const pct = Math.min(100, Math.max(0, (videoEl.currentTime / videoEl.duration) * 100));
      progressFill.style.width = `${pct}%`;
    });

    videoEl.addEventListener("ended", () => {
      syncPlayButtonIcon();
      markVideoAsWatched(video.id);
      if (!autoScrollEnabled) return;
      const nextSlide = scrollContainer.querySelector(`[data-index="${index + 1}"]`);
      if (nextSlide) {
        nextSlide.scrollIntoView({ behavior: "smooth" });
      }
    });

    mediaStage.appendChild(loaderEl);
    mediaStage.appendChild(videoEl);
    mediaStage.appendChild(fallback);

    seekBadge = document.createElement("div");
    seekBadge.className = "seek-feedback-badge";
    slide.appendChild(seekBadge);

    /* თხელი ოქროსფერი პროგრეს-ხაზი ვიდეოს ქვედა კიდეზე */
    progressWrap = document.createElement("div");
    progressWrap.className = "video-progress-wrap";
    progressWrap.setAttribute("role", "slider");
    progressWrap.setAttribute("aria-label", "ვიდეოს პროგრესი");

    const progressTrack = document.createElement("div");
    progressTrack.className = "video-progress-track";

    progressFill = document.createElement("div");
    progressFill.className = "video-progress-fill";

    progressTrack.appendChild(progressFill);
    progressWrap.appendChild(progressTrack);

    let isScrubbing = false;

    function seekToClientX(clientX) {
      if (!videoEl || !Number.isFinite(videoEl.duration) || videoEl.duration <= 0) return;
      const rect = progressWrap.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      videoEl.currentTime = ratio * videoEl.duration;
      progressFill.style.width = `${ratio * 100}%`;
      updateTimeDisplay();
    }

    progressWrap.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      isScrubbing = true;
      progressWrap.setPointerCapture(e.pointerId);
      seekToClientX(e.clientX);
    });

    progressWrap.addEventListener("pointermove", (e) => {
      if (!isScrubbing) return;
      e.stopPropagation();
      seekToClientX(e.clientX);
    });

    progressWrap.addEventListener("pointerup", (e) => {
      if (!isScrubbing) return;
      e.stopPropagation();
      isScrubbing = false;
    });

    progressWrap.addEventListener("click", (e) => {
      e.stopPropagation();
    });

    slide.appendChild(progressWrap);

    centerPlayBtn = document.createElement("button");
    centerPlayBtn.type = "button";
    centerPlayBtn.className = "center-play-btn";
    centerPlayBtn.textContent = "▶";
    centerPlayBtn.setAttribute("aria-label", "გაშვება");

    centerPlayBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (videoEl.paused) {
        videoEl.muted = isGlobalMuted;
        videoEl.playbackRate = globalPlaybackRate;
        videoEl.play().then(syncPlayButtonIcon).catch(syncPlayButtonIcon);
      } else {
        videoEl.pause();
        syncPlayButtonIcon();
      }
    });

    hudOverlay.appendChild(centerPlayBtn);
  }

  mediaStage.addEventListener("click", (e) => {
    if (e.target.closest("iframe")) return;
    handleSurfaceTap(e);
  });

  hudOverlay.addEventListener("click", (e) => {
    if (e.target === hudOverlay) {
      handleSurfaceTap(e);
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

  if (videoEl) {
    timeBadgeEl = document.createElement("span");
    timeBadgeEl.className = "time-badge";
    timeBadgeEl.textContent = "0:00 / 0:00";
    metaBadges.appendChild(timeBadgeEl);
  }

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

    const speedBtn = document.createElement("button");
    speedBtn.type = "button";
    speedBtn.className = "mini-btn";
    speedBtn.setAttribute("data-speed-btn", "true");
    speedBtn.title = "დაკვრის სიჩქარე";
    speedBtn.textContent = `${globalPlaybackRate}x`;
    speedBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const idx = PLAYBACK_RATES.indexOf(globalPlaybackRate);
      globalPlaybackRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
      applyGlobalPlaybackRateState();
    });
    controlsRow.appendChild(speedBtn);
  }

  const shareBtn = document.createElement("button");
  shareBtn.type = "button";
  shareBtn.className = "mini-btn";
  shareBtn.title = "ვიდეოს ბმულის გაზიარება";
  shareBtn.textContent = "Share";
  shareBtn.addEventListener("click", async (e) => {
    e.stopPropagation();
    await copyVideoShareLink(video, shareBtn);
  });
  controlsRow.appendChild(shareBtn);

  const noteBtn = document.createElement("button");
  noteBtn.type = "button";
  noteBtn.className = "mini-btn";
  noteBtn.setAttribute("data-note-btn", "true");
  noteBtn.textContent = video.takeaway && video.takeaway.trim() ? "Edit Note" : "+ Note";
  controlsRow.appendChild(noteBtn);

  if (!isSavedCard) {
    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = `mini-btn ${video.saved ? "saved" : ""}`;
    saveBtn.setAttribute("data-save-btn", "true");
    saveBtn.textContent = video.saved ? "Saved ★" : "Save ☆";
    saveBtn.addEventListener("click", async (e) => {
      e.stopPropagation();
      video.saved = !video.saved;
      syncVideoSlideUI(video);
      await upsertUserNote(video);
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
      await upsertUserNote(video);
      renderSaved();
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
    isEditingNote = true;
    hudOverlay.classList.remove("hud-hidden");
    takeawayInput.value = video.takeaway || "";
    statusEl.textContent = "";
    takeawayDisplay.classList.add("hidden");
    takeawayEditor.classList.remove("hidden");
    takeawayEditor.style.display = "flex";
    takeawayInput.focus();
  }

  function closeNoteEditor() {
    isEditingNote = false;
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
    await upsertUserNote(video);
    closeNoteEditor();
    syncVideoSlideUI(video);
    if (activeTab === "saved") {
      renderSaved();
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

  /* პირველი შესვლის მოკლე მინიშნება (3 წამით) */
  if (!isSavedCard && index === 0) {
    let hintAlreadySeen = false;
    try {
      hintAlreadySeen = localStorage.getItem(HINT_SEEN_STORAGE_KEY) === "1";
    } catch {
      hintAlreadySeen = true;
    }

    if (!hintAlreadySeen) {
      try {
        localStorage.setItem(HINT_SEEN_STORAGE_KEY, "1");
      } catch {
        // ignore storage error
      }

      hudOverlay.classList.remove("hud-hidden");
      const hintPill = document.createElement("div");
      hintPill.className = "onboarding-hint-pill";
      hintPill.textContent = "👆 დააჭირე ეკრანს მართვისთვის • ორმაგი დაჭერა: ±5 წმ";
      slide.appendChild(hintPill);

      setTimeout(() => {
        hintPill.classList.add("is-fading");
        if (!isEditingNote) {
          hudOverlay.classList.add("hud-hidden");
        }
        setTimeout(() => hintPill.remove(), 400);
      }, 3000);
    }
  }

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
        ? isAdminUser
          ? "ფიდში ჯერ ვიდეო არ არის. დააჭირე „+ Add Video“-ს და დაამატე პირველი ვიდეო."
          : "ფიდში ჯერ ვიდეო არ არის."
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
    updateBottomActionButton();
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
  applyGlobalPlaybackRateState();
  observeSlides(streamView, ".video-slide");
  updateBottomActionButton();
}

function observeSlides(container, selector) {
  const slides = container.querySelectorAll(selector);
  if (!slides.length || !("IntersectionObserver" in window)) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const isVisible = entry.isIntersecting && entry.intersectionRatio >= 0.55;
        entry.target.classList.toggle("is-active", isVisible);

        const videoId = entry.target.dataset.videoId;
        if (isVisible) {
          if (!entry.target._watchTimer && videoId) {
            entry.target._watchTimer = setTimeout(() => {
              markVideoAsWatched(videoId);
              entry.target._watchTimer = null;
            }, 1200);
          }
        } else if (entry.target._watchTimer) {
          clearTimeout(entry.target._watchTimer);
          entry.target._watchTimer = null;
        }

        const vid = entry.target.querySelector("video");
        const playBtn = entry.target.querySelector(".center-play-btn");
        if (!vid) return;

        function updateSlidePlayIcon() {
          if (!playBtn) return;
          playBtn.textContent = vid.paused ? "▶" : "❚❚";
          playBtn.setAttribute("aria-label", vid.paused ? "გაშვება" : "დაპაუზება");
        }

        if (isVisible) {
          vid.muted = isGlobalMuted;
          vid.playbackRate = globalPlaybackRate;
          const playPromise = vid.play();
          if (playPromise && typeof playPromise.then === "function") {
            playPromise
              .then(() => {
                updateSlidePlayIcon();
              })
              .catch(() => {
                if (!vid.muted) {
                  isGlobalMuted = true;
                  vid.muted = true;
                  applyGlobalMuteState();
                  vid
                    .play()
                    .then(updateSlidePlayIcon)
                    .catch(updateSlidePlayIcon);
                } else {
                  updateSlidePlayIcon();
                }
              });
          } else {
            updateSlidePlayIcon();
          }
        } else {
          vid.pause();
          updateSlidePlayIcon();
        }
      });

      updateBottomActionButton();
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
    updateBottomActionButton();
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
  applyGlobalPlaybackRateState();
  observeSlides(savedList, ".saved-card");
  updateBottomActionButton();
}

function setCategory(cat) {
  if (!cat || cat === activeCategory) return;
  clearPendingSharedVideo();
  activeCategory = cat;
  renderCategories();
  if (activeTab === "saved") {
    renderSaved();
  } else {
    renderStream();
  }
}

/* მთავარი სათაურის ლინკზე დაჭერით Stream -> All-ზე დაბრუნება და სიის განახლება */
function goToHomeStreamAll() {
  clearPendingSharedVideo();

  activeTab = "stream";
  activeCategory = "All";

  tabStream.classList.add("active");
  tabSaved.classList.remove("active");
  streamView.classList.remove("hidden");
  savedView.classList.add("hidden");

  savedList.querySelectorAll("video").forEach((v) => v.pause());
  renderCategories();
  streamView.scrollTop = 0;
  renderStream();
}

function isAnyModalOpen() {
  return Boolean(document.querySelector(".modal-backdrop:not(.hidden)"));
}

/* თითის გადასმით (Swipe) კატეგორიებს შორის გადართვა */
function setupCategorySwipeNavigation() {
  if (!appShell) return;

  let touchStartX = 0;
  let touchStartY = 0;
  let touchStartTime = 0;
  let isTrackingSwipe = false;

  appShell.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1 || isAnyModalOpen()) {
        isTrackingSwipe = false;
        return;
      }

      if (e.target.closest("#categoryBar, .video-progress-wrap, input, textarea, select")) {
        isTrackingSwipe = false;
        return;
      }

      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchStartTime = Date.now();
      isTrackingSwipe = true;
    },
    { passive: true }
  );

  appShell.addEventListener(
    "touchend",
    (e) => {
      if (!isTrackingSwipe || !e.changedTouches || e.changedTouches.length === 0) return;
      isTrackingSwipe = false;

      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      const elapsed = Date.now() - touchStartTime;

      if (elapsed > 650 || Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.35) {
        return;
      }

      const currentIndex = state.categories.indexOf(activeCategory);
      if (currentIndex === -1) return;

      if (dx < 0) {
        if (currentIndex < state.categories.length - 1) {
          setCategory(state.categories[currentIndex + 1]);
        }
      } else {
        if (currentIndex > 0) {
          setCategory(state.categories[currentIndex - 1]);
        }
      }
    },
    { passive: true }
  );
}

/* კლავიატურის მართვა კომპიუტერისთვის (Space, ↑/↓, ←/→, M) */
function setupKeyboardNavigation() {
  document.addEventListener("keydown", (e) => {
    if (isAnyModalOpen()) return;

    const activeTag = document.activeElement ? document.activeElement.tagName : "";
    if (
      activeTag === "INPUT" ||
      activeTag === "TEXTAREA" ||
      activeTag === "SELECT" ||
      (document.activeElement && document.activeElement.isContentEditable)
    ) {
      return;
    }

    const container = activeTab === "saved" ? savedList : streamView;
    const selector = activeTab === "saved" ? ".saved-card" : ".video-slide";
    const slides = Array.from(container.querySelectorAll(selector));
    const currentSlide =
      container.querySelector(`${selector}.is-active`) || slides[0] || null;
    const currentSlideIdx = currentSlide ? slides.indexOf(currentSlide) : -1;

    if (e.code === "Space") {
      if (!currentSlide) return;
      const vid = currentSlide.querySelector("video");
      if (!vid) return;
      e.preventDefault();
      if (vid.paused) {
        vid.muted = isGlobalMuted;
        vid.playbackRate = globalPlaybackRate;
        vid.play().catch(() => {});
      } else {
        vid.pause();
      }
      return;
    }

    if (e.key === "ArrowDown") {
      if (currentSlideIdx !== -1 && currentSlideIdx < slides.length - 1) {
        e.preventDefault();
        slides[currentSlideIdx + 1].scrollIntoView({ behavior: "smooth" });
      }
      return;
    }

    if (e.key === "ArrowUp") {
      if (currentSlideIdx > 0) {
        e.preventDefault();
        slides[currentSlideIdx - 1].scrollIntoView({ behavior: "smooth" });
      }
      return;
    }

    if (e.key === "ArrowRight") {
      const catIdx = state.categories.indexOf(activeCategory);
      if (catIdx !== -1 && catIdx < state.categories.length - 1) {
        e.preventDefault();
        setCategory(state.categories[catIdx + 1]);
      }
      return;
    }

    if (e.key === "ArrowLeft") {
      const catIdx = state.categories.indexOf(activeCategory);
      if (catIdx > 0) {
        e.preventDefault();
        setCategory(state.categories[catIdx - 1]);
      }
      return;
    }

    if (e.key === "m" || e.key === "M") {
      e.preventDefault();
      isGlobalMuted = !isGlobalMuted;
      applyGlobalMuteState();
      if (currentSlide) {
        const vid = currentSlide.querySelector("video");
        if (vid && !isGlobalMuted && !vid.paused) {
          vid.play().catch(() => {});
        }
      }
    }
  });
}

function switchTab(tab) {
  clearPendingSharedVideo();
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

function openAddVideoModal() {
  if (!isAdminUser) {
    openAuthModal();
    setAuthModalMode("login");
    return;
  }
  syncCategorySelect();
  formErrorText.classList.add("hidden");
  fileUploadLabel.textContent = "📁 აირჩიე ვიდეო ფაილი მოწყობილობიდან";
  addVideoModal.classList.remove("hidden");
  videoTitleInput.focus();
}

function closeAddVideoModal() {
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
setupCategorySwipeNavigation();
setupKeyboardNavigation();

if (brandHomeLink) {
  brandHomeLink.addEventListener("click", (e) => {
    e.preventDefault();
    goToHomeStreamAll();
  });
}

/* ვიდეოს რედაქტირების მოდალის მოვლენები (Admin) */
closeEditModalBtn.addEventListener("click", closeEditVideoModal);
cancelEditModalBtn.addEventListener("click", closeEditVideoModal);

editVideoModal.addEventListener("click", (e) => {
  if (e.target === editVideoModal) {
    closeEditVideoModal();
  }
});

editVideoForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  editFormErrorText.classList.add("hidden");

  if (!isAdminUser || !targetEditVideoId) return;

  const video = state.videos.find((v) => v.id === targetEditVideoId);
  if (!video) {
    closeEditVideoModal();
    return;
  }

  const nextTitle = editVideoTitleInput.value.trim();
  const nextCategory = editVideoCategorySelect.value || video.category;
  const nextTakeaway = editVideoTakeawayInput.value.trim();

  if (!nextTitle) {
    editFormErrorText.textContent = "სათაური აუცილებელია.";
    editFormErrorText.classList.remove("hidden");
    return;
  }

  submitEditVideoBtn.disabled = true;
  submitEditVideoBtn.textContent = "ინახება...";

  try {
    await updateVideoAsAdmin(video, {
      title: nextTitle,
      category: nextCategory,
      takeaway: nextTakeaway,
    });

    closeEditVideoModal();
    if (activeTab === "saved") {
      renderSaved();
    } else {
      renderStream();
    }
  } catch (err) {
    editFormErrorText.textContent = `შეცდომა: ${err.message || "განახლება ვერ მოხერხდა."}`;
    editFormErrorText.classList.remove("hidden");
  } finally {
    submitEditVideoBtn.disabled = false;
    submitEditVideoBtn.textContent = "შენახვა";
  }
});

/* ვიდეოს შენახვის მოდალის მოვლენები */
closeSaveModalBtn.addEventListener("click", closeSaveVideoModal);
cancelSaveModalBtn.addEventListener("click", closeSaveVideoModal);

saveVideoModal.addEventListener("click", (e) => {
  if (e.target === saveVideoModal) {
    closeSaveVideoModal();
  }
});

saveVideoForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!targetSaveVideoId) return;

  const video = state.videos.find((v) => v.id === targetSaveVideoId);
  if (!video) {
    closeSaveVideoModal();
    return;
  }

  video.saved = true;
  video.takeaway = saveModalNoteInput.value.trim();

  closeSaveVideoModal();
  syncVideoSlideUI(video);
  await upsertUserNote(video);

  if (activeTab === "saved") {
    renderSaved();
  }
});

unsaveFromModalBtn.addEventListener("click", async () => {
  if (!targetSaveVideoId) return;

  const video = state.videos.find((v) => v.id === targetSaveVideoId);
  if (!video) {
    closeSaveVideoModal();
    return;
  }

  video.saved = false;
  closeSaveVideoModal();
  syncVideoSlideUI(video);
  await upsertUserNote(video);

  if (activeTab === "saved") {
    renderSaved();
  }
});

/* ავტორიზაციის მოვლენები */
authMenuBtn.addEventListener("click", openAuthModal);
closeAuthModalBtn.addEventListener("click", closeAuthModal);
cancelAuthModalBtn.addEventListener("click", closeAuthModal);
closeAccountDoneBtn.addEventListener("click", closeAuthModal);

authModal.addEventListener("click", (e) => {
  if (e.target === authModal) {
    closeAuthModal();
  }
});

authTabLogin.addEventListener("click", () => setAuthModalMode("login"));
authTabRegister.addEventListener("click", () => setAuthModalMode("register"));

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authErrorText.classList.add("hidden");
  authSuccessText.classList.add("hidden");

  if (!sbClient) {
    authErrorText.textContent = "Supabase კავშირი ვერ მოიძებნა.";
    authErrorText.classList.remove("hidden");
    return;
  }

  const email = authEmailInput.value.trim();
  const password = authPasswordInput.value;

  if (!email || !password) {
    authErrorText.textContent = "შეავსე ელ-ფოსტა და პაროლი.";
    authErrorText.classList.remove("hidden");
    return;
  }

  authSubmitBtn.disabled = true;
  const originalLabel = authSubmitBtn.textContent;
  authSubmitBtn.textContent = "მოიცადე...";

  try {
    if (authModalMode === "register") {
      const { data, error } = await sbClient.auth.signUp({ email, password });
      if (error) throw error;

      if (data && data.session) {
        await applyAuthSession(data.session);
        closeAuthModal();
      } else {
        authSuccessText.textContent =
          "რეგისტრაცია შესრულდა! შეამოწმე ელ-ფოსტა ან შედი შენი პაროლით.";
        authSuccessText.classList.remove("hidden");
      }
    } else {
      const { data, error } = await sbClient.auth.signInWithPassword({
        email,
        password,
      });
      if (error) throw error;

      await applyAuthSession(data.session);
      closeAuthModal();
    }
  } catch (err) {
    authErrorText.textContent = err.message || "ავტორიზაცია ვერ მოხერხდა.";
    authErrorText.classList.remove("hidden");
  } finally {
    authSubmitBtn.disabled = false;
    authSubmitBtn.textContent = originalLabel;
  }
});

logoutBtn.addEventListener("click", async () => {
  if (sbClient) {
    await sbClient.auth.signOut();
  }
  await applyAuthSession(null);
  closeAuthModal();
});

/* კატეგორიები და ნავიგაცია */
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

addCategoryBtn.addEventListener("click", async () => {
  if (!isAdminUser) return;
  const name = prompt("ახალი კატეგორიის სახელი:");
  if (!name) return;
  const trimmed = name.trim();
  if (!trimmed) return;
  const exists = state.categories.some((c) => c.toLowerCase() === trimmed.toLowerCase());
  if (!exists) {
    state.categories.push(trimmed);
    saveCachedState();
    saveCategoryToSupabase(trimmed);
  }
  setCategory(trimmed);
});

tabStream.addEventListener("click", () => switchTab("stream"));
tabSaved.addEventListener("click", () => switchTab("saved"));

autoScrollBtn.addEventListener("click", () => {
  autoScrollEnabled = !autoScrollEnabled;
  autoScrollBtn.classList.toggle("active", autoScrollEnabled);
  autoScrollBtn.textContent = autoScrollEnabled ? "Auto: ON" : "Auto: OFF";
  document.querySelectorAll("video").forEach((vid) => {
    vid.loop = !autoScrollEnabled;
  });
});

savedSearchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderSaved();
});

/* ქვედა მთავარი ღილაკი: ადმინისთვის Add Video, მომხმარებლისთვის ვიდეოს შენახვა + ჩანიშვნა */
bottomActionBtn.addEventListener("click", () => {
  if (isAdminUser) {
    openAddVideoModal();
    return;
  }

  const currentVideo = getCurrentActiveVideo();
  if (currentVideo) {
    openSaveVideoModal(currentVideo);
  }
});

videoUrlInput.addEventListener("input", () => {
  if (videoUrlInput.value.trim() && videoFileInput.value) {
    videoFileInput.value = "";
    fileUploadLabel.textContent = "📁 აირჩიე ვიდეო ფაილი მოწყობილობიდან";
  }
});

videoFileInput.addEventListener("change", () => {
  const file = videoFileInput.files && videoFileInput.files[0];
  if (file) {
    videoUrlInput.value = "";
    fileUploadLabel.textContent = `✅ არჩეულია: ${file.name}`;
    if (!videoTitleInput.value.trim()) {
      videoTitleInput.value = file.name.replace(/\.[^/.]+$/, "");
    }
  } else {
    fileUploadLabel.textContent = "📁 აირჩიე ვიდეო ფაილი მოწყობილობიდან";
  }
});

closeAddModalBtn.addEventListener("click", closeAddVideoModal);
cancelAddModalBtn.addEventListener("click", closeAddVideoModal);

addVideoModal.addEventListener("click", (e) => {
  if (e.target === addVideoModal) {
    closeAddVideoModal();
  }
});

addVideoForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  formErrorText.classList.add("hidden");

  if (!isAdminUser) {
    formErrorText.textContent = "ვიდეოს დამატება შეუძლია მხოლოდ ადმინს.";
    formErrorText.classList.remove("hidden");
    return;
  }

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

  if (!file && isYouTubeVideo(rawUrl)) {
    formErrorText.textContent =
      "YouTube ბმულები გამორთულია — ატვირთე ვიდეო მოწყობილობიდან ან ჩასვი Google Drive / .mp4 ბმული.";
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
    await insertNewVideoAsAdmin(newVideo);
    if (takeaway.length > 0) {
      await upsertUserNote(newVideo);
    }
    closeAddVideoModal();
    activeCategory = "";
    setCategory("All");
  } catch (err) {
    formErrorText.textContent = `შეცდომა: ${err.message || "შენახვა ვერ მოხერხდა."}`;
    formErrorText.classList.remove("hidden");
  } finally {
    submitVideoBtn.disabled = false;
    submitVideoBtn.textContent = "შენახვა ფიდში";
  }
});

/* საწყისი ინიციალიზაცია და PWA Service Worker-ის რეგისტრაცია */
async function initApp() {
  setupInstallableManifest();

 if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sqrole/sw.js", { scope: "/sqrole/" }).catch(() => {});
  }

  updateRoleUI();
  renderCategories();
  updateSavedCount();
  renderStream();

  if (sbClient) {
    const { data } = await sbClient.auth.getSession();
    await applyAuthSession(data ? data.session : null);

    sbClient.auth.onAuthStateChange(async (_event, session) => {
      await applyAuthSession(session);
    });
  } else {
    await syncFromSupabase();
  }
}

initApp();