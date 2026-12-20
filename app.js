let tracks = [
  { name: "Gulfstream Park", location: "Hallandale Beach, FL", races: 11 },
  { name: "Aqueduct", location: "Queens, NY", races: 9 },
  { name: "Tampa Bay Downs", location: "Oldsmar, FL", races: 9 },
  { name: "Fair Grounds", location: "New Orleans, LA", races: 10 },
];

const racePriceCents = 200;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const formatPrice = (cents) => usd.format(cents / 100);
const orderTotal = (raceCount) => raceCount * racePriceCents;

const raceTypes = [
  ["Maiden Special Weight", "5½ Furlongs", "Turf", "$50,000"],
  ["Claiming", "6 Furlongs", "Dirt", "$28,000"],
  ["Allowance Optional Claiming", "1 Mile", "Dirt", "$62,000"],
];

const mark = "branding/logos/racingpps-mark-mono.svg";
const logo = "branding/logos/racingpps-horizontal-mono.svg";
let storageKey = "racingpps-demo-selections";
const get = (id) => document.getElementById(id);
const query = get("query");
const trackList = get("track-list");
const raceDialog = get("race-dialog");
const raceList = get("race-list");
let activeTrack = 0;
let selections = {};

function restoreSelections() {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey)) || {};
    for (const [index, track] of tracks.entries()) {
      if (!Array.isArray(stored[track.id || index])) continue;
      const races = stored[track.id || index].filter((race) => Number.isInteger(race) && raceNumbers(track).includes(race));
      selections[track.id || index] = [...new Set(races)].sort((a, b) => a - b);
    }
  } catch {
    // The demo also works when browser storage is unavailable.
  }
}

function renderTracks() {
  const term = query.value.trim().toLowerCase();
  const matches = tracks.map((track, index) => ({ ...track, index }))
    .filter((track) => ((track.searchName || track.name) + " " + track.location).toLowerCase().includes(term));
  trackList.innerHTML = matches.map((track) => `
    <button class="track-card" type="button" data-track="${track.index}">
      <span class="track-icon"><img src="${mark}" alt=""></span>
      <span><strong class="track-name">${track.name}</strong>
      <span class="track-meta">${track.races} races · ${track.location}</span></span>
      <span class="track-arrow" aria-hidden="true">→</span>
    </button>`).join("") || (term ? '<p class="empty">No tracks match your search.</p>'
      : '<p class="empty">No horse race cards are listed for today.</p>');
  get("search-status").textContent = `${matches.length} matching ${matches.length === 1 ? "track" : "tracks"}`;
}

function raceNumbers(track) {
  return track.cards?.map((card) => card.number)
    ?? Array.from({ length: track.races }, (_, index) => index + 1);
}

function escapeHtml(value) {
  const text = document.createElement("span");
  text.textContent = value;
  return text.innerHTML;
}

function raceDetails(track, number) {
  const card = track.cards?.find((entry) => entry.number === number);
  if (!card) {
    const [type, distance, surface, purse] = raceTypes[(number - 1) % raceTypes.length];
    return { type, distance, surface, purse, post: "Not scheduled" };
  }
  const postTime = card.postTime && new Date(card.postTime);
  const post = postTime && Number.isFinite(postTime.valueOf())
    ? new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York", timeZoneName: "short" }).format(postTime)
    : "Pending";
  const purse = Number.isFinite(card.purse)
    ? new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: card.currency === "CAD" ? "CAD" : "USD",
        maximumFractionDigits: 0,
      }).format(card.purse)
    : "Pending";
  const distance = card.distance ? card.distance + " furlongs"
    : card.distanceMeters ? card.distanceMeters + " m" : "Pending";
  return {
    type: escapeHtml(card.type || "Pending"),
    distance: escapeHtml(distance),
    surface: escapeHtml(card.surface || "Pending"),
    purse,
    post,
  };
}

function raceInputs() {
  return [...raceList.querySelectorAll("input")];
}

function updateRaceControls() {
  const inputs = raceInputs();
  const selected = inputs.filter((input) => input.checked).length;
  get("race-count").textContent = `${selected} selected · ${formatPrice(orderTotal(selected))}`;
  get("toggle-all").textContent = selected === inputs.length ? "Clear all" : "Select all";
}

function openRaces(index) {
  activeTrack = index;
  const track = tracks[index];
  const selected = selections[track.id || index] || [];
  get("race-title").textContent = track.searchName || track.name;
  get("race-card-source").textContent = track.cards ? "Today’s race card" : "Sample race card";
  raceList.innerHTML = raceNumbers(track).map((number) => {
    const { type, distance, surface, post } = raceDetails(track, number);
    return `<label class="race-row">
      <input type="checkbox" value="${number}" ${selected.includes(number) ? "checked" : ""}>
      <strong>Race ${number}</strong><span>${type}<span>${distance} · ${surface}${track.cards ? " · " + post : ""}</span></span>
    </label>`;
  }).join("");
  updateRaceControls();
  raceDialog.showModal();
}

function persistSelections() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(selections));
  } catch {
    // Keep selections in memory for the current visit.
  }
  refreshSheetCount();
}

function refreshSheetCount() {
  get("sheet-count").textContent = Object.values(selections).flat().length;
}

get("track-search").addEventListener("submit", (event) => {
  event.preventDefault();
  get("tracks").scrollIntoView({ block: "start" });
  trackList.querySelector("button")?.focus({ preventScroll: true });
});
query.addEventListener("input", renderTracks);
trackList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-track]");
  if (button) openRaces(Number(button.dataset.track));
});
raceList.addEventListener("change", updateRaceControls);
get("toggle-all").addEventListener("click", () => {
  const inputs = raceInputs();
  const shouldSelect = inputs.some((input) => !input.checked);
  inputs.forEach((input) => { input.checked = shouldSelect; });
  updateRaceControls();
});
get("save-races").addEventListener("click", () => {
  selections[tracks[activeTrack].id || activeTrack] = raceInputs().filter((input) => input.checked).map((input) => Number(input.value));
  persistSelections();
  raceDialog.close();
});
get("open-sheets").addEventListener("click", showReview);
document.querySelectorAll("[data-close]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});

const venues = [
  { id: "lava-lanes", name: "Lava Lanes", area: "Bend, OR", latitude: 44.058, longitude: -121.282, counter: "Self-service printer" },
  { id: "west-bend", name: "West Bend Demo Counter", area: "Bend, OR", latitude: 44.046, longitude: -121.334, counter: "Main entrance counter" },
];
const findVenue = (id) => venues.find((venue) => venue.id === id);
const pickupDialog = get("pickup-dialog");
const orderDialog = get("order-dialog");
const locationWarning = get("location-warning");
const paymentDialog = get("payment-dialog");
const paymentForm = get("payment-form");
const paymentButton = get("submit-payment");
const paymentStatus = get("payment-status");
const paymentMethods = {
  card: "Demo Visa •••• 4242",
  "apple-pay": "Apple Pay",
  "samsung-pay": "Samsung Pay",
  link: "Link",
};
const venueList = get("venue-list");
const locationStatus = get("location-status");
const nearbyButton = get("find-nearby");
const pickupKey = "racingpps-demo-pickup";
let pickupVenue;
let draftVenue;
let suggestedVenue;
let returnToReview = false;
let lookupVersion = 0;
const pickupRadiusMeters = 250;
let pickupName = "";
let pendingOrder;
let paymentTimer;
let orderStatusTimer;
let demoOrder;
const latestOrderKey = "racingpps-latest-demo-order";
const orderKey = (number) => "racingpps-demo-order-" + number;

function updatePickupLabel() {
  get("open-pickup").textContent = pickupVenue ? pickupVenue.name : "Pickup";
}

function renderVenues() {
  venueList.innerHTML = venues.map((venue) => `
    <label class="venue-option">
      <input type="radio" name="pickup" value="${venue.id}" ${draftVenue?.id === venue.id ? "checked" : ""}>
      <span><strong>${venue.name}</strong>
      <small>${venue.area} · ${venue.counter}</small></span>
      ${suggestedVenue === venue.id ? '<span class="nearby-label">Nearest</span>' : ""}
    </label>`).join("");
  get("confirm-pickup").disabled = !draftVenue;
}

function openPickup(continueOrder, scannedVenue) {
  returnToReview = continueOrder;
  draftVenue = scannedVenue || pickupVenue;
  suggestedVenue = undefined;
  nearbyButton.disabled = false;
  locationStatus.textContent = scannedVenue ? `QR location found: ${scannedVenue.name}.` : "";
  renderVenues();
  pickupDialog.showModal();
}

function distanceKm(latitude, longitude, venue) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const lat = radians(venue.latitude - latitude);
  const lon = radians(venue.longitude - longitude);
  const a = Math.sin(lat / 2) ** 2
    + Math.cos(radians(latitude)) * Math.cos(radians(venue.latitude)) * Math.sin(lon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function findNearby() {
  if (!navigator.geolocation) {
    locationStatus.textContent = "Location is unavailable. Choose a demo venue below.";
    return;
  }
  const version = ++lookupVersion;
  nearbyButton.disabled = true;
  locationStatus.textContent = "Finding nearby demo venues…";
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (version !== lookupVersion) return;
    nearbyButton.disabled = false;
    const distances = venues.map((venue) => ({
      venue, km: distanceKm(coords.latitude, coords.longitude, venue),
    })).sort((a, b) => a.km - b.km);
    const nearest = distances[0];
    suggestedVenue = undefined;
    if (coords.accuracy > 5000) {
      locationStatus.textContent = "Your location is too approximate to suggest a venue. Choose one below.";
    } else if (nearest.km > 16) {
      locationStatus.textContent = "No demo venues within 10 miles. You can still choose one for the simulation.";
    } else {
      suggestedVenue = nearest.venue.id;
      draftVenue = nearest.venue;
      locationStatus.textContent = `${nearest.venue.name} is about ${(nearest.km / 1.609).toFixed(1)} mi away. Confirm where you want to pick up.`;
    }
    renderVenues();
  }, () => {
    if (version !== lookupVersion) return;
    nearbyButton.disabled = false;
    locationStatus.textContent = "We couldn’t get your location. Choose a demo venue below.";
  }, { timeout: 8000, maximumAge: 60000 });
}

function orderRaces() {
  return tracks.flatMap((track, index) =>
    (selections[track.id || index] || []).map((number) => ({ track, number })));
}

function checkoutRaces(races) {
  return `<ul class="checkout-races">${races.map(({ track, number }) => {
    const { type, distance, surface, purse, post } = raceDetails(track, number);
    return `<li>
      <div class="checkout-race-heading"><strong>${track.name} · Race ${number}</strong><span>${post}</span></div>
      <p>${type} · ${distance} · ${surface}</p>
      <p>Purse <strong>${purse}</strong></p>
    </li>`;
  }).join("")}</ul>`;
}

function showReview() {
  clearInterval(orderStatusTimer);
  const races = orderRaces();
  get("order-title").textContent = "Checkout";
  get("order-body").innerHTML = races.length ? `
    <div class="pickup-summary">
      <strong>${pickupVenue ? `Pickup at ${pickupVenue.name}` : "Choose a pickup location"}</strong>
      ${pickupVenue ? `<p>${pickupVenue.counter} · ${pickupVenue.area}</p>` : ""}
    </div>
    <h3>Selected races</h3>${checkoutRaces(races)}
    <div class="checkout-total">
      <span>${races.length} ${races.length === 1 ? "race" : "races"} × ${formatPrice(racePriceCents)}</span>
      <strong>Total ${formatPrice(orderTotal(races.length))}</strong>
    </div>
    <form id="checkout-form">
      <label for="pickup-name">Pickup name</label>
      <input id="pickup-name" name="pickupName" type="text" autocomplete="name" maxlength="80" required>
      <p class="simulation-note">This name appears on your cover sheet. We’ll check whether you’re near the selected printer before payment.</p>
      <div id="pickup-proximity" class="pickup-proximity" role="status" aria-atomic="true"></div>
    </form>` : '<p class="empty">Choose a track and save races to start your order.</p>';
  if (races.length) get("pickup-name").value = pickupName;
  get("change-pickup").hidden = !races.length;
  get("change-pickup").textContent = pickupVenue ? "Change pickup" : "Choose pickup";
  get("continue-payment").hidden = !races.length;
  get("continue-payment").disabled = !pickupVenue;
  get("continue-payment").textContent = "Continue to payment";
  get("close-receipt").hidden = true;
  if (!orderDialog.open) orderDialog.showModal();
}

function renderCoverSheet({ number, venue, races, name, pages }) {
  return `<article class="packet-cover" aria-label="Cover sheet preview">
    <div class="cover-header"><img src="${logo}" alt="Racing PPs"><span>Pickup cover sheet</span></div>
    <div class="cover-order"><p>Order #${number}</p><h3>${escapeHtml(name)}</h3></div>
    <dl class="cover-meta">
      <div><dt>Pickup</dt><dd>${venue.name} · ${venue.counter}</dd></div>
      <div><dt>Packet</dt><dd>${pages} pages including cover</dd></div>
    </dl>
    <h4>Race summary</h4>
    <ul class="order-races">${races.map(({ track, number: race }) =>
      `<li>${track.name} · Race ${race}</li>`).join("")}</ul>
  </article>`;
}

function pickupProximity(coords, venue) {
  const { latitude, longitude, accuracy } = coords;
  if (![latitude, longitude, accuracy].every(Number.isFinite) || accuracy < 0) return "unknown";
  const meters = distanceKm(latitude, longitude, venue) * 1000;
  if (meters + accuracy <= pickupRadiusMeters) return "nearby";
  if (meters - accuracy > pickupRadiusMeters) return "far";
  return "unknown";
}

function confirmPaymentLocation(event) {
  event.preventDefault();
  const form = event.target;
  const venue = pickupVenue;
  const input = get("pickup-name");
  if (!venue || !input || !orderRaces().length) return;
  if (!input.value.trim()) {
    input.setCustomValidity("Enter the name you’ll use at pickup.");
    input.reportValidity();
    return;
  }
  const button = get("continue-payment");
  const status = get("pickup-proximity");
  if (button.disabled) return;
  button.disabled = true;
  status.textContent = `Checking whether you’re near ${venue.name}…`;
  let settled = false;
  const timeout = setTimeout(() => finish("unknown"), 8000);

  function finish(result) {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    if (!orderDialog.open || get("checkout-form") !== form || pickupVenue !== venue) return;
    button.disabled = false;
    if (result === "nearby") {
      if (input.value.trim()) showPayment();
      else status.textContent = "Pickup location confirmed. Enter your pickup name to continue.";
      return;
    }
    status.textContent = "";
    const reason = result === "far"
      ? `You appear to be away from ${venue.name}.`
      : `We couldn’t confirm that you’re near ${venue.name}.`;
    get("location-warning-message").textContent = `${reason} If you continue, this order will print at ${venue.name}. Continue only if you plan to pick it up there.`;
    locationWarning.showModal();
  }

  if (!window.isSecureContext || !navigator.geolocation) {
    finish("unknown");
    return;
  }
  navigator.geolocation.getCurrentPosition(({ coords }) => finish(pickupProximity(coords, venue)),
    () => finish("unknown"), { enableHighAccuracy: true, timeout: 6500, maximumAge: 30000 });
}

function showPayment() {
  const races = orderRaces();
  const name = get("pickup-name").value.trim();
  pickupName = name;
  pendingOrder = { venue: pickupVenue, races, name, pages: races.length + 1, totalCents: orderTotal(races.length) };
  paymentForm.reset();
  paymentForm.querySelector("fieldset").disabled = false;
  paymentButton.disabled = false;
  paymentStatus.textContent = "";
  const total = formatPrice(pendingOrder.totalCents);
  get("payment-total").textContent = total;
  paymentButton.textContent = `Pay ${total} · Demo`;
  get("payment-races").textContent = `${races.length} ${races.length === 1 ? "race" : "races"}`;
  get("payment-venue").textContent = `Pickup at ${pickupVenue.name}`;
  orderDialog.close();
  paymentDialog.showModal();
}

function processPayment(event) {
  event.preventDefault();
  if (!pendingOrder || paymentButton.disabled) return;
  const method = paymentMethods[new FormData(paymentForm).get("paymentMethod")];
  if (!method) return;

  paymentButton.disabled = true;
  paymentForm.querySelector("fieldset").disabled = true;
  paymentStatus.textContent = `Simulating payment with ${method}…`;
  paymentTimer = setTimeout(() => {
    if (!paymentDialog.open || !pendingOrder) return;
    const number = String(Math.floor(1000000 + Math.random() * 9000000));
    const order = { ...pendingOrder, number, method, queuedAt: Date.now(), offline: false };
    pendingOrder = undefined;
    paymentDialog.close();
    pickupName = "";
    selections = {};
    persistSelections();
    saveDemoOrder(order);
    showReceipt(order);
  }, 800);
}

function saveDemoOrder(order) {
  demoOrder = order;
  get("open-last-order").hidden = false;
  try {
    localStorage.setItem(orderKey(order.number), JSON.stringify(order));
    localStorage.setItem(latestOrderKey, order.number);
  } catch {
    // The current order can still be viewed while this page remains open.
  }
}

function loadDemoOrder(number) {
  try {
    if (!/^\d{7}$/.test(number || "")) return undefined;
    return JSON.parse(localStorage.getItem(orderKey(number))) || undefined;
  } catch {
    return undefined;
  }
}

function queueState(order) {
  if (order.offline) return "offline";
  const elapsed = Date.now() - order.queuedAt;
  if (elapsed < 4000) return "queued";
  if (elapsed < 10000) return "printing";
  return "printed";
}

function updateQueueStatus(order) {
  const state = queueState(order);
  const { venue } = order;
  const stages = {
    queued: ["Queued", `Your packet is in the print queue at ${venue.name}.`],
    printing: ["Printing", `Your packet is printing at ${venue.name}.`],
    printed: ["Printed", `Pick up your packet at the ${venue.counter.toLowerCase()} at ${venue.name}. Match the name or order number on the cover sheet.`],
    offline: ["Printer offline", `Your order is still queued at ${venue.name}. Printing will resume when the printer is back online.`],
  };
  const [label, message] = stages[state];
  const status = get("queue-status");
  if (status.dataset.state === state) return;
  status.dataset.state = state;
  get("queue-status-title").textContent = label;
  get("queue-status-message").textContent = message;
  const controls = get("printer-demo-controls");
  controls.hidden = state === "printed";
  get("toggle-printer").textContent = order.offline ? "Bring printer online" : "Take printer offline";
  const currentStep = ["queued", "printing", "printed"].indexOf(state === "offline" ? "queued" : state);
  document.querySelectorAll("[data-print-step]").forEach((step, index) => {
    step.classList.toggle("is-complete", index < currentStep);
    if (index === currentStep) step.setAttribute("aria-current", "step");
    else step.removeAttribute("aria-current");
  });
  if (state === "printed") clearInterval(orderStatusTimer);
}

function showReceipt(order) {
  clearInterval(orderStatusTimer);
  const { number, method } = order;
  get("order-title").textContent = "Order processed";
  get("order-body").innerHTML = `
    <div class="receipt-status">
      <p class="simulation-note">Demo order #${number} · ${formatPrice(order.totalCents ?? 0)} paid with ${method} (simulated)</p>
      <div id="queue-status" role="status" aria-atomic="true">
        <h3 id="queue-status-title"></h3>
        <p id="queue-status-message"></p>
      </div>
    </div>
    <ol class="queue-steps" aria-label="Print progress">
      <li data-print-step>Queued</li><li data-print-step>Printing</li><li data-print-step>Printed</li>
    </ol>
    <details class="cover-preview" open>
      <summary>Cover sheet preview</summary>
      ${renderCoverSheet(order)}
    </details>
    <div class="receipt-links">
      <a href="?order=${number}">Order status link</a>
      <span class="simulation-note">Opens in the browser that placed this order.</span>
    </div>
    <details id="printer-demo-controls" class="qr-demo">
      <summary>Printer demo controls</summary>
      <button id="toggle-printer" type="button" class="secondary"></button>
    </details>
    <p class="simulation-note">Demo only. No charge was made and no printer was contacted.</p>`;
  get("change-pickup").hidden = true;
  get("continue-payment").hidden = true;
  get("close-receipt").hidden = false;
  get("toggle-printer").addEventListener("click", () => {
    if (queueState(order) === "printed") return;
    order.offline = !order.offline;
    if (!order.offline) order.queuedAt = Date.now();
    saveDemoOrder(order);
    updateQueueStatus(order);
  });
  if (!orderDialog.open) orderDialog.showModal();
  updateQueueStatus(order);
  if (queueState(order) !== "printed") {
    orderStatusTimer = setInterval(() => updateQueueStatus(order), 350);
  }
}

get("open-last-order").addEventListener("click", () => {
  if (demoOrder) showReceipt(demoOrder);
});
orderDialog.addEventListener("close", () => {
  if (!orderDialog.open) clearInterval(orderStatusTimer);
});

get("open-pickup").addEventListener("click", () => openPickup(false));
nearbyButton.addEventListener("click", findNearby);
venueList.addEventListener("change", (event) => {
  draftVenue = findVenue(event.target.value);
  get("confirm-pickup").disabled = !draftVenue;
});
pickupDialog.addEventListener("close", () => {
  lookupVersion += 1;
  if (returnToReview) {
    returnToReview = false;
    showReview();
  }
});
get("confirm-pickup").addEventListener("click", () => {
  if (!draftVenue) return;
  pickupVenue = draftVenue;
  try { localStorage.setItem(pickupKey, pickupVenue.id); } catch { /* In-memory selection remains available. */ }
  updatePickupLabel();
  pickupDialog.close();
});
get("change-pickup").addEventListener("click", () => {
  pickupName = get("pickup-name").value;
  orderDialog.close();
  openPickup(true);
});
get("warning-change-pickup").addEventListener("click", () => {
  locationWarning.close();
  get("change-pickup").click();
});
get("warning-continue").addEventListener("click", () => {
  locationWarning.close();
  if (orderDialog.open && get("checkout-form").reportValidity()) {
    showPayment();
  }
});
get("order-body").addEventListener("submit", confirmPaymentLocation);
paymentForm.addEventListener("submit", processPayment);
paymentDialog.addEventListener("close", () => {
  clearTimeout(paymentTimer);
  if (pendingOrder) {
    pendingOrder = undefined;
    showReview();
  }
});
get("order-body").addEventListener("input", (event) => {
  if (event.target.id === "pickup-name") event.target.setCustomValidity("");
});
get("venue-demo-link").addEventListener("click", (event) => {
  event.preventDefault();
  draftVenue = findVenue("lava-lanes");
  locationStatus.textContent = "QR location found: Lava Lanes.";
  renderVenues();
});

try { pickupVenue = findVenue(localStorage.getItem(pickupKey)); } catch { /* Storage is optional. */ }
async function loadRaceCards() {
  const dateLabel = get("schedule-date");
  if (location.protocol !== "file:") {
    dateLabel.textContent = "Loading today’s race cards…";
    try {
      const response = await fetch("/api/racing");
      if (!response.ok) throw new Error("Schedule unavailable");
      const board = await response.json();
      tracks = board.tracks.map((track) => ({ ...track, name: escapeHtml(track.name), searchName: track.name, location: track.location === "CA" ? "Canada" : "USA", races: track.cards.length }));
      storageKey = "racingpps-live-" + board.date;
      get("cards-title").textContent = "Today’s Racing";
      dateLabel.textContent = `PuntersEdge · ${board.date}`;
    } catch {
      dateLabel.textContent = "Live schedule unavailable · sample race cards";
    }
  }
  restoreSelections();
  renderTracks();
  refreshSheetCount();
}

get("race-unit-price").textContent = `${formatPrice(racePriceCents)} per race`;
loadRaceCards();
updatePickupLabel();
const params = new URLSearchParams(location.search);
try { demoOrder = loadDemoOrder(localStorage.getItem(latestOrderKey)); } catch { /* Storage is optional. */ }
get("open-last-order").hidden = !demoOrder;
const orderParam = params.get("order");
const venueParam = params.get("venue");
if (orderParam) {
  const requestedOrder = loadDemoOrder(orderParam);
  if (requestedOrder) showReceipt(requestedOrder);
  else {
    showReview();
    get("order-title").textContent = "Order status unavailable";
    get("order-body").innerHTML = '<p>Open the link in the browser that placed the demo order.</p>';
    get("change-pickup").hidden = true;
    get("continue-payment").hidden = true;
    get("close-receipt").hidden = false;
  }
} else if (venueParam) {
  const scannedVenue = findVenue(venueParam);
  openPickup(false, scannedVenue);
  if (!scannedVenue) locationStatus.textContent = "This venue link is invalid. Choose a demo location below.";
  const url = new URL(location.href);
  url.searchParams.delete("venue");
  try { history.replaceState(null, "", url); } catch { /* File URLs may restrict history updates. */ }
}
