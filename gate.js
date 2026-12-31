/* The lock. Every file of the world is stored encrypted (AES-256-GCM); only the right code turns it back. The code itself is never stored or sent anywhere: this device keeps a key that can't be read out again. */
(() => {
  const LOCK = {"id":"85a76610e786","salt":"U7mNpT4TsSw/icEKkZPprQ==","rounds":600000,"keys":["0zs/jp3U4rQlMq8z2HUwUQlXhrNcJVcXtIO8AJDm8rnSa+4AT0JOdEXEwsm0XwIDAf1RUNp7Ih7q8fU3"],"plan":"fcef220c95a9a984f77d"}, $ = id => document.getElementById(id), bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), C = window.crypto && crypto.subtle, tidy = s => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const box = (how, run) => new Promise((ok, no) => { const q = indexedDB.open("basils-world-lock", 1); q.onupgradeneeded = () => q.result.createObjectStore("k"); q.onerror = () => no(q.error); q.onsuccess = () => { const d = q.result, t = d.transaction("k", how), r = run(t.objectStore("k")); t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }; });
  const undo = (K, b) => C.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12) }, K, b.subarray(12)).then(r => new Uint8Array(r));
  async function keyFrom(code) {
    const raw = await C.importKey("raw", new TextEncoder().encode(tidy(code)), "PBKDF2", false, ["deriveKey"]), kek = await C.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: bytes(LOCK.salt), iterations: LOCK.rounds }, raw, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    for (const w of LOCK.keys) { try { return await C.importKey("raw", await undo(kek, bytes(w)), "AES-GCM", false, ["decrypt"]); } catch (_) {} } return null;
  }
  async function start(K) {
    const get = async n => { const r = await fetch("p/" + n + ".bin"); if (!r.ok) throw new Error("missing " + n); return undo(K, new Uint8Array(await r.arrayBuffer())); }, text = b => new TextDecoder().decode(b), plan = JSON.parse(text(await get(LOCK.plan)));
    window.BASIL = { app: true, open: async u => { if (!plan.files[u]) throw new Error("missing " + u); return get(plan.files[u]); }, lock: () => box("readwrite", s => s.clear()) };
    const code = await Promise.all(plan.scripts.map(s => get(plan.files[s]))), css = document.createElement("style"); css.textContent = plan.css; document.head.append(css); $("gate").remove(); document.body.insertAdjacentHTML("afterbegin", plan.page); for (const b of code) { const e = document.createElement("script"); e.textContent = text(b); document.body.append(e); }
  }
  const tell = (t, bad) => { $("msg").textContent = t; $("msg").classList.toggle("bad", !!bad); }, form = on => { $("form").hidden = !on; if (on && matchMedia("(pointer:fine)").matches) $("code").focus(); };
  async function enter(code) { tell("Opening…"); $("go").disabled = true; let K = null; try { K = await keyFrom(code); } finally { $("go").disabled = false; } if (!K) { form(true); tell("That code doesn't open it. Check it and try again.", true); $("code").select(); return; } try { await box("readwrite", s => s.put({ id: LOCK.id, K }, "world")); } catch (_) {} try { await start(K); } catch (e) { console.warn(e); form(true); tell("The world didn't load. Check your connection and try again.", true); } }
  $("form").onsubmit = e => { e.preventDefault(); const c = $("code").value; if (tidy(c)) enter(c); }; $("eye").onclick = () => { const s = $("code").type === "password"; $("code").type = s ? "text" : "password"; $("eye").textContent = s ? "Hide" : "Show"; $("code").focus(); };
  (async () => {
    if (!C) { tell("Open this page in an up-to-date browser, at its https address.", true); return; } const h = decodeURIComponent(location.hash.slice(1)); if (h) { history.replaceState(null, "", location.pathname + location.search); await enter(h); return; }
    let k = null; try { k = await box("readonly", s => s.get("world")); } catch (_) {} if (k && k.id === LOCK.id) { tell("Opening…"); try { await start(k.K); return; } catch (e) { console.warn(e); tell("The world didn't load. Check your connection and open it again.", true); return; } } form(true); tell("This world is private. Enter the code to open it.");
  })();
})();
