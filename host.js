(function () {
  "use strict";
  var API = window.SURVEY_API || "", demo = new URLSearchParams(location.search).get("demo") === "1";
  var app = document.getElementById("app"), poll, cur;
  function store(v) { try { if (v === undefined) return sessionStorage.getItem("survey_key") || ""; sessionStorage.setItem("survey_key", v); } catch (e) { return ""; } }
  function post(body) {
    if (demo) return Promise.resolve({ ok: true, session: "DEMO", joined: 0, finished: 0, open: true });
    return fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(Object.assign({ key: store() }, body)) }).then(function (r) { return r.json(); });
  }
  function page(html) { clearInterval(poll); app.innerHTML = html; }
  function $(id) { return document.getElementById(id); }

  function setup(msg) {
    if (!API && !demo) return page('<h1>Session survey</h1><p>This page is not connected yet. Put the web app address in <b>config.js</b>.</p><p><a href="?demo=1">See a sample of the presenter page</a></p>');
    page('<h1>Open a session</h1><form id="f">' +
      '<label>Presenter key<input type="password" id="key" autocomplete="off" required></label>' +
      '<label>Session name <small>For your records only. Students do not see it.</small><input type="text" id="name" maxlength="80" required></label>' +
      '<label>Type of session<select id="kind" required><option value="">Choose</option><option value="practice">Practice (data marked as practice)</option><option value="study">Study data</option></select></label>' +
      '<label>Wave<select id="wave"><option>1</option><option>2</option><option>3</option></select></label>' +
      '<label>Content<select id="cases"><option value="">Questionnaire only</option><option value="1">Timed cases, then questionnaire</option></select></label>' +
      '<p class="note" id="err" hidden></p><button>Open session</button></form>');
    $("key").value = store() || "";
    if (msg) { $("err").textContent = msg; $("err").hidden = false; }
    $("f").onsubmit = function (e) {
      e.preventDefault(); store($("key").value.trim());
      var b = e.target.querySelector("button"); b.disabled = true; b.textContent = "Opening…";
      post({ action: "open", name: $("name").value.trim(), kind: $("kind").value, wave: +$("wave").value, cases: !!$("cases").value })
        .then(function (r) { if (r.ok) { try { sessionStorage.setItem("survey_cur", r.session); } catch (x) {} live(r.session); } else setup(r.error === "key" ? "The presenter key is not correct." : "The session did not open. Try again."); })
        .catch(function () { setup("There is no connection to the survey server. Check the internet and try again."); });
    };
  }
  function live(s) {
    cur = s;
    var base = location.href.replace(/host\.html.*$/, ""), link = base + (demo ? "?demo=1" : "?s=" + s);
    page('<div class="show"><div class="qr" id="qr" role="img" aria-label="QR code for the survey"></div><div><h1>Scan to open the survey</h1>' +
      '<p class="soft">Or open this address and type the code</p><p class="url"></p><p class="code"></p>' +
      '<div class="counts"><span><b id="j">0</b>started</span><span><b id="d">0</b>finished</span></div><p class="soft" id="state"></p></div></div>' +
      '<div class="tools"><button id="full" class="alt">Full screen</button><button id="close" class="alt">Close session</button></div>');
    document.querySelector(".url").textContent = base.replace(/^https?:\/\//, "").replace(/\/$/, "");
    document.querySelector(".code").textContent = s;
    var qr = window.qrcode(0, "M"); qr.addData(link); qr.make();
    $("qr").innerHTML = qr.createSvgTag({ cellSize: 8, margin: 16, scalable: true });
    $("full").onclick = function () { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); };
    $("close").onclick = function (e) {
      if (e.target.dataset.sure !== "1") { e.target.dataset.sure = "1"; e.target.textContent = "Press again to close"; setTimeout(function () { if ($("close")) { $("close").dataset.sure = ""; $("close").textContent = "Close session"; } }, 5000); return; }
      post({ action: "close", s: s }).then(function (r) {
        if (!r.ok) { $("state").textContent = "The session did not close. Try again."; return; }
        clearInterval(poll); try { sessionStorage.removeItem("survey_cur"); } catch (x) {}
        document.querySelector(".qr").innerHTML = ""; document.querySelector(".show h1").textContent = "Session closed";
        $("state").textContent = "No new student can join. Students who already started can finish.";
        e.target.textContent = "Open another session"; e.target.onclick = function () { setup(); }; count();
      }).catch(function () { $("state").textContent = "No connection. The session is still open."; });
    };
    count(); poll = setInterval(count, 8000);
  }
  function count() {
    post({ action: "status", s: cur }).then(function (r) { if (r.ok && $("j")) { $("j").textContent = r.joined; $("d").textContent = r.finished; } }).catch(function () {});
  }
  var old = null; try { old = sessionStorage.getItem("survey_cur"); } catch (e) {}
  if (demo) live("DEMO");
  else if (API && old && store()) live(old); else setup();
})();
