const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const resultsDiv = document.getElementById("results");

const urlInput = document.getElementById("urlInput");
const addBtn = document.getElementById("addBtn");
const list = document.getElementById("list");
const player = document.getElementById("player");
const nowThumb = document.getElementById("nowThumb");
const nowTitle = document.getElementById("nowTitle");
const playPauseBtn = document.getElementById("playPauseBtn");
const nextBtn = document.getElementById("nextBtn");
const prevBtn = document.getElementById("prevBtn");
const shuffleBtn = document.getElementById("shuffleBtn");
const repeatBtn = document.getElementById("repeatBtn");
const seek = document.getElementById("seek");
const vol = document.getElementById("vol");

let queue = JSON.parse(localStorage.getItem("queue") || "[]");
let idx = Number(localStorage.getItem("idx") || -1);
let shuffle = localStorage.getItem("shuffle") === "1";
let repeat = localStorage.getItem("repeat") || "off"; // off | one | all

// UI toggles
function updateModeButtons() {
  shuffleBtn.style.background = shuffle ? "#2c7bf7" : "#1b64f2";
  repeatBtn.textContent = repeat === "one" ? "🔂" : "🔁";
  repeatBtn.style.background = repeat !== "off" ? "#2c7bf7" : "#1b64f2";
}
updateModeButtons();

// Render playlist
function render() {
  list.innerHTML = "";
  queue.forEach((item, i) => {
    const li = document.createElement("li");
    if (i === idx) li.classList.add("active");
    const im = document.createElement("img");
    im.src = item.thumbnail || "";
    const tt = document.createElement("div");
    tt.className = "li-title";
    tt.textContent = item.title || item.url;

    li.appendChild(im);
    li.appendChild(tt);

    li.addEventListener("click", () => playIndex(i));
    li.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      // Remove item
      queue.splice(i, 1);
      if (idx >= queue.length) idx = queue.length - 1;
      persist();
      render();
    });

    list.appendChild(li);
  });
}
render();

function persist() {
  localStorage.setItem("queue", JSON.stringify(queue));
  localStorage.setItem("idx", String(idx));
  localStorage.setItem("shuffle", shuffle ? "1" : "0");
  localStorage.setItem("repeat", repeat);
}

// Add by URL → probe to get title/thumbnail
async function addUrl() {
  const url = urlInput.value.trim();
  if (!url) return;

  addBtn.disabled = true;
  addBtn.textContent = "Adding...";
  try {
    const r = await fetch(`/probe?url=${encodeURIComponent(url)}`);
    const info = await r.json();

    const item = {
      url,
      title: info.title || url,
      thumbnail: info.thumbnail || ""
    };
    queue.push(item);
    persist();
    render();

    if (idx === -1) {
      playIndex(0);
    }
  } catch (e) {
    alert("Failed to add: " + e.message);
  } finally {
    addBtn.disabled = false;
    addBtn.textContent = "Add";
    urlInput.value = "";
  }
}



// Playback controls
function setNow(item) {
  nowTitle.textContent = item?.title || "Playing…";
  nowThumb.src = item?.thumbnail || "";
}

function playIndex(i) {
  if (i < 0 || i >= queue.length) return;
  idx = i;
  persist();
  const item = queue[idx];
  setNow(item);

  player.src = `/stream?url=${encodeURIComponent(item.url)}`;
  player.play().catch(err => {
    console.warn("Autoplay blocked, tap ▶", err);
  });
  render();
  playPauseBtn.textContent = "⏸";
}

function next() {
  if (shuffle && queue.length > 1) {
    let r;
    do { r = Math.floor(Math.random() * queue.length); } while (r === idx);
    playIndex(r);
    return;
  }
  if (idx < queue.length - 1) playIndex(idx + 1);
  else if (repeat === "all") playIndex(0);
}

function prev() {
  if (player.currentTime > 3) {
    player.currentTime = 0;
    return;
  }
  if (idx > 0) playIndex(idx - 1);
  else if (repeat === "all") playIndex(queue.length - 1);
}

playPauseBtn.addEventListener("click", () => {
  if (player.paused) player.play(), playPauseBtn.textContent = "⏸";
  else player.pause(), playPauseBtn.textContent = "▶";
});
nextBtn.addEventListener("click", next);
prevBtn.addEventListener("click", prev);

shuffleBtn.addEventListener("click", () => {
  shuffle = !shuffle;
  updateModeButtons();
  persist();
});
repeatBtn.addEventListener("click", () => {
  repeat = repeat === "off" ? "all" : repeat === "all" ? "one" : "off";
  updateModeButtons();
  persist();
});

// Seek + volume
player.addEventListener("timeupdate", () => {
  if (player.duration) {
    seek.value = Math.floor((player.currentTime / player.duration) * 100);
  }
});
seek.addEventListener("input", () => {
  if (player.duration) {
    player.currentTime = (seek.value / 100) * player.duration;
  }
});

// Auto next / repeat-one
player.addEventListener("ended", () => {
  if (repeat === "one") playIndex(idx);
  else next();
});

// Auto-restore last session
if (queue.length && idx >= 0 && idx < queue.length) {
  setNow(queue[idx]);
}

// Background playback tips (desktop browsers keep playing in background tabs)
document.addEventListener("visibilitychange", () => {
  // nothing; just documenting that background tab will continue on desktop
});
function persist() {
  localStorage.setItem("queue", JSON.stringify(queue));
  localStorage.setItem("idx", idx);
}

function renderQueue() {
  list.innerHTML = "";
  queue.forEach((item, i) => {
    const li = document.createElement("li");
    if (i === idx) li.classList.add("active");
    li.innerHTML = `<img src="${item.thumbnail}" /><span>${item.title}</span>`;
    li.onclick = () => playIndex(i);
    list.appendChild(li);
  });
}
renderQueue();

function setNow(item) {
  nowTitle.textContent = item.title;
  nowThumb.src = item.thumbnail;
}

function playIndex(i, source = "playlist", directItem = null) {
  let item;

  if (directItem) {
    item = directItem;
  } else {
    if (i < 0 || i >= queue.length) return;
    idx = i;
    persist();
    item = queue[idx];
  }

  setNow(item);
   playPauseBtn.textContent = ""; // remove ▶/⏸
  playPauseBtn.classList.add("loading");
  player.src = `/stream?url=${encodeURIComponent(item.url)}`;
   player.play().then(() => {
    playPauseBtn.classList.remove("loading");
    playPauseBtn.textContent = "⏸";
  }).catch(err => {
    console.warn("Autoplay blocked, tap ▶", err);
    playPauseBtn.classList.remove("loading");
    playPauseBtn.textContent = "▶";
  });
  if (!directItem) renderQueue(); // only render queue if playing from playlist
  populateUpNext(item);
}


playPauseBtn.onclick = async () => {
  if (player.paused) {
    try {
      await player.play();
      playPauseBtn.classList.remove("loading");
      playPauseBtn.textContent = "⏸";
    } catch (err) {
      console.warn("Play interrupted:", err);
      playPauseBtn.classList.remove("loading");
      playPauseBtn.textContent = "▶";
    }
  } else {
    player.pause();
    playPauseBtn.textContent = "▶";
    playPauseBtn.classList.remove("loading");
  }
};

nextBtn.onclick = () => playIndex((idx + 1) % queue.length);
prevBtn.onclick = () => playIndex((idx - 1 + queue.length) % queue.length);

player.ontimeupdate = () => {
  if (player.duration) seek.value = (player.currentTime / player.duration) * 100;
};
seek.oninput = () => {
  if (player.duration) player.currentTime = (seek.value / 100) * player.duration;
};


// 🔍 Search logic
async function search() {
  resultsDiv.innerHTML = "Searching...";
  const q = searchInput.value.trim();
  if (!q) return;
  const r = await fetch(`/search?q=${encodeURIComponent(q)}`);
  const data = await r.json();
  resultsDiv.innerHTML = "";

  data.forEach(item => {
    const div = document.createElement("div");
    div.className = "result";

    // Thumbnail
    const thumb = document.createElement("img");
    thumb.src = item.thumbnail;

    // Title
    const title = document.createElement("span");
    title.textContent = item.title;

    // Add button
    const addBtn = document.createElement("button");
    addBtn.textContent = "+";
    addBtn.className = "add-btn";

    // ▶ Click on song = Play instantly
   // ▶ Click on song = Play instantly (without adding to playlist)
div.onclick = () => {
  playIndex(0, "search", item); // direct play, don't add to queue
  resultsDiv.innerHTML = "";
  searchInput.value = "";
};


    // ➕ Click on add button = only add to playlist
    addBtn.onclick = (e) => {
      e.stopPropagation(); // prevent triggering play
      queue.push(item);
      persist();
      renderQueue();
    };
const addBtn2 = document.getElementById("addBtn2");
 addBtn2.onclick = (e) => {
      e.stopPropagation(); // prevent triggering play
      queue.push(item);
      persist();
      renderQueue();
    };
    div.appendChild(thumb);
    div.appendChild(title);
    div.appendChild(addBtn);
    resultsDiv.appendChild(div);
  });
}
searchInput.addEventListener("input", () => {
  if (searchInput.value.trim() === "") {
    resultsDiv.innerHTML = "";
  }
});

searchBtn.onclick = search;
searchInput.addEventListener("keydown", e => { if (e.key === "Enter") search(); });

// Restore last session
if (queue.length && idx >= 0) setNow(queue[idx]);

const tabButtons = document.querySelectorAll(".tab-btn");
const tabContents = document.querySelectorAll(".tab-content");

tabButtons.forEach(btn=>{
  btn.addEventListener("click", ()=>{
    // toggle active button
    tabButtons.forEach(b=>b.classList.remove("active"));
    btn.classList.add("active");

    // toggle active content
    const target = btn.dataset.tab;
    tabContents.forEach(tc=>tc.classList.remove("active"));
    document.getElementById(target).classList.add("active");
  });
});
let upNext = []; // current recommendations / next songs
const nextList = document.getElementById("nextList");

function renderUpNext() {
  nextList.innerHTML = "";
  upNext.forEach((item, i) => {
    const li = document.createElement("li");
    li.innerHTML = `<img src="${item.thumbnail}" /><span>${item.title}</span>`;
    li.onclick = () => {
      queue.push(item);
      persist();
      renderQueue();
      playIndex(queue.length - 1);
    };
    nextList.appendChild(li);
  });
}
async function populateUpNext(item) {
  nextList.innerHTML = "Loading recommendations...";

  try {
    const keywords = item.title.split(" ").slice(0, 3).join(" "); // first 3 words
    const res = await fetch(`/recommend?q=${encodeURIComponent(keywords)}`);
    const data = await res.json();

    nextList.innerHTML = "";
    data.forEach(song => {
      const li = document.createElement("li");
      li.textContent = song.title;
      li.onclick = () => {
        queue.push(song);
        persist();
        renderQueue();
        playIndex(queue.length - 1);
      };
      nextList.appendChild(li);
    });
  } catch (e) {
    nextList.innerHTML = "Failed to load recommendations.";
    console.error(e);
  }
}