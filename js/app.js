(() => {
  "use strict";

  const TZ = "America/New_York";
  const JOLPICA = "https://api.jolpi.ca/ergast/f1";

  const $ = (id) => document.getElementById(id);

  function partsInZone(date, timeZone = TZ) {
    const numeric = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "numeric",
      day: "numeric",
    }).formatToParts(date);
    const pretty = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).formatToParts(date);
    const grab = (arr, type) => arr.find((p) => p.type === type)?.value;
    return {
      year: Number(grab(numeric, "year")),
      month: Number(grab(numeric, "month")),
      day: Number(grab(numeric, "day")),
      weekday: grab(pretty, "weekday"),
      monthName: grab(pretty, "month"),
    };
  }

  function dayOfYear(timeZone = TZ, date = new Date()) {
    const { year, month, day } = partsInZone(date, timeZone);
    const utc = Date.UTC(year, month - 1, day);
    const start = Date.UTC(year, 0, 0);
    return Math.floor((utc - start) / 86400000);
  }

  function formatLongDate(date = new Date(), timeZone = TZ) {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(date);
  }

  function formatShortDate(isoDate, timeZone = TZ) {
    // isoDate may be YYYY-MM-DD or a full ISO timestamp
    const d = isoDate.includes("T")
      ? new Date(isoDate)
      : new Date(`${isoDate}T12:00:00Z`);
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(d);
  }

  function formatDateTimeET(isoUtc) {
    const d = new Date(isoUtc);
    if (Number.isNaN(d.getTime())) return "";
    return new Intl.DateTimeFormat("en-US", {
      timeZone: TZ,
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(d);
  }

  function raceDateTime(race) {
    if (!race?.date) return null;
    const time = race.time || "12:00:00Z";
    const iso = time.endsWith("Z") ? `${race.date}T${time}` : `${race.date}T${time}Z`;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  async function fetchJson(url, options = {}) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), options.timeout || 12000);
    try {
      const res = await fetch(url, { signal: ctrl.signal });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function setHtml(el, html) {
    if (el) el.innerHTML = html;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderHero(car) {
    const img = $("hero-image");
    img.src = car.imageUrl;
    img.alt = `${car.name} (${car.years})`;
    img.width = car.thumbWidth || 1920;
    img.height = car.thumbHeight || 1080;
    $("hero-name").textContent = car.name;
    $("hero-sub").textContent = `${car.years} · ${car.kind}`;
    $("hero-date").textContent = formatLongDate();
    const kicker = $("hero-kicker");
    if (kicker) {
      kicker.textContent = car.theme === "schumacher" ? "Schumacher at Ferrari" : "Ferrari of the day";
    }
    $("fact-heading").textContent = car.name;
    $("fact-body").textContent = car.fact;

    const credit = $("hero-credit");
    const licenseLabel = escapeHtml(car.license || "See license");
    const artist = escapeHtml(car.artist || "Unknown photographer");
    const commons = escapeHtml(car.commonsUrl || "#");
    const licenseHref = escapeHtml(car.licenseUrl || car.commonsUrl || "#");
    credit.innerHTML =
      `Photo by ${artist} · <a href="${commons}" rel="noopener noreferrer">Wikimedia Commons</a> · ` +
      `<a href="${licenseHref}" rel="noopener noreferrer">${licenseLabel}</a>`;
  }

  function gapText(result) {
    if (result.Time?.time) return result.Time.time.startsWith("+") ? result.Time.time : result.Time.time;
    if (result.status && result.status !== "Finished") return result.status;
    return "";
  }

  function renderLastRace(data) {
    const race = data?.MRData?.RaceTable?.Races?.[0];
    if (!race) throw new Error("No race data");
    const loc = race.Circuit?.Location || {};
    $("last-race-title").textContent = race.raceName;
    const when = formatShortDate(race.date);
    $("last-race-meta").textContent =
      `Round ${race.round} · ${race.Circuit?.circuitName || ""} · ${[loc.locality, loc.country].filter(Boolean).join(", ")} · ${when}`;
    const winner = race.Results?.[0];
    if (winner) {
      $("last-race-winner").textContent =
        `Winner: ${winner.Driver.givenName} ${winner.Driver.familyName} (${winner.Constructor.name})`;
    }
    const ferraris = (race.Results || []).filter(
      (r) => r.Constructor?.constructorId === "ferrari"
    );
    const box = $("ferrari-results");
    if (!ferraris.length) {
      box.innerHTML = `<p class="status-empty">No Ferrari classified result was returned for this race.</p>`;
      return;
    }
    box.innerHTML = ferraris
      .map((r) => {
        const gap = gapText(r);
        return `<div class="driver-row">
          <div class="pos">P${escapeHtml(r.positionText || r.position)}</div>
          <div>
            <strong>${escapeHtml(r.Driver.givenName)} ${escapeHtml(r.Driver.familyName)}</strong>
            <span>Grid P${escapeHtml(r.grid)}${gap ? " · " + escapeHtml(gap) : ""}</span>
          </div>
          <div class="pts">${escapeHtml(r.points)} pts</div>
        </div>`;
      })
      .join("");
  }

  function renderNextRace(data) {
    const race = data?.MRData?.RaceTable?.Races?.[0];
    if (!race) {
      $("next-race-title").textContent = "Season complete";
      $("next-race-meta").textContent = "The championship calendar has no remaining race listed.";
      $("next-race-countdown").textContent = "";
      return;
    }
    const loc = race.Circuit?.Location || {};
    $("next-race-title").textContent = race.raceName;
    const start = raceDateTime(race);
    const when = start ? formatDateTimeET(start.toISOString()) : formatShortDate(race.date);
    $("next-race-meta").textContent =
      `Round ${race.round} · ${race.Circuit?.circuitName || ""} · ${[loc.locality, loc.country].filter(Boolean).join(", ")} · ${when}`;
    $("next-race-countdown").textContent = countdownPhrase(start);
  }

  function countdownPhrase(date) {
    if (!date) return "";
    const now = new Date();
    const ms = date.getTime() - now.getTime();
    if (ms <= 0) return "Lights out has passed — results should follow shortly.";
    const hours = Math.round(ms / 36e5);
    if (hours < 24) return hours <= 1 ? "Starts in about an hour." : `Starts in about ${hours} hours.`;
    const days = Math.round(hours / 24);
    return days === 1 ? "Starts tomorrow." : `Starts in ${days} days.`;
  }

  function renderConstructorStandings(data) {
    const list = data?.MRData?.StandingsTable?.StandingsLists?.[0];
    if (!list) throw new Error("No constructor standings");
    const rows = list.ConstructorStandings || [];
    $("standings-note").textContent = `After round ${list.round} of the ${list.season} season.`;
    const table = `<table>
      <thead><tr><th>Pos</th><th>Team</th><th>Pts</th><th>Wins</th></tr></thead>
      <tbody>
        ${rows
          .map((r) => {
            const ferrari = r.Constructor?.constructorId === "ferrari";
            return `<tr class="${ferrari ? "is-ferrari" : ""}">
              <td>${escapeHtml(r.position)}</td>
              <td>${escapeHtml(r.Constructor.name)}</td>
              <td>${escapeHtml(r.points)}</td>
              <td>${escapeHtml(r.wins)}</td>
            </tr>`;
          })
          .join("")}
      </tbody>
    </table>`;
    $("constructor-standings").innerHTML = table;
  }

  function renderDriverStandings(data) {
    const list = data?.MRData?.StandingsTable?.StandingsLists?.[0];
    if (!list) throw new Error("No driver standings");
    const ferraris = (list.DriverStandings || []).filter((d) =>
      (d.Constructors || []).some((c) => c.constructorId === "ferrari")
    );
    if (!ferraris.length) {
      $("driver-standings").innerHTML = `<p class="status-empty">No Ferrari drivers found in the current standings.</p>`;
      return;
    }
    $("driver-standings").innerHTML = `<table>
      <thead><tr><th>Pos</th><th>Driver</th><th>Pts</th><th>Wins</th></tr></thead>
      <tbody>
        ${ferraris
          .map(
            (d) => `<tr class="is-ferrari">
              <td>${escapeHtml(d.position)}</td>
              <td>${escapeHtml(d.Driver.givenName)} ${escapeHtml(d.Driver.familyName)}</td>
              <td>${escapeHtml(d.points)}</td>
              <td>${escapeHtml(d.wins)}</td>
            </tr>`
          )
          .join("")}
      </tbody>
    </table>`;
  }

  function relativeTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const diff = Date.now() - d.getTime();
    const hours = Math.round(diff / 36e5);
    if (hours < 1) return "Just now";
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    return days === 1 ? "Yesterday" : `${days} days ago`;
  }

  function renderNewsList(target, items) {
    target.innerHTML = items
      .map((item) => {
        const meta = [item.source, item.published ? relativeTime(item.published) : ""]
          .filter(Boolean)
          .join(" · ");
        const klass = item.topic === "schumacher" ? "news-item is-schumacher" : "news-item";
        return `<a class="${klass}" href="${escapeHtml(item.link)}" rel="noopener noreferrer">
          <p class="news-meta">${escapeHtml(meta)}</p>
          <h3>${escapeHtml(item.title)}</h3>
        </a>`;
      })
      .join("");
  }

  function renderNews(payload) {
    const items = payload?.items || [];
    const updated = payload?.updated;
    $("news-note").textContent = updated
      ? `Headlines last refreshed ${formatDateTimeET(updated)}.`
      : "";
    const schumacher = items.filter((item) => item.topic === "schumacher");
    const general = items.filter((item) => item.topic !== "schumacher");
    const wrap = $("schumacher-news-wrap");
    const schList = $("schumacher-news-list");
    if (wrap && schList) {
      if (schumacher.length) {
        wrap.hidden = false;
        renderNewsList(schList, schumacher);
      } else {
        wrap.hidden = true;
        schList.innerHTML = "";
      }
    }
    if (!general.length) {
      $("news-list").innerHTML = schumacher.length
        ? ""
        : `<p class="status-empty">No headlines are cached yet.</p>`;
      return;
    }
    renderNewsList($("news-list"), general);
  }

  function imageById(images, id) {
    return (images || []).find((img) => img.id === id) || null;
  }

  function renderSchumacher(payload, images) {
    const moments = payload?.moments || [];
    if (!moments.length) return;
    const moment = moments[(dayOfYear() - 1) % moments.length];
    $("schumacher-stat").textContent = moment.stat || "";
    $("schumacher-stat-label").textContent = moment.statLabel || "";
    $("schumacher-title").textContent = moment.title || "";
    $("schumacher-text").textContent = moment.text || "";
    const img = $("schumacher-image");
    const photo =
      imageById(images, moment.imageId) ||
      (images || []).find((i) => i.theme === "schumacher");
    if (photo && img) {
      img.src = photo.imageUrl;
      img.alt = photo.name || moment.title || "Michael Schumacher at Ferrari";
      img.width = photo.thumbWidth || 640;
      img.height = photo.thumbHeight || 400;
    }
  }

  async function loadSchumacher(images) {
    try {
      const data = await fetchJson("data/schumacher.json");
      renderSchumacher(data, images);
    } catch (err) {
      $("schumacher-title").textContent = "Schumacher notes unavailable";
      $("schumacher-text").textContent = "The rotating Ferrari-era card could not be loaded.";
      console.warn(err);
    }
  }

  async function loadDailyCar() {
    const data = await fetchJson("data/images.json");
    const images = data.images || [];
    if (!images.length) throw new Error("Image manifest is empty");
    const index = (dayOfYear() - 1) % images.length;
    renderHero(images[index]);
    return images;
  }

  async function loadF1() {
    const resultsP = fetchJson(`${JOLPICA}/current/last/results/?format=json`);
    const nextP = fetchJson(`${JOLPICA}/current/next.json`);
    const consP = fetchJson(`${JOLPICA}/current/constructorStandings/?format=json`);
    const drvP = fetchJson(`${JOLPICA}/current/driverStandings/?format=json`);

    try {
      renderLastRace(await resultsP);
    } catch (err) {
      $("last-race-title").textContent = "Results unavailable";
      $("last-race-meta").textContent = "The Formula 1 results feed could not be reached right now.";
      console.warn(err);
    }
    try {
      renderNextRace(await nextP);
    } catch (err) {
      $("next-race-title").textContent = "Calendar unavailable";
      $("next-race-meta").textContent = "The next-race listing could not be loaded.";
      console.warn(err);
    }
    try {
      renderConstructorStandings(await consP);
    } catch (err) {
      $("constructor-standings").innerHTML = `<p class="status-error">Constructor standings could not be loaded.</p>`;
      console.warn(err);
    }
    try {
      renderDriverStandings(await drvP);
    } catch (err) {
      $("driver-standings").innerHTML = `<p class="status-error">Driver standings could not be loaded.</p>`;
      console.warn(err);
    }
  }

  async function loadNews() {
    try {
      renderNews(await fetchJson("data/news.json"));
    } catch (err) {
      $("news-list").innerHTML = `<p class="status-error">Headlines could not be loaded from the local news file.</p>`;
      console.warn(err);
    }
  }

  async function init() {
    const images = await loadDailyCar().catch((err) => {
      $("hero-name").textContent = "Gallery unavailable";
      console.warn(err);
      return [];
    });
    await Promise.all([loadF1(), loadNews(), loadSchumacher(images)]);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
