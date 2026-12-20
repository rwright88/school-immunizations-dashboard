const countyMap = document.querySelector("#county-map");
const mapGrade = document.querySelector("#map-grade");
const mapMeasure = document.querySelector("#map-measure");
const countyTooltip = document.querySelector("#county-tooltip");
let highlightedCounty = null;

// Fixed percentage cutoffs keep a measure comparable across grades.
const measureCutoffs = {
  Tdap_Percent: [85, 90, 93, 96],
  MCV4_1st_Dose_Percent: [80, 85, 90, 95],
  "MCV4_16+_1_Dose_Percent": [1, 2, 4, 6],
  "MCV4_2nd_Dose_16+_Percent": [80, 85, 90, 95],
  Varicella_Had_Disease_Percent: [0.1, 0.3, 0.5, 1],
  Medical_Exemption_Percent: [0.1, 0.3, 0.5, 1],
  Religious_Exemption_Percent: [1, 2, 4, 6],
  Philosophical_Exemption_Percent: [1, 2, 4, 6],
  Enrolled_Provisionally_Percent: [0.5, 1, 1.5, 2],
  Denied_Admission_Percent: [0.1, 0.2, 0.3, 0.5],
  Noncompliant_and_Attending_Percent: [0.5, 1, 2, 4],
};

function mapBands(key) {
  const cutoffs = measureCutoffs[key] ?? [90, 92, 94, 96];
  const colors = ["#d6eafa", "#98c9f0", "#529cdb", "#1c65b3", "#10376e"];
  return [0, ...cutoffs].map((min, index) => {
    const next = cutoffs[index];
    let label;
    if (index === 0) label = next === 0.1 ? "0%" : `Below ${next}%`;
    else if (next === undefined) label = `${min}% and above`;
    else {
      const max = Math.round(next * 10 - 1) / 10;
      label = min === max ? `${min}%` : `${min}–${max}%`;
    }
    return { min, label, color: colors[index] };
  });
}

function updateMapMeasures() {
  const previous = mapMeasure.value;
  const rows = totals.filter((row) => row.Grade === mapGrade.value);
  mapMeasure.replaceChildren();
  for (const [label, fields] of [
    ["Immunization coverage", coverageFields],
    ["Exemptions and enrollment status", enrollmentFields],
  ]) {
    const group = document.createElement("optgroup");
    group.label = label;
    for (const [key, name] of fields) {
      if (rows.some((row) => Number.isFinite(row[key]))) {
        group.append(new Option(name, key));
      }
    }
    mapMeasure.append(group);
  }
  mapMeasure.value = previous;
  if (!mapMeasure.value) mapMeasure.value = "MMR_Percent";
  if (!mapMeasure.value) mapMeasure.selectedIndex = 0;
}

function mapMeasureLabel() {
  const name = mapMeasure.selectedOptions[0].text;
  const vaccine = coverageFields.some(([key]) => key === mapMeasure.value);
  return vaccine && mapMeasure.value !== "Varicella_Had_Disease_Percent"
    ? `${name} coverage` : name;
}

function mapRate(rate) {
  return Number.isFinite(rate) && rate >= 0 && rate <= 1
    ? percentFormatter.format(rate) : "No data";
}

function renderCountyMap() {
  hideCountyTooltip();
  const grade = mapGrade.value;
  const key = mapMeasure.value;
  document.querySelector("#map-title").textContent = `${grade} ${mapMeasureLabel()}`;
  const bands = mapBands(key);
  const missing = { label: "No data", color: "#c5cbd3" };
  let hasMissing = false;
  for (const path of countyMap.querySelectorAll("[data-county]")) {
    const county = path.dataset.county;
    const rate = findTotal(county, grade)?.[key];
    const value = mapRate(rate);
    // Match the one-decimal precision displayed in the tooltip and legend.
    const percentage = Math.round(rate * 1000) / 10;
    const band = value === missing.label
      ? missing : bands.findLast(({ min }) => percentage >= min);
    if (band === missing) hasMissing = true;
    path.setAttribute("fill", band.color);
    path.setAttribute("aria-label", `${county} County, ${value}`);
  }

  if (hasMissing) bands.push(missing);
  document.querySelector("#map-legend").replaceChildren(...bands.map(({ color, label }) => {
    const item = document.createElement("li");
    item.style.setProperty("--color", color);
    item.textContent = label;
    return item;
  }));
  const focused = countyMap.querySelector("[data-county]:focus");
  if (focused) showCountyTooltip(focused);
}

function positionCountyTooltip() {
  if (!highlightedCounty) return;
  const county = highlightedCounty.getBoundingClientRect();
  const map = countyMap.getBoundingClientRect();
  const { width, height } = countyTooltip.getBoundingClientRect();
  const center = county.left + county.width / 2 - map.left;
  const left = Math.max(0, Math.min(center - width / 2, map.width - width));
  // Keep all counties tappable when the tooltip takes up most of a small map.
  const fitsOutside = map.top >= height + 18 || innerHeight - map.bottom >= height + 18;
  const anchor = map.width < width * 2 && fitsOutside ? map : county;
  const above = anchor.top - height - 10;
  const below = anchor.bottom + 10;
  const top = above >= 8 || below + height > innerHeight - 8 ? above : below;
  countyTooltip.style.left = `${left}px`;
  countyTooltip.style.top = `${top - map.top}px`;
}

function hideCountyTooltip() {
  if (!highlightedCounty) return;
  highlightedCounty.removeAttribute("aria-describedby");
  highlightedCounty = null;
  countyTooltip.hidden = true;
  countyMap.querySelector(".county-outline").removeAttribute("d");
}

function showCountyTooltip(path) {
  if (highlightedCounty === path) return;
  hideCountyTooltip();
  highlightedCounty = path;
  const county = path.dataset.county;
  const row = findTotal(county, mapGrade.value);
  const state = findTotal("Pennsylvania", mapGrade.value);
  const key = mapMeasure.value;
  document.querySelector("#tooltip-county").textContent = `${county} County`;
  document.querySelector("#tooltip-measure").textContent = mapMeasureLabel();
  document.querySelector("#tooltip-rate").textContent = mapRate(row?.[key]);
  document.querySelector("#tooltip-state").textContent = mapRate(state?.[key]);
  document.querySelector("#tooltip-enrollment").textContent =
    row?.Total_Students_Enrolled?.toLocaleString("en-US") ?? "No data";
  path.setAttribute("aria-describedby", countyTooltip.id);
  countyMap.querySelector(".county-outline").setAttribute("d", path.getAttribute("d"));
  countyTooltip.hidden = false;
  positionCountyTooltip();
}

function setupCountyInteractions(svg) {
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-labelledby", "map-title");
  svg.setAttribute("aria-describedby", "map-help");
  // Paint above adjoining counties without moving the focused path in the DOM.
  const outline = document.createElementNS(svg.namespaceURI, "path");
  outline.classList.add("county-outline");
  outline.setAttribute("aria-hidden", "true");
  svg.append(outline);

  // One tab stop for the map, with arrow keys following alphabetical SVG order.
  const paths = [...svg.querySelectorAll("[data-county]")];
  let current = paths[0];
  paths.forEach((path, index) => {
    path.setAttribute("role", "img");
    path.tabIndex = index === 0 ? 0 : -1;
    path.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") showCountyTooltip(path);
    });
    path.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse" && path === highlightedCounty) hideCountyTooltip();
    });
    path.addEventListener("click", () => showCountyTooltip(path));
    path.addEventListener("focus", () => {
      current.tabIndex = -1;
      current = path;
      path.tabIndex = 0;
      showCountyTooltip(path);
    });
    path.addEventListener("blur", () => {
      if (path === highlightedCounty) hideCountyTooltip();
    });
    path.addEventListener("keydown", (event) => {
      const last = paths.length - 1;
      let next;
      switch (event.key) {
        case "ArrowUp":
        case "ArrowLeft": next = index === 0 ? last : index - 1; break;
        case "ArrowDown":
        case "ArrowRight": next = index === last ? 0 : index + 1; break;
        case "Home": next = 0; break;
        case "End": next = last; break;
        case "Enter":
        case " ": showCountyTooltip(path); break;
        default: return;
      }
      event.preventDefault();
      if (next !== undefined) paths[next].focus();
    });
  });
  document.addEventListener("pointerdown", (event) => {
    if (event.target !== highlightedCounty) hideCountyTooltip();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") hideCountyTooltip();
  });
  globalThis.addEventListener("resize", positionCountyTooltip);
}

export function setupCountyMap(svg) {
  countyMap.replaceChildren(svg);
  setupCountyInteractions(svg);
  for (const grade of gradeOrder) {
    if (totals.some((row) => row.Grade === grade)) mapGrade.add(new Option(grade, grade));
  }
  mapGrade.addEventListener("change", () => {
    updateMapMeasures();
    renderCountyMap();
  });
  mapMeasure.addEventListener("change", renderCountyMap);
  updateMapMeasures();
  renderCountyMap();
  document.querySelector(".map-filters").hidden = false;
  document.querySelector("#map-help").hidden = false;
  globalThis.addEventListener("hashchange", hideCountyTooltip);
}
