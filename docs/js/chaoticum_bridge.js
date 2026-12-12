/*  Pont entre une présentation (svg_slides.js / svg_slides7.js) et le lecteur chaoticumSeminario
    qui l'affiche dans un iframe.

    Pendant la séance, signale au lecteur (postMessage { chaoticum: "svg-slides", type, ... }) :
        ready                       présentation chargée (diapo de départ affichée)
        slide        { slide }      changement de vue (flèches, curseur, onclick next_slide…)
        showCache    { id }         élément caché révélé
        cache        { id }         élément masqué
        showWebPage  { url }        page web affichée (fenêtre w2ui, <dialog> ou modal Bootstrap)
        closeWebPage                fenêtre de la page web fermée
        playSon      { url }        son lancé
        soundClose                  lecteur de son fermé
        encadre      { id | k }     élément encadré de vert (svg_slides7.js : encadre(this))
        decadre      { id | k }     cadre retiré (decadre(this))
        scroll       { x, y, id | k }  défilement de la page (sans id ni k) ou d'un élément, à la fin du geste
    Un élément sans id est désigné par k, son rang dans document.querySelectorAll(ALL).
    Au rejeu, exécute les commandes reçues ({ chaoticum: "svg-slides-command", command, ... }) :
    les mêmes (scroll, encadre, decadre compris), plus click { n } (n-ième élément [onclick] du SVG) et mute { muted }.
    Toujours (séance, rejeu, aperçu de l'éditeur) : translate { texts: { id: texte } } remplace le contenu des
    <text>/<tspan> désignés par leur traduction (les textes remplacés auparavant sont d'abord rétablis ;
    texts vide = version originale).

    Chargé automatiquement par svg_slides*.js quand la page est dans un iframe ; sans effet sinon.
*/
(function () {
	if (window.parent === window || window.chaoticumBridge) return;
	window.chaoticumBridge = true;

	var ready = false, replaying = false, webOpen = false;
	var send = function (type, data) {
		if (!ready || replaying) return;
		var msg = { chaoticum: "svg-slides", type: type };
		for (var k in data || {}) msg[k] = data[k];
		window.parent.postMessage(msg, "*");
	};
	var validId = function (id) { return typeof id === "string" && /^[\w.:-]{1,120}$/.test(id); };
	// adresse absolue http(s) (les adresses relatives sont résolues par rapport à la présentation)
	var validUrl = function (url) {
		try { var u = new URL(String(url), location.href); return /^https?:$/.test(u.protocol) && u.href.length <= 2000; }
		catch (e) { return false; }
	};
	var absolute = function (url) { return new URL(String(url), location.href).href; };

	// désignation d'un élément : son id, sinon son rang dans le document (cadres verts exclus : leur ajout
	// ne décale pas les rangs)
	var ALL = "*:not(.encadre-vert)";
	var target = function (el) {
		if (typeof el === "string") return validId(el) ? { id: el } : null;
		if (!el || el.nodeType !== 1) return null;
		if (validId(el.id)) return { id: el.id };
		var k = Array.prototype.indexOf.call(document.querySelectorAll(ALL), el);
		return k >= 0 ? { k: k } : null;
	};
	var resolve = function (m) {
		if (validId(m.id)) return document.getElementById(m.id);
		if (Number.isInteger(m.k) && m.k >= 0) return document.querySelectorAll(ALL)[m.k] || null;
		return null;
	};

	// remplace une fonction globale de svg_slides par une version qui prévient le lecteur
	// (les onclick du SVG et les appels internes passent par la variable globale)
	var wrap = function (name, after) {
		var orig = window[name];
		if (typeof orig !== "function" || orig.chaoticum) return;
		var f = function () { var r = orig.apply(this, arguments); try { after.apply(this, arguments); } catch (e) { /* signalement impossible */ } return r; };
		f.chaoticum = true;
		window[name] = f;
	};
	wrap("next_slide", function () { send("slide", { slide: Number(window.slide) }); });
	wrap("showCache", function (id) { if (validId(id)) send("showCache", { id: id }); });
	wrap("cache", function (id) { if (validId(id)) send("cache", { id: id }); });
	wrap("showWebPage", function (url) { if (validUrl(url)) { webOpen = true; send("showWebPage", { url: absolute(url) }); watchW2popup(); } });
	wrap("playSon", function (url) { if (validUrl(url)) send("playSon", { url: absolute(url) }); });
	wrap("encadre", function (el) { var t = target(el); if (t) send("encadre", t); });
	wrap("decadre", function (el) { var t = target(el); if (t) send("decadre", t); });

	// défilements : un message par geste (position atteinte 400 ms après le dernier événement scroll)
	var scrollEl = null, scrollTimer = null;
	var flushScroll = function () {
		clearTimeout(scrollTimer); scrollTimer = null;
		var el = scrollEl, box = el || document.scrollingElement || document.documentElement;
		var t = el ? target(el) : {};
		if (!t || !box) return;
		t.x = Math.round(box.scrollLeft); t.y = Math.round(box.scrollTop);
		send("scroll", t);
	};
	document.addEventListener("scroll", function (e) {
		var el = e.target === document || e.target === document.documentElement || e.target === document.body ? null : e.target;
		if (scrollTimer && el !== scrollEl) flushScroll();
		scrollEl = el;
		clearTimeout(scrollTimer);
		scrollTimer = setTimeout(flushScroll, 400);
	}, true);

	// fermeture de la page web, quelle que soit la fenêtre utilisée par la présentation
	var closed = function () { if (webOpen) { webOpen = false; send("closeWebPage"); } };
	document.addEventListener("close", function (e) { if (e.target && e.target.tagName === "DIALOG") closed(); }, true);
	document.addEventListener("hidden.bs.modal", closed);
	function watchW2popup() {
		var p = window.w2popup;
		if (!p || typeof p.close !== "function" || p.close.chaoticum) return;
		var orig = p.close;
		p.close = function () { closed(); return orig.apply(this, arguments); };
		p.close.chaoticum = true;
	}
	// fermeture du lecteur de son (bouton FERMER de svg_slides)
	document.addEventListener("click", function (e) {
		var s = document.getElementById("divSon");
		if (s && e.target && e.target.parentNode === s && e.target.tagName !== "AUDIO") send("soundClose");
	}, true);

	function closeWebPages() {
		var dialogs = document.querySelectorAll("dialog[open]");
		for (var i = 0; i < dialogs.length; i++) dialogs[i].close();
		var modals = document.querySelectorAll(".modal.show");
		for (var j = 0; j < modals.length; j++) {
			var m = window.bootstrap && window.bootstrap.Modal && window.bootstrap.Modal.getInstance(modals[j]);
			if (m) m.hide();
		}
		if (window.w2popup && typeof window.w2popup.close === "function") try { window.w2popup.close(); } catch (e) { /* pas de fenêtre ouverte */ }
		webOpen = false;
	}
	function setMuted(muted) {
		var media = document.querySelectorAll("audio, video");
		for (var i = 0; i < media.length; i++) { media[i].muted = muted; if (muted) media[i].pause(); }
	}
	var muted = false;

	// traduction de la diapo : contenu d'origine gardé pour pouvoir le rétablir
	var originals = {};
	function translateTexts(texts) {
		for (var id in originals) { var o = document.getElementById(id); if (o) o.textContent = originals[id]; }
		originals = {};
		for (var k in texts || {}) {
			var el = document.getElementById(k);
			if (!validId(k) || typeof texts[k] !== "string" || !el || !/^(text|tspan)$/i.test(el.tagName) || el.querySelector("tspan")) continue;
			originals[k] = el.textContent;
			el.textContent = texts[k];
		}
	}

	// commandes du lecteur (rejeu)
	window.addEventListener("message", function (e) {
		var m = e.data;
		if (e.source !== window.parent || !m || m.chaoticum !== "svg-slides-command") return;
		replaying = true;
		try {
			switch (m.command) {
				case "slide": if (Number.isFinite(Number(m.slide)) && typeof window.changeImage === "function") window.changeImage(Number(m.slide)); break;
				case "showCache": if (validId(m.id) && typeof window.showCache === "function") window.showCache(m.id); break;
				case "cache": if (validId(m.id) && typeof window.cache === "function") window.cache(m.id); break;
				case "showWebPage": if (validUrl(m.url) && typeof window.showWebPage === "function") { closeWebPages(); window.showWebPage(m.url); } break;
				case "closeWebPage": closeWebPages(); break;
				case "playSon": if (validUrl(m.url) && typeof window.playSon === "function") { window.playSon(m.url); if (muted) setMuted(true); } break;
				case "soundClose": case "close": {
					var s = document.getElementById("divSon"), p = document.getElementById("playerSon");
					if (s) s.style.display = "none";
					if (p) p.pause();
					if (m.command === "close") closeWebPages();
					break;
				}
				case "click": {
					var els = document.querySelectorAll("svg [onclick]"), el = els[Number(m.n)];
					if (el) el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
					break;
				}
				case "encadre": case "decadre": { var el = resolve(m); if (el && typeof window[m.command] === "function") window[m.command](el); break; }
				case "scroll": {
					var x = Number(m.x) || 0, y = Number(m.y) || 0;
					if (m.id === undefined && m.k === undefined) window.scrollTo(x, y);
					else { var box = resolve(m); if (box) { box.scrollLeft = x; box.scrollTop = y; } }
					break;
				}
				case "mute": muted = !!m.muted; setMuted(muted); break;
				case "translate": translateTexts(m.texts); break;
			}
		} catch (err) { console.warn("chaoticum : commande non appliquée", m.command, err); }
		replaying = false;
	});

	// prêt quand svg_slides a construit les vues et que la diapo de départ (?diapo=) est appliquée
	(function waitReady() {
		if (typeof window.keys === "undefined" || !window.keys || !window.keys.length) return setTimeout(waitReady, 100);
		setTimeout(function () {
			ready = true;
			window.parent.postMessage({ chaoticum: "svg-slides", type: "ready", slide: Number(window.slide) }, "*");
		}, 50);
	})();
})();
