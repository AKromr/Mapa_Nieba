(function () {
  const state = {
    latitude: 52.2297,
    longitude: 21.0122,
    date: "",
    time: "",
    constellations: window.APP_CONSTELLATIONS,
    backgroundStars: [],
    visibleConstellations: [],
    constellationNames: {},
    constellationLines: {},
    highlighted: new Set()
  };

  const latitudeInput = document.getElementById("latitude");
  const longitudeInput = document.getElementById("longitude");
  const dateInput = document.getElementById("date");
  const timeInput = document.getElementById("time");
  const form = document.getElementById("observation-form");
  const canvas = document.getElementById("sky-canvas");
  const summary = document.getElementById("observation-summary");
  const list = document.getElementById("constellation-list");
  const searchInput = document.getElementById("constellation-search");
  const selectedList = document.getElementById("selected-constellations");
  const clearButton = document.getElementById("clear-constellations");

  let polandMap;

  function init() {
    setCurrentDateTime();
    state.date = dateInput.value;
    state.time = timeInput.value;

    polandMap = window.initPolandMap((lat, lng) => {
      latitudeInput.value = lat;
      longitudeInput.value = lng;
      updateStateFromInputs();
      render();
      loadRealSkyData();
    });

    buildConstellationList();
    bindEvents();
    window.initSky3d("sky-3d");
    render();
    loadRealSkyData();
  }

  function setCurrentDateTime() {
    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const time = now.toTimeString().slice(0, 5);
    dateInput.value = date;
    timeInput.value = time;
  }

  function bindEvents() {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      updateStateFromInputs();
      polandMap.setMarker(state.latitude, state.longitude);
      render();
      loadRealSkyData();
    });

    document.getElementById("download-pdf").addEventListener("click", () => {
      window.exportSkyMapPdf(canvas);
    });

    searchInput.addEventListener("input", buildConstellationList);

    clearButton.addEventListener("click", () => {
      state.highlighted.clear();
      buildConstellationList();
      render();
    });
  }

  function updateStateFromInputs() {
    state.latitude = Number(latitudeInput.value);
    state.longitude = Number(longitudeInput.value);
    state.date = dateInput.value;
    state.time = timeInput.value;
  }

  function buildConstellationList() {
    list.innerHTML = "";
    const query = normalizeText(searchInput.value);
    const constellations = state.visibleConstellations.filter((constellation) => {
      return normalizeText(`${constellation.name} ${constellation.code}`).includes(query);
    });

    if (constellations.length === 0) {
      list.innerHTML = '<div class="constellation-item">Brak wyników.</div>';
      return;
    }

    constellations.forEach((constellation) => {
      const row = document.createElement("div");
      row.className = "constellation-item";

      const label = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = constellation.code;
      checkbox.checked = state.highlighted.has(constellation.code);
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) {
          state.highlighted.add(constellation.code);
        } else {
          state.highlighted.delete(constellation.code);
        }
        updateSelectedConstellations();
        render();
      });

      const text = document.createElement("span");
      const name = document.createElement("strong");
      name.textContent = constellation.name;
      const meta = document.createElement("span");
      meta.className = "constellation-meta";
      meta.textContent = `${constellation.code} | najjaśniejsza: ${constellation.brightest} mag`;
      text.append(name, meta);
      label.append(checkbox, text);

      const altitude = document.createElement("span");
      altitude.className = "altitude";
      altitude.textContent = `${constellation.averageAltitude}°`;

      row.append(label, altitude);
      list.append(row);
    });

    updateSelectedConstellations();
  }

  function updateSelectedConstellations() {
    const selected = [...state.highlighted]
      .map((code) => ({
        code,
        name: state.constellationNames[code] || code
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "pl"));

    selectedList.innerHTML = "";

    if (selected.length === 0) {
      selectedList.textContent = "Brak zaznaczeń.";
      return;
    }

    selected.forEach((item) => {
      const chip = document.createElement("span");
      chip.className = "selected-chip";

      const name = document.createElement("span");
      name.textContent = item.name;

      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "chip-remove";
      remove.setAttribute("aria-label", `Usuń ${item.name}`);
      remove.textContent = "x";
      remove.addEventListener("click", () => {
        state.highlighted.delete(item.code);
        buildConstellationList();
        render();
      });

      chip.append(name, remove);
      selectedList.append(chip);
    });
  }

  function normalizeText(value) {
    return value
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function render() {
    summary.textContent = `${state.date} ${state.time}, ${state.latitude.toFixed(4)}, ${state.longitude.toFixed(4)}`;
    window.drawSkyMap(canvas, state);
    window.updateSky3d(state);
  }

  async function loadRealSkyData() {
    const params = new URLSearchParams({
      lat: state.latitude,
      lon: state.longitude,
      date: state.date,
      time: state.time
    });

    try {
      const response = await fetch(`/api/sky?${params.toString()}`);

      if (!response.ok) {
        throw new Error("Nie udało się pobrać danych nieba.");
      }

      const data = await response.json();
      state.backgroundStars = data.stars;
      state.visibleConstellations = data.constellations;
      state.constellationLines = data.constellationLines || {};
      state.constellationNames = Object.fromEntries(
        state.visibleConstellations.map((item) => [item.code, item.name])
      );

      const availableCodes = new Set(state.visibleConstellations.map((item) => item.code));
      state.highlighted.forEach((code) => {
        if (!availableCodes.has(code)) {
          state.highlighted.delete(code);
        }
      });

      buildConstellationList();
      updateSelectedConstellations();
      render();
    } catch (error) {
      console.error(error);
      list.innerHTML = '<div class="constellation-item">Nie udało się wczytać katalogu gwiazd.</div>';
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
