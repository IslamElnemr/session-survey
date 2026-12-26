(function () {
  "use strict";
  var API = window.SURVEY_API || "";
  var q = new URLSearchParams(location.search);
  var demo = q.get("demo") === "1";
  var app = document.getElementById("app"), bar = document.getElementById("bar");
  var where = document.getElementById("where"), clock = document.getElementById("clock");
  var form, st, key, tick, sending = false, dirty = false, timer = null, fails = 0;

  function el(tag, props) {
    var n = document.createElement(tag), k;
    for (k in props || {}) {
      if (k === "text") n.textContent = props[k];
      else if (k in n && k !== "list") n[k] = props[k];
      else n.setAttribute(k, props[k]);
    }
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) n.append(arguments[i]);
    return n;
  }
  function show() {
    clearInterval(tick);
    app.replaceChildren.apply(app, [].filter.call(arguments, Boolean));
    window.scrollTo(0, 0);
  }
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function keep() { try { localStorage.setItem(key, JSON.stringify({ st: st, form: form })); } catch (e) {} }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function rnd(n) {
    var a = new Uint8Array(n); crypto.getRandomValues(a);
    return Array.from(a, function (x) { return (x % 36).toString(36); }).join("");
  }
  function call(url, opts) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 30000);
    return fetch(url, Object.assign({ signal: c.signal, redirect: "follow" }, opts))
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .finally(function () { clearTimeout(t); });
  }

  // ---- start ----
  function askSession(msg) {
    var i = el("input", { type: "text", id: "s", maxLength: 4, autocomplete: "off", autocapitalize: "characters" });
    var f = el("form", {}, el("p", {}, el("label", { htmlFor: "s", text: "Type the 4-letter session code from the screen" }), i),
      el("button", { className: "go", text: "Continue" }));
    f.onsubmit = function (e) { e.preventDefault(); if (i.value.trim()) location.search = "?s=" + encodeURIComponent(i.value.trim().toUpperCase()); };
    show(el("h1", { text: "Session survey" }), msg && el("p", { className: "note", text: msg }), f);
  }
  async function start() {
    if (demo) { form = window.DEMO_FORM; key = "survey_demo"; return begin(); }
    if (!API) return show(el("h1", { text: "Session survey" }), el("p", { text: "This page is not connected to a survey yet." }), el("p", {}, el("a", { href: "?demo=1", text: "Try the sample survey" })));
    var s = (q.get("s") || "").toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(s)) return askSession();
    key = "survey_" + s;
    var old = load(key);
    if (old && old.st && old.st.code) { form = old.form; st = old.st; return resume(); }
    show(el("p", { text: "Loading the survey…" }));
    for (var n = 0; n < 6; n++) {
      try {
        var r = await call(API + "?action=form&s=" + s);
        if (r.ok) { form = r; return begin(); }
        if (r.error !== "busy") return askSession(r.error === "closed" ? "This session is closed." : "There is no open session with this code. Check the code on the screen.");
      } catch (e) {}
      await wait(800 * Math.pow(1.7, n) + Math.random() * 1500);
    }
    show(el("h1", { text: "The survey did not load" }), el("p", { text: "Check your internet connection, then try again." }),
      el("button", { className: "go", text: "Try again", onclick: function () { location.reload(); } }));
  }
  function begin() {
    document.title = form.title;
    var err = el("p", { className: "note", hidden: true });
    var agree = el("input", { type: "checkbox", id: "agree" });
    function box(id, label, n, digits) {
      return el("label", {}, label, el("input", { type: "text", id: id, maxLength: n, autocomplete: "off", inputMode: digits ? "numeric" : "text" }));
    }
    var a = box("c1", "First 2 letters of your mother's first name", 2), b = box("c2", "Day of your birth, 2 digits", 2, true), c = box("c3", "Last 2 digits of your mobile", 2, true);
    var f = el("form", { noValidate: true },
      el("label", { className: "agree" }, agree, el("span", { text: form.consent })),
      el("h2", { text: "Your personal code" }),
      el("p", { className: "soft", text: "The code links your answers across sessions. Example: mother Mona, born on the 7th, mobile ending in 45: MO 07 45." }),
      el("div", { className: "three" }, a, b, c), err, el("button", { className: "go", text: "Start" }));
    f.onsubmit = function (e) {
      e.preventDefault();
      var v = [a, b, c].map(function (x) { return x.querySelector("input").value.trim().toUpperCase(); });
      if (/^\d$/.test(v[1])) v[1] = "0" + v[1];
      var bad = !agree.checked ? "Tick the box to take part. If you do not want to take part, close this page."
        : !/^[A-Z]{2}$/.test(v[0]) ? "Type the first 2 letters of your mother's name in English letters."
        : !(/^\d{2}$/.test(v[1]) && +v[1] >= 1 && +v[1] <= 31) ? "Type the day of your birth as 2 digits, from 01 to 31."
        : !/^\d{2}$/.test(v[2]) ? "Type the last 2 digits of your mobile number." : "";
      if (bad) { err.textContent = bad; err.hidden = false; return; }
      st = { uid: rnd(16), code: v.join(""), page: 0, seq: 0, a: {}, t: {}, left: 0, began: Date.now(), done: false, sent: 0 };
      keep(); queue(false); page();
    };
    show.apply(null, [el("h1", { text: form.title })].concat(form.intro.map(function (x) { return el("p", { text: x }); }), [f]));
  }
  function resume() { document.title = form.title; if (st.done) end(); else page(); if (st.sent < st.seq) queue(st.done); }

  // ---- which parts this participant sees ----
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; return (h >>> 0) % 2; }
  function parts() {
    // Half of the participants see set 0 first, the other half set 1. The set changes at each wave.
    var set = (hash(st.code) + form.wave - 1) % 2;
    return form.parts.filter(function (p) {
      if (p.set !== undefined && p.set !== set) return false;
      return !(p.skipIf && st.a[p.skipIf[0]] === p.skipIf[1]);
    });
  }

  // ---- questions ----
  function choice(it, opts, multi, cls) {
    var g = el("div", { className: "opts " + (cls || "") });
    opts.forEach(function (o) {
      var lab = Array.isArray(o) ? o[0] : o, val = Array.isArray(o) ? o[1] : o;
      var i = el("input", { type: multi ? "checkbox" : "radio", name: it.id });
      var cur = st.a[it.id];
      i.checked = multi ? (cur || []).indexOf(val) > -1 : cur === val;
      i.onchange = function () {
        if (multi) {
          var s = (st.a[it.id] || []).filter(function (x) { return x !== val; });
          if (i.checked) s.push(val);
          if (s.length) st.a[it.id] = s; else delete st.a[it.id];
        } else st.a[it.id] = val;
        g.closest("fieldset").classList.remove("miss"); keep();
      };
      g.append(el("label", {}, i, el("span", { text: lab })));
    });
    return g;
  }
  function field(id, props, label) {
    var i = el("input", Object.assign({ autocomplete: "off", value: st.a[id] === undefined ? "" : st.a[id], maxLength: 300 }, props));
    i.setAttribute("aria-label", label);
    i.oninput = function () {
      var v = i.value.trim();
      if (v === "") delete st.a[id]; else st.a[id] = props.type === "number" ? Number(v) : v;
      i.closest("fieldset").classList.remove("miss"); keep();
    };
    return i;
  }
  function item(it, part) {
    var f = el("fieldset", { id: "f_" + it.id }, el("legend", { text: it.text }));
    var type = it.type || "scale";
    if (type === "scale") f.append(choice(it, part.scale, false, "grid"));
    if (type === "one") f.append(choice(it, it.options.concat(it.other ? ["Other"] : [])));
    if (type === "many") f.append(choice(it, it.options.concat(it.other ? ["Other"] : []), true));
    if (it.other) f.append(el("div", { className: "other" }, field(it.id + "_other", { type: "text", placeholder: "If other, write it here" }, "Other: " + it.text)));
    if (type === "number") f.append(el("div", { className: "unit" }, field(it.id, { type: "number", inputMode: "numeric", min: it.min, max: it.max }, it.text), el("span", { text: it.unit || "" })));
    if (type === "sure") {
      var conf = []; for (var n = 0; n <= 100; n += 10) conf.push([n + "%", n]);
      f.append(field(it.id, { type: "text", autocapitalize: "none", spellcheck: false }, it.text),
        el("p", { className: "sure", text: "How sure are you that your answer is correct?" }), choice({ id: it.id + "_sure" }, conf, false, "conf"));
    }
    return f;
  }
  function bad(it) {
    var v = st.a[it.id];
    if (v === undefined) return true;
    if (it.type === "number") return !(v >= it.min && v <= it.max);
    return it.type === "sure" && st.a[it.id + "_sure"] === undefined;
  }
  function page() {
    var list = parts(), p = list[st.page];
    if (!p) return finish();
    var t = st.t[p.id];
    if (p.limit && !t) {
      bar.hidden = true;
      return show(el("h1", { text: p.title }), el("p", { text: p.before || p.help }),
        el("p", {}, el("b", { text: "Time: " + Math.round(p.limit / 60) + (p.limit < 90 ? " minute." : " minutes.") }), " The timer starts when you press Start."),
        el("button", { className: "go", text: "Start", onclick: function () { st.t[p.id] = [Date.now(), 0]; keep(); page(); } }));
    }
    if (!t) { t = st.t[p.id] = [Date.now(), 0]; keep(); }
    where.textContent = "Part " + (st.page + 1) + " of " + list.length; clock.textContent = ""; clock.className = ""; bar.hidden = false;
    var all = [], body = [el("h1", { text: p.title })];
    if (p.help) body.push(el("p", { text: p.help }));
    (p.items || []).forEach(function (it) { all.push(it); body.push(item(it, p)); });
    (p.cases || []).forEach(function (c) {
      body.push(el("div", { className: "case" }, el("h2", { text: c.title }), el("p", { text: c.text })));
      c.items.forEach(function (it) { all.push(it); body.push(item(it, p)); });
    });
    var note = el("p", { className: "note", hidden: true, role: "alert" }), warned = false;
    var go = el("button", { className: "go", text: st.page === list.length - 1 ? "Finish" : "Next" });
    function next() { t[1] = Date.now(); st.page++; keep(); queue(false); page(); }
    go.onclick = function () {
      var miss = all.filter(bad);
      var wrong = miss.filter(function (it) { return it.type === "number" && st.a[it.id] !== undefined; })[0];
      if (miss.length && (wrong || !warned)) {
        warned = true;
        miss.forEach(function (it) { document.getElementById("f_" + it.id).classList.add("miss"); });
        note.textContent = wrong ? "Check the number you typed. It must be from " + wrong.min + " to " + wrong.max + "."
          : (miss.length === 1 ? "1 question has no complete answer." : miss.length + " questions have no complete answer.") + " Answer now, or press the button again to continue without them.";
        note.hidden = false;
        var f = document.getElementById("f_" + (wrong || miss[0]).id);
        f.scrollIntoView({ block: "center" });
        return;
      }
      next();
    };
    body.push(note, go);
    show.apply(null, body);
    if (p.limit) {
      var run = function () {
        var s = Math.ceil((t[0] + p.limit * 1000 - Date.now()) / 1000);
        if (s <= 0) return next();
        clock.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + " left";
        clock.className = s <= 60 ? "low" : "";
      };
      tick = setInterval(run, 500); run();
    }
  }
  document.addEventListener("visibilitychange", function () {
    if (!st || st.done) return;
    var p = parts()[st.page];
    if (document.hidden && p && p.limit && st.t[p.id]) { st.left++; keep(); }
  });

  // ---- saving: the phone keeps everything until the server confirms it ----
  function finish() { st.done = true; st.ended = Date.now(); keep(); queue(true); end(); }
  function queue(now) {
    st.seq++; keep(); dirty = true;
    if (demo) { st.sent = st.seq; keep(); return; }
    clearTimeout(timer); timer = setTimeout(send, now ? Math.random() * 2500 : 1000 + Math.random() * 8000);
  }
  async function send() {
    if (sending || !dirty) return;
    sending = true; dirty = false; var seq = st.seq, ok = false, r = null;
    try {
      r = await call(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({
        action: "save", s: form.session, uid: st.uid, seq: seq, code: st.code, done: st.done,
        data: { a: st.a, t: st.t, left: st.left, began: st.began, ended: st.ended || 0, page: st.page } }) });
      ok = r.ok;
    } catch (e) {}
    sending = false;
    if (ok) { fails = 0; st.sent = Math.max(st.sent, seq); keep(); if (dirty) timer = setTimeout(send, 500); }
    else { dirty = true; fails++; clearTimeout(timer); timer = setTimeout(send, Math.min(45000, 1500 * Math.pow(1.8, fails)) * (0.6 + Math.random() * 0.8)); }
    if (st.done) end();
  }
  window.addEventListener("online", function () { if (dirty) { clearTimeout(timer); timer = setTimeout(send, Math.random() * 3000); } });
  window.addEventListener("beforeunload", function (e) { if (st && st.done && st.sent < st.seq) e.preventDefault(); });
  function end() {
    bar.hidden = true;
    if (st.sent >= st.seq) return show(el("h1", { text: "Thank you" }), el("p", { className: "good", text: demo ? "This was a sample. Nothing was sent." : "All your answers are saved. You can close this page." }),
      demo && el("button", { className: "go alt", text: "Start the sample again", onclick: function () { localStorage.removeItem(key); location.reload(); } }));
    show(el("h1", { text: "Saving your answers" }), el("p", { className: "note", text: fails ? "Not saved yet. Turn off airplane mode and check your internet. Keep this page open: it tries again by itself." : "Keep this page open for a moment." }),
      fails > 0 && el("button", { className: "go", text: "Try now", onclick: function () { clearTimeout(timer); send(); } }));
  }
  start();
})();
