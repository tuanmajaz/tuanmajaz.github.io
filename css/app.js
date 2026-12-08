/* Shofwan Faza — Portfolio app. Tanpa library, aman dari XSS (semua teks lewat textContent). */
(function () {
  "use strict";

  var CONTACT = {
    wa: "https://wa.me/6285722879959?text=" + encodeURIComponent("Halo faza, saya tertarik bekerja sama"),
    mail: "mailto:kolega.sunda@gmail.com?subject=" + encodeURIComponent("Inquiry Kerja Sama")
  };
  var STORE_KEY = "shofwan_porto_v1";
  /* Mode "full" = dibuka dari komputer (video asli tersedia). Mode "online" = di hosting, hanya klip preview ringan.
     Bisa dipaksa lewat window.SITE_MODE di js/data.js ("full" / "online"); default otomatis. */
  var MODE = window.SITE_MODE === "full" || window.SITE_MODE === "online" ? window.SITE_MODE : (location.protocol === "file:" ? "full" : "online");
  var CAN_HOVER = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var CATS = ["Documentary", "Social Media", "Event", "Commercial"];
  var BASE = (window.PORTFOLIO || []).map(function (p) { return Object.assign({ mine: false }, p); });
  var mine = loadMine();
  var currentFilter = "all";
  var lastFocus = null;

  /* ---------- helpers ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "text") n.textContent = v;
      else if (k === "class") n.className = v;
      else n.setAttribute(k, v === true ? "" : v);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function svg(path, vb) {
    var ns = "http://www.w3.org/2000/svg";
    var s = document.createElementNS(ns, "svg");
    s.setAttribute("viewBox", vb || "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    var p = document.createElementNS(ns, "path"); p.setAttribute("d", path); p.setAttribute("fill", "currentColor");
    s.appendChild(p); return s;
  }
  function toast(msg) {
    var t = $("#toast"); t.textContent = msg; t.classList.add("is-on");
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove("is-on"); }, 2400);
  }

  /* URL aman: hanya http(s) atau path relatif tanpa skema (mis. "video.mp4"). Menolak javascript:, data:, dll. */
  function safeUrl(raw) {
    var v = String(raw || "").trim();
    if (!v) return "";
    if (/^https?:\/\//i.test(v)) {
      try { var u = new URL(v); return (u.protocol === "http:" || u.protocol === "https:") ? u.href : ""; } catch (e) { return ""; }
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(v) || v.indexOf("//") === 0 || /[<>"']/.test(v)) return "";
    return v;
  }
  function localSrc(file) { return encodeURI(file).replace(/#/g, "%23").replace(/\?/g, "%3F"); }
  function youtubeId(url) {
    if (!url) return "";
    var m = String(url).match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : "";
  }
  function isVideoFile(u) { return /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(u || ""); }
  function isImage(u) { return /\.(jpe?g|png|webp|gif|avif)(\?.*)?$/i.test(u || ""); }
  function previewFor(p) {
    if (!p.mine) return "assets/preview/" + p.thumb.replace(/\.jpg$/, ".mp4");
    if (isVideoFile(p.video)) return /^https?:/i.test(p.video) ? p.video : localSrc(p.video);
    return "";
  }

  /* ---------- storage ---------- */
  function loadMine() {
    try {
      var data = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
      if (!Array.isArray(data)) return [];
      return data.filter(function (p) { return p && typeof p.id === "string" && typeof p.title === "string"; })
        .map(function (p) {
          return {
            id: p.id, mine: true,
            title: String(p.title).slice(0, 90),
            category: CATS.indexOf(p.category) > -1 ? p.category : "Event",
            client: String(p.client || "").slice(0, 60),
            summary: String(p.summary || "").slice(0, 280),
            tags: Array.isArray(p.tags) ? p.tags.map(String).slice(0, 8) : [],
            video: safeUrl(p.video), thumbUrl: safeUrl(p.thumbUrl),
            orientation: p.orientation === "portrait" ? "portrait" : "landscape",
            created: p.created || 0
          };
        });
    } catch (e) { return []; }
  }
  function saveMine() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(mine)); return true; }
    catch (e) { toast("Gagal menyimpan: penyimpanan browser penuh atau diblokir."); return false; }
  }
  function allItems() { return mine.slice().sort(function (a, b) { return b.created - a.created; }).concat(BASE); }

  /* ---------- contact links ---------- */
  $all(".js-wa").forEach(function (a) { a.href = CONTACT.wa; });
  $all(".js-mail").forEach(function (a) { a.href = CONTACT.mail; });
  $("#year").textContent = new Date().getFullYear();

  /* ---------- render ---------- */
  function thumbFor(p) {
    if (!p.mine) return "assets/thumbs/" + p.thumb;
    if (p.thumbUrl) return p.thumbUrl;
    var yt = youtubeId(p.video);
    if (yt) return "https://i.ytimg.com/vi/" + yt + "/hqdefault.jpg";
    if (isImage(p.video)) return p.video;
    return "";
  }

  function isPortrait(p) { return p.mine ? p.orientation === "portrait" : !!p.vertical; }

  function card(p) {
    var portrait = isPortrait(p);
    var thumb = thumbFor(p);
    var media = el("button", { class: "card__media", type: "button", "aria-label": "Putar " + p.title });
    if (thumb) {
      var img = el("img", { src: thumb, alt: "", loading: "lazy", decoding: "async", referrerpolicy: "no-referrer" });
      img.addEventListener("error", function () { img.replaceWith(el("span", { class: "card__noimg", text: p.title })); });
      media.appendChild(img);
    } else {
      media.appendChild(el("span", { class: "card__noimg", text: p.title }));
    }
    var pv = previewFor(p);
    if (pv && !REDUCED) {
      var vid = el("video", { class: "card__preview", muted: true, loop: true, playsinline: true, preload: "none", "aria-hidden": "true", tabindex: "-1" });
      vid.muted = true; vid.dataset.src = pv;
      vid.addEventListener("error", function () { vid.remove(); });
      media.appendChild(vid);
      if (CAN_HOVER) {
        media.addEventListener("mouseenter", function () { startPreview(media); });
        media.addEventListener("mouseleave", function () { stopPreview(media); });
        media.addEventListener("focus", function () { startPreview(media); });
        media.addEventListener("blur", function () { stopPreview(media); });
      } else if (touchIO) { touchIO.observe(media); }
    }
    var play = el("span", { class: "card__play" }); play.appendChild(svg("M8 5v14l11-7z")); media.appendChild(play);
    if (p.duration) media.appendChild(el("span", { class: "card__badge", text: p.duration }));
    media.setAttribute("data-tc", "BEST SCENE" + (p.duration ? " · " + p.duration : ""));
    media.addEventListener("click", function () { openPlayer(p); });

    var title = el("h3", { class: "card__title" });
    if (p.mine) title.appendChild(el("span", { class: "mine-flag", text: "Baru" }));
    title.appendChild(document.createTextNode(p.title));
    var body = el("div", { class: "card__body" }, [
      title,
      el("p", { class: "card__meta", text: [p.category, p.client].filter(Boolean).join(" · ") }),
      p.summary ? el("p", { class: "card__sum", text: p.summary }) : null,
      p.tags && p.tags.length ? el("p", { class: "card__tags", text: p.tags.join(" · ") }) : null
    ]);
    if (p.mine) {
      var edit = el("button", { type: "button", class: "pill pill--sm", text: "Edit" });
      var del = el("button", { type: "button", class: "pill pill--sm pill--danger", text: "Hapus" });
      edit.addEventListener("click", function () { openForm(p); });
      del.addEventListener("click", function () { removeItem(p); });
      body.appendChild(el("div", { class: "card__actions" }, [edit, del]));
    }
    return el("article", { class: "card " + (portrait ? "card--portrait" : "card--landscape") + (p.mine ? " card--mine" : "") }, [media, body]);
  }

  /* ---------- hover / scroll preview ---------- */
  function startPreview(media) {
    var v = media.querySelector(".card__preview"); if (!v) return;
    if (!v.getAttribute("src")) v.src = v.dataset.src;
    v.currentTime = 0;
    var pr = v.play();
    media.classList.add("is-previewing");
    if (pr && pr.catch) pr.catch(function () { media.classList.remove("is-previewing"); });
  }
  function stopPreview(media) {
    var v = media.querySelector(".card__preview"); if (!v) return;
    v.pause(); media.classList.remove("is-previewing");
  }
  /* Di HP (tanpa kursor): putar otomatis kartu yang sedang berada di tengah layar. */
  var touchIO = (!CAN_HOVER && "IntersectionObserver" in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (en) { if (en.isIntersecting) startPreview(en.target); else stopPreview(en.target); });
  }, { rootMargin: "-35% 0px -35% 0px", threshold: 0 }) : null;

  var SECTIONS = [
    { title: "Short / Vertical / Reels", sub: "Konten portrait 9:16 untuk Reels, TikTok & Shorts", test: function (p) { return isPortrait(p); } },
    { title: "Social Media", sub: "Konten kampanye dan video pendek", test: function (p) { return p.category === "Social Media"; } },
    { title: "Documentary", sub: "Dokumenter, profil, dan cerita lapangan", test: function (p) { return p.category === "Documentary"; } },
    { title: "Commercial", sub: "Profil usaha dan video komersial", test: function (p) { return p.category === "Commercial"; } },
    { title: "After Movie & Event", sub: "Film kenangan, recap, dan dokumentasi acara", test: function (p) { return p.category === "Event" && !hasTag(p, "teaser"); } },
    { title: "Teaser", sub: "Teaser singkat sebelum film utama dirilis", test: function (p) { return p.category === "Event" && hasTag(p, "teaser"); } }
  ];
  var INITIAL = { portrait: 6, landscape: 6 };
  var expanded = {};
  function hasTag(p, t) { return (p.tags || []).some(function (x) { return String(x).toLowerCase() === t; }); }

  var ORDER = [];
  function render() {
    var root = $("#sections"); root.textContent = ""; ORDER = [];
    var items = allItems().filter(function (p) {
      if (currentFilter === "all") return true;
      if (currentFilter === "mine") return p.mine;
      return p.category === currentFilter;
    });
    var groups = SECTIONS.map(function () { return []; });
    items.forEach(function (p) {
      for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].test(p)) { groups[i].push(p); return; }
    });
    groups.forEach(function (list, i) {
      if (!list.length) return;
      var sec = SECTIONS[i];
      var portrait = i === 0;
      var limit = INITIAL[portrait ? "portrait" : "landscape"];
      var open = expanded[sec.title] || list.length <= limit;
      var n = list.length;
      var box = el("div", { class: portrait ? "row-portrait" : "grid-land " + (n === 1 ? "n1" : n === 2 ? "n2" : "feature") });
      list.forEach(function (p, k) {
        ORDER.push(p);
        var c = card(p);
        if (!open && k >= limit) c.hidden = true;
        c.style.animationDelay = Math.min(k, 8) * 40 + "ms";
        box.appendChild(c);
      });
      var trackNo = root.children.length + 1;
      var wrap = el("section", { class: "sec", "aria-label": sec.title }, [
        el("span", { class: "sec__num", text: "V" + trackNo + " · TRACK " + (trackNo < 10 ? "0" : "") + trackNo }),
        el("h2", { class: "h-sec", text: sec.title }),
        el("p", { class: "sec__sub", text: sec.sub + " · " + n + " karya" }),
        box
      ]);
      if (!open) {
        var more = el("button", { type: "button", class: "pill pill--dark pill--sm sec__more", text: "Lihat semua (" + n + ")" });
        more.addEventListener("click", function () {
          expanded[sec.title] = true;
          $all(".card[hidden]", box).forEach(function (c) { c.hidden = false; });
          more.remove();
        });
        wrap.appendChild(more);
      }
      root.appendChild(wrap);
    });
    $("#empty").hidden = items.length > 0;
    updateCounts();
  }

  function updateCounts() {
    var all = allItems();
    $all(".filter").forEach(function (b) {
      var f = b.getAttribute("data-filter");
      var n = f === "all" ? all.length : f === "mine" ? mine.length : all.filter(function (p) { return p.category === f; }).length;
      $(".count", b).textContent = n;
      if (f === "mine") b.hidden = mine.length === 0 && currentFilter !== "mine";
    });
    var st = $("[data-count]"); if (st) st.setAttribute("data-count", all.length);
  }

  $("#filters").addEventListener("click", function (e) {
    var b = e.target.closest(".filter"); if (!b) return;
    currentFilter = b.getAttribute("data-filter");
    $all(".filter").forEach(function (x) { var on = x === b; x.classList.toggle("is-active", on); x.setAttribute("aria-pressed", on); });
    render();
    var bar = $(".work__bar"); if (bar.getBoundingClientRect().top < 0 || window.scrollY > $("#karya").offsetTop) window.scrollTo({ top: $("#karya").offsetTop - 66, behavior: "smooth" });
  });

  /* ---------- modal helpers ---------- */
  function openModal(m) {
    lastFocus = document.activeElement;
    m.hidden = false; document.body.style.overflow = "hidden";
    var f = m.querySelector("input:not([type=hidden]),select,textarea,video,.modal__close");
    if (f) setTimeout(function () { f.focus(); }, 30);
  }
  function closeModal(m) {
    if (m.hidden) return;
    m.hidden = true; document.body.style.overflow = "";
    if (m.id === "player") $("#player-media").textContent = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  $all(".modal").forEach(function (m) {
    m.addEventListener("click", function (e) { if (e.target.closest("[data-close]")) closeModal(m); });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") $all(".modal").forEach(closeModal);
    if (e.key === "Tab") {
      var m = $all(".modal").filter(function (x) { return !x.hidden; })[0]; if (!m) return;
      var f = $all("a[href],button,input:not([type=hidden]),select,textarea,video,iframe", m).filter(function (x) { return x.offsetParent !== null; });
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  /* ---------- player ---------- */
  var current = null;
  function openPlayer(p) {
    current = p;
    var idx = ORDER.indexOf(p);
    $("#player-count").textContent = idx > -1 ? (idx + 1 < 10 ? "0" : "") + (idx + 1) + " / " + ORDER.length + "  ·  ← → untuk pindah" : "";
    var th = thumbFor(p);
    $("#player-glow").style.backgroundImage = th ? "url(\"" + th.replace(/["\\]/g, "") + "\")" : "none";
    var box = $("#player-media"); box.textContent = "";
    $("#player-panel").classList.toggle("is-portrait", isPortrait(p));
    var links = $("#player-links"); links.textContent = "";
    var yt = p.mine ? youtubeId(p.video) : "";

    if (!p.mine && MODE === "online") {
      if (p.youtube) {
        box.appendChild(el("iframe", {
          src: "https://www.youtube-nocookie.com/embed/" + p.youtube + "?autoplay=1&rel=0",
          title: p.title, allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true,
          referrerpolicy: "strict-origin-when-cross-origin"
        }));
        links.appendChild(el("a", { class: "pill pill--sm", href: "https://www.youtube.com/watch?v=" + p.youtube, target: "_blank", rel: "noopener noreferrer", text: "Tonton di YouTube ↗" }));
      } else {
        var pvv = el("video", { muted: true, loop: true, autoplay: true, playsinline: true, controls: true, poster: "assets/thumbs/" + p.thumb });
        pvv.muted = true; pvv.src = previewFor(p);
        box.appendChild(pvv);
        box.appendChild(el("span", { class: "player__note", text: "Cuplikan adegan terbaik · versi lengkap tersedia saat presentasi" }));
      }
    } else if (!p.mine) {
      var v = el("video", { controls: true, playsinline: true, preload: "metadata", poster: "assets/thumbs/" + p.thumb });
      var triedOriginal = !p.web;
      v.src = p.web ? "assets/web/" + p.web : localSrc(p.file);
      v.addEventListener("error", function () {
        if (!triedOriginal) { triedOriginal = true; v.src = localSrc(p.file); return; }
        box.textContent = "";
        box.appendChild(el("div", { class: "player__fallback" }, [
          el("p", { text: "Video tidak bisa diputar di sini." }),
          el("p", { text: p.youtube ? "Silakan tonton versi YouTube-nya." : "Pastikan file video ada di folder yang sama dengan index.html." })
        ]));
      });
      box.appendChild(v);
      setTimeout(function () { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }, 60);
      if (p.web && MODE === "full") links.appendChild(el("a", { class: "pill pill--sm", href: localSrc(p.file), target: "_blank", rel: "noopener", title: "Format HEVC/4K, butuh browser atau pemutar yang mendukung", text: (p.clip ? "Versi lengkap" : "File asli") + " (" + (p.res || "HD") + ") ↗" }));
      if (p.youtube) links.appendChild(el("a", { class: "pill pill--sm", href: "https://www.youtube.com/watch?v=" + p.youtube, target: "_blank", rel: "noopener noreferrer", text: "Tonton di YouTube ↗" }));
    } else if (yt) {
      box.appendChild(el("iframe", {
        src: "https://www.youtube-nocookie.com/embed/" + yt + "?autoplay=1&rel=0",
        title: p.title, allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true,
        referrerpolicy: "strict-origin-when-cross-origin"
      }));
      links.appendChild(el("a", { class: "pill pill--sm", href: "https://www.youtube.com/watch?v=" + yt, target: "_blank", rel: "noopener noreferrer", text: "Buka di YouTube ↗" }));
    } else if (isVideoFile(p.video)) {
      var v2 = el("video", { controls: true, playsinline: true, preload: "metadata" });
      if (p.thumbUrl) v2.setAttribute("poster", p.thumbUrl);
      v2.src = /^https?:/i.test(p.video) ? p.video : localSrc(p.video);
      box.appendChild(v2);
    } else if (thumbFor(p)) {
      box.appendChild(el("img", { src: thumbFor(p), alt: p.title, referrerpolicy: "no-referrer" }));
    } else {
      box.appendChild(el("div", { class: "player__fallback", text: "Belum ada pratinjau untuk karya ini." }));
    }
    if (p.mine && p.video && !yt && /^https?:/i.test(p.video)) {
      links.appendChild(el("a", { class: "pill pill--sm", href: p.video, target: "_blank", rel: "noopener noreferrer", text: "Buka tautan ↗" }));
    }
    links.appendChild(el("a", { class: "pill pill--dark pill--sm", href: CONTACT.wa, target: "_blank", rel: "noopener noreferrer", text: "Mau video seperti ini?" }));

    $("#player-cat").textContent = p.category + (p.client ? " · " + p.client : "") + (p.clip ? " · Cuplikan" : "");
    $("#player-title").textContent = p.title;
    $("#player-desc").textContent = p.summary;
    if ($("#player").hidden) openModal($("#player"));
  }
  function step(d) {
    if (!ORDER.length) return;
    var i = ORDER.indexOf(current);
    openPlayer(ORDER[(i + d + ORDER.length) % ORDER.length]);
  }
  $("#player-prev").addEventListener("click", function () { step(-1); });
  $("#player-next").addEventListener("click", function () { step(1); });
  document.addEventListener("keydown", function (e) {
    if ($("#player").hidden) return;
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
  });
  $("#btn-shuffle").addEventListener("click", function () {
    var pool = ORDER.length ? ORDER : allItems();
    var pick = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1) while (pick === current) pick = pool[Math.floor(Math.random() * pool.length)];
    openPlayer(pick);
  });

  /* ---------- form: tambah / edit ---------- */
  var form = $("#porto-form");
  function fld(n) { return form.elements.namedItem(n); }
  function openForm(p) {
    form.reset(); $("#form-error").hidden = true;
    $all(".is-invalid", form).forEach(function (x) { x.classList.remove("is-invalid"); });
    $("#form-title").textContent = p ? "Edit Porto" : "Tambah Porto Baru";
    $("#form-submit").textContent = p ? "Simpan Perubahan" : "Simpan Porto";
    fld("id").value = p ? p.id : "";
    if (p) {
      fld("title").value = p.title; fld("category").value = p.category; fld("client").value = p.client || "";
      fld("video").value = p.video || ""; fld("thumb").value = p.thumbUrl || "";
      fld("summary").value = p.summary || ""; fld("tags").value = (p.tags || []).join(", ");
      fld("orientation").value = p.orientation === "portrait" ? "portrait" : "landscape";
    }
    openModal($("#form-modal"));
  }
  $("#btn-add").addEventListener("click", function () { openForm(null); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var errs = [];
    $all(".is-invalid", form).forEach(function (x) { x.classList.remove("is-invalid"); });
    var title = fld("title").value.trim(), summary = fld("summary").value.trim();
    var category = fld("category").value, client = fld("client").value.trim();
    var videoRaw = fld("video").value.trim(), thumbRaw = fld("thumb").value.trim();
    var video = safeUrl(videoRaw), thumb = safeUrl(thumbRaw);
    if (!title) { errs.push("Judul wajib diisi."); fld("title").classList.add("is-invalid"); }
    if (!summary) { errs.push("Deskripsi singkat wajib diisi."); fld("summary").classList.add("is-invalid"); }
    if (CATS.indexOf(category) < 0) errs.push("Kategori tidak valid.");
    if (videoRaw && !video) { errs.push("Link video harus diawali http:// atau https://, atau nama file video."); fld("video").classList.add("is-invalid"); }
    if (thumbRaw && !thumb) { errs.push("Link thumbnail harus diawali http:// atau https://."); fld("thumb").classList.add("is-invalid"); }
    if (errs.length) { var er = $("#form-error"); er.textContent = errs.join(" "); er.hidden = false; return; }

    var tags = fld("tags").value.split(",").map(function (t) { return t.trim().slice(0, 24); }).filter(Boolean).slice(0, 8);
    var id = fld("id").value;
    var item = { id: id || "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), mine: true, title: title.slice(0, 90), category: category, client: client.slice(0, 60), summary: summary.slice(0, 280), tags: tags, video: video, thumbUrl: thumb, orientation: fld("orientation").value === "portrait" ? "portrait" : "landscape", created: Date.now() };
    if (id) {
      var i = mine.findIndex(function (x) { return x.id === id; });
      if (i > -1) { item.created = mine[i].created; mine[i] = item; }
    } else { mine.push(item); }
    if (!saveMine()) return;
    closeModal($("#form-modal"));
    if (!id && currentFilter !== "all" && currentFilter !== "mine" && currentFilter !== category) {
      currentFilter = "all"; $all(".filter").forEach(function (x) { var on = x.getAttribute("data-filter") === "all"; x.classList.toggle("is-active", on); x.setAttribute("aria-pressed", on); });
    }
    render();
    toast(id ? "Porto diperbarui" : "Porto baru ditambahkan");
    if (!id) { var first = $("#sections .card--mine"); if (first) first.scrollIntoView({ behavior: "smooth", block: "center" }); }
  });

  function removeItem(p) {
    if (!window.confirm("Hapus \"" + p.title + "\" dari portofolio?")) return;
    mine = mine.filter(function (x) { return x.id !== p.id; });
    saveMine();
    if (currentFilter === "mine" && !mine.length) { currentFilter = "all"; $all(".filter").forEach(function (x) { var on = x.getAttribute("data-filter") === "all"; x.classList.toggle("is-active", on); x.setAttribute("aria-pressed", on); }); }
    render(); toast("Porto dihapus");
  }

  /* ---------- nav & reveal ---------- */
  var nav = $(".nav");
  window.addEventListener("scroll", function () { nav.classList.toggle("is-scrolled", window.scrollY > 10); }, { passive: true });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } }); }, { threshold: .12 });
    $all(".reveal").forEach(function (r) { io.observe(r); });
  } else { $all(".reveal").forEach(function (r) { r.classList.add("is-in"); }); }

  /* ---------- showreel wall ---------- */
  (function () {
    var wall = $("#reel-wall"); if (!wall) return;
    var pool = BASE.filter(function (p) { return !p.vertical; });
    pool.sort(function () { return Math.random() - .5; });
    var count = window.innerWidth < 760 ? 12 : 20;
    var tiles = [];
    for (var i = 0; i < count; i++) {
      var p = pool[i % pool.length];
      var t = el("div", { class: "reel__tile" }, [el("img", { src: "assets/thumbs/" + p.thumb, alt: "", decoding: "async" })]);
      t._p = p; wall.appendChild(t); tiles.push(t);
    }
    if (REDUCED) return;
    var playing = [], MAX = window.innerWidth < 760 ? 3 : 6;
    function lightUp() {
      if (document.hidden || window.scrollY > window.innerHeight) return;
      var cand = tiles.filter(function (t) { return playing.indexOf(t) < 0; });
      var t = cand[Math.floor(Math.random() * cand.length)]; if (!t) return;
      var v = t.querySelector("video");
      if (!v) {
        v = el("video", { muted: true, loop: true, playsinline: true, preload: "auto" }); v.muted = true;
        v.src = previewFor(t._p);
        v.addEventListener("error", function () { v.remove(); });
        t.appendChild(v);
      }
      var pr = v.play(); if (pr && pr.catch) pr.catch(function () {});
      v.classList.add("is-on"); playing.push(t);
      if (playing.length > MAX) {
        var old = playing.shift(), ov = old.querySelector("video");
        if (ov) { ov.classList.remove("is-on"); setTimeout(function () { ov.pause(); }, 1000); }
      }
    }
    for (var k = 0; k < Math.min(3, MAX); k++) setTimeout(lightUp, 400 + k * 500);
    setInterval(lightUp, 1800);
  })();

  /* ---------- marquee klien ---------- */
  (function () {
    var tr = $("#marquee"); if (!tr) return;
    var seen = {}, names = [];
    BASE.forEach(function (p) { var n = (p.client || "").split("·")[0].trim(); if (n && !seen[n]) { seen[n] = 1; names.push(n); } });
    names = names.concat(["Documentary", "After Movie", "Drone", "Reels 9:16"]);
    names.concat(names).forEach(function (n) { tr.appendChild(el("span", { text: n })); });
  })();

  /* ---------- timecode ---------- */
  (function () {
    var tc = $("#tc"); if (!tc) return; var t0 = Date.now();
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    setInterval(function () {
      var ms = Date.now() - t0, f = Math.floor(ms / 40) % 25, sec = Math.floor(ms / 1000);
      tc.textContent = pad(Math.floor(sec / 3600)) + ":" + pad(Math.floor(sec / 60) % 60) + ":" + pad(sec % 60) + ":" + pad(f);
    }, 40);
  })();

  /* ---------- nav di atas hero + playhead ---------- */
  (function () {
    var reel = $(".reel"), ph = $("#playhead");
    function upd() {
      var y = window.scrollY;
      if (reel) nav.classList.toggle("on-dark", y < reel.offsetHeight - 80);
      var max = document.documentElement.scrollHeight - window.innerHeight;
      if (ph) ph.style.width = (max > 0 ? (y / max) * 100 : 0) + "%";
    }
    window.addEventListener("scroll", upd, { passive: true }); window.addEventListener("resize", upd); upd();
  })();

  /* ---------- kursor PLAY ---------- */
  (function () {
    var c = $("#cursor"); if (!c || !CAN_HOVER || REDUCED) return;
    document.body.classList.add("has-cursor");
    var x = 0, y = 0, cx = 0, cy = 0;
    document.addEventListener("mousemove", function (e) {
      x = e.clientX; y = e.clientY;
      var on = e.target.closest && e.target.closest(".card__media");
      c.classList.toggle("is-on", !!on);
    });
    (function loop() { cx += (x - cx) * .22; cy += (y - cy) * .22; c.style.left = cx + "px"; c.style.top = cy + "px"; requestAnimationFrame(loop); })();
  })();

  /* ---------- angka berjalan ---------- */
  (function () {
    var nums = $all("[data-count]");
    var totalSec = BASE.reduce(function (a, p) { var m = String(p.duration || "").split(":"); return a + (m.length === 2 ? +m[0] * 60 + +m[1] : 0); }, 0);
    var dur = $all("[data-suffix=' jam+']")[0]; if (dur) dur.setAttribute("data-count", Math.floor(totalSec / 3600));
    function run(n) {
      var end = +n.getAttribute("data-count"), suf = n.getAttribute("data-suffix") || "", t0 = performance.now();
      (function f(now) { var k = Math.min(1, (now - t0) / 1200); n.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + suf; if (k < 1) requestAnimationFrame(f); })(t0);
    }
    if (!("IntersectionObserver" in window)) { nums.forEach(run); return; }
    var io2 = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { run(en.target); io2.unobserve(en.target); } }); }, { threshold: .6 });
    nums.forEach(function (n) { io2.observe(n); });
  })();

  render();
})();
