(function () {
  var grid = document.getElementById("grid");
  var q = document.getElementById("q");
  var only = document.getElementById("onlyProto");
  var count = document.getElementById("count");
  var empty = document.getElementById("empty");
  var upd = document.getElementById("updated");
  var repos = [];

  var fmt = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" });
  function dateRu(s) {
    var d = new Date(s);
    return isNaN(d) ? "" : fmt.format(d).replace(/\s*г\.$/, "");
  }
  function plural(n, a, b, c) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return a;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return b;
    return c;
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function norm(s) { return String(s || "").toLowerCase().replace(/ё/g, "е"); }

  function card(r) {
    var item = el("article", "item");
    var link = r.protoUrl || r.repoUrl;

    var shot = el("a", "shot" + (r.preview ? "" : " shot--none"));
    shot.href = link; shot.target = "_blank"; shot.rel = "noopener";
    shot.setAttribute("aria-label", (r.protoUrl ? "Открыть прототип: " : "Открыть репозиторий: ") + r.title);
    if (r.preview) {
      var img = el("img");
      img.src = r.preview; img.alt = "Первый экран: " + r.title;
      img.loading = "lazy"; img.decoding = "async"; img.width = 640; img.height = 400;
      img.onerror = function () { img.remove(); shot.classList.add("shot--none"); shot.appendChild(el("span", null, r.protoUrl ? "Превью скоро появится" : "Без прототипа")); };
      shot.appendChild(img);
    } else {
      shot.appendChild(el("span", null, r.protoUrl ? "Превью скоро появится" : "Без прототипа"));
    }
    item.appendChild(shot);

    var meta = el("div", "item__meta");
    var left = el("p", "tiny");
    left.appendChild(el("i", "dot"));
    left.appendChild(document.createTextNode(r.protoUrl ? "Прототип" : "Репозиторий"));
    if (r.pin) left.appendChild(el("span", "pin", "Закреплён"));
    meta.appendChild(left);
    meta.appendChild(el("span", "item__date", dateRu(r.updated)));
    item.appendChild(meta);

    var h = el("h2", "item__title", r.title);
    item.appendChild(h);
    if (r.description) item.appendChild(el("p", "item__desc", r.description));
    if (r.tags && r.tags.length) {
      var tags = el("div", "tags");
      r.tags.forEach(function (t) { tags.appendChild(el("span", "tag", t)); });
      item.appendChild(tags);
    }

    var btns = el("div", "item__btns");
    if (r.protoUrl) {
      var a = el("a", "btn", "Открыть прототип");
      a.href = r.protoUrl; a.target = "_blank"; a.rel = "noopener";
      btns.appendChild(a);
    }
    var b = el("a", "btn btn--line", "Репозиторий");
    b.href = r.repoUrl; b.target = "_blank"; b.rel = "noopener";
    btns.appendChild(b);
    item.appendChild(btns);
    return item;
  }

  function render() {
    var needle = norm(q.value.trim());
    var words = needle ? needle.split(/\s+/) : [];
    var list = repos.filter(function (r) {
      if (only.checked && !r.protoUrl) return false;
      if (!words.length) return true;
      var hay = norm([r.title, r.name, r.description, (r.tags || []).join(" ")].join(" "));
      return words.every(function (w) { return hay.indexOf(w) !== -1; });
    });
    grid.textContent = "";
    list.forEach(function (r) { grid.appendChild(card(r)); });
    empty.hidden = list.length !== 0;
    count.textContent = list.length + " " + plural(list.length, "проект", "проекта", "проектов");
  }

  fetch("data/repos.json", { cache: "no-cache" })
    .then(function (res) { if (!res.ok) throw new Error(res.status); return res.json(); })
    .then(function (data) {
      repos = (data.repos || []).filter(function (r) { return !r.hidden; });
      if (data.generatedAt) upd.textContent = "Обновлено " + dateRu(data.generatedAt);
      render();
    })
    .catch(function () {
      empty.hidden = false;
      empty.textContent = "Не удалось загрузить список. Обновите страницу.";
    });

  q.addEventListener("input", render);
  only.addEventListener("change", render);
})();
