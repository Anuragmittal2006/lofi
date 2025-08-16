import express from "express";
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
import { Innertube } from "youtubei.js";   // 👈 ADD THIS

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// init youtubei.js client once
let yt;
(async () => {
  yt = await Innertube.create();
})();

// Helper: run yt-dlp and return parsed JSON
function runYtDlp(args) {
  return new Promise((resolve, reject) => {
    const p = spawn("python", ["-m", "yt_dlp", "-J", ...args]);
    let out = "", err = "";

    p.stdout.on("data", d => (out += d.toString()));
    p.stderr.on("data", d => (err += d.toString()));
    p.on("close", code => {
      if (code === 0) {
        try {
          resolve(JSON.parse(out));
        } catch (e) {
          reject(e);
        }
      } else reject(new Error(err || "yt-dlp failed"));
    });
  });
}

// 🎵 Stream endpoint
app.get("/stream", (req, res) => {
  const url = req.query.url;
  if (!url) return res.status(400).send("Missing url");

  const ytdlp = spawn("python", ["-m", "yt_dlp", "-f", "bestaudio", "-o", "-", url]);

  res.setHeader("Content-Type", "audio/webm");
  ytdlp.stdout.pipe(res);

  const cleanup = () => {
    try { ytdlp.kill("SIGKILL"); } catch {}
    if (!res.writableEnded) res.end();
  };

  req.on("close", cleanup);
  req.on("error", cleanup);
  ytdlp.on("error", cleanup);
  ytdlp.stderr.on("data", d => console.log("[yt-dlp]", d.toString().trim()));
});

// 📀 Probe endpoint (single URL → get info)
app.get("/probe", async (req, res) => {
  try {
    const url = req.query.url;
    if (!url) return res.status(400).json({ error: "Missing url" });

    const info = await runYtDlp([url]);
    res.json({
      title: info.title || "Unknown",
      thumbnail: info.thumbnail || info.thumbnails?.[0]?.url || "",
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// 🔍 Superfast search (youtubei.js)
app.get("/search", async (req, res) => {
  try {
    const q = req.query.q;
    if (!q) return res.status(400).json({ error: "Missing query" });

    if (!yt) yt = await Innertube.create();  // lazy init if needed

    const search = await yt.search(q, { type: "video" }); // only videos
    const results = search.videos.slice(0, 10).map(v => ({
      title: v.title.text,
      url: `https://www.youtube.com/watch?v=${v.id}`,
      thumbnail: v.thumbnails[0]?.url || ""
    }));

    res.json(results);
  } catch (e) {
    console.error("Search error:", e);
    res.status(500).json({ error: e.message });
  }
});
// 🔮 Simple recommendation: search YouTube for the title + "official"
app.get("/recommend", async (req, res) => {
  try {
    const q = req.query.q;
    if (!q) return res.status(400).json({ error: "Missing query" });

    if (!yt) yt = await Innertube.create();
    const search = await yt.search(q, { type: "video" });

    const results = search.videos.slice(0, 10).map(v => ({
      title: v.title.text,
      url: `https://www.youtube.com/watch?v=${v.id}`,
      thumbnail: v.thumbnails[0]?.url || ""
    }));

    res.json(results);
  } catch (e) {
    console.error("Recommend error:", e);
    res.status(500).json({ error: e.message });
  }
});


app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const PORT = process.env.PORT || 5173;
app.listen(PORT, () => {
  console.log(`▶ Music player running at http://localhost:${PORT}`);
});
