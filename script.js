const countySelect = document.querySelector("#county-select");
const schoolInput = document.querySelector("#school-select");
const clearSchool = document.querySelector("#clear-school");
const schoolPopup = document.querySelector(".school-popup");
const schoolOptions = document.querySelector("#school-options");
const noSchools = document.querySelector("#no-schools");
const schoolCount = document.querySelector("#school-count");
const gradeSelect = document.querySelector("#grade-select");
const statusMessage = document.querySelector("#status");
const results = document.querySelector("#results");
const notes = document.querySelector("#notes");

document.querySelector("#show-notes").addEventListener("click", () => {
  notes.showModal();
  notes.scrollTop = 0;
});

const coverageFields = [
  ["DTaP_Percent", "DTaP"],
  ["Polio_Percent", "Polio"],
  ["MMR_Percent", "MMR"],
  ["Hep_B_Percent", "Hepatitis B"],
  ["Varicella_Had_Disease_Percent", "Varicella — had disease"],
  ["Varicella_Percent", "Varicella vaccine"],
  ["Tdap_Percent", "Tdap"],
  ["MCV4_1st_Dose_Percent", "MCV4 — 1st dose"],
  ["MCV4_16+_1_Dose_Percent", "MCV4 — 1 dose at age 16+"],
  ["MCV4_2nd_Dose_16+_Percent", "MCV4 — 2nd dose at age 16+"],
];

const enrollmentFields = [
  ["Medical_Exemption_Percent", "Medical exemption"],
  ["Religious_Exemption_Percent", "Religious exemption"],
  ["Philosophical_Exemption_Percent", "Philosophical exemption"],
  ["Enrolled_Provisionally_Percent", "Enrolled provisionally"],
  ["Denied_Admission_Percent", "Denied admission"],
  ["Noncompliant_and_Attending_Percent", "Noncompliant and attending"],
];

const percentFormatter = new Intl.NumberFormat("en-US", {
  style: "percent",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

let records = [];
let schools = [];
let selectedSchool = "";
let activeIndex = -1;

function uniqueSorted(values) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

function setOptions(select, values, placeholder) {
  select.replaceChildren(new Option(placeholder, ""));

  values.forEach((value) => {
    select.add(new Option(value, value));
  });

  select.disabled = values.length === 0;
}

function resetResults(message) {
  results.hidden = true;
  statusMessage.textContent = message;
}

function renderStats(containerId, fields, record) {
  const container = document.querySelector(containerId);
  container.replaceChildren();

  fields.forEach(([key, label]) => {
    const card = document.createElement("div");
    card.className = "stat-card";

    const term = document.createElement("dt");
    term.textContent = label;

    const value = document.createElement("dd");
    if (record[key] === null || record[key] === undefined) {
      value.textContent = "N/A";
      value.className = "missing";
    } else {
      value.textContent = percentFormatter.format(record[key]);
    }

    card.append(term, value);
    container.append(card);
  });
}

function showRecord(record, message = "Results updated.") {
  const enrollment = record.Total_Students_Enrolled;
  document.querySelector("#result-location").textContent =
    `${record.County} County · ${record.Grade}`;
  document.querySelector("#result-title").textContent = record.School;
  document.querySelector("#enrollment-value").textContent = enrollment
    .toLocaleString("en-US");

  const lowEnrollment = enrollment < 20;
  document.querySelector("#low-enrollment").hidden = !lowEnrollment;
  document.querySelector("#statistics").hidden = lowEnrollment;
  if (!lowEnrollment) {
    renderStats("#coverage-stats", coverageFields, record);
    renderStats("#status-stats", enrollmentFields, record);
  }

  statusMessage.textContent = message;
  results.hidden = false;
}

function positionSchoolPopup() {
  if (schoolPopup.hidden) return;

  // Account for the on-screen keyboard when deciding which way to open.
  const viewport = globalThis.visualViewport;
  const rect = schoolInput.getBoundingClientRect();
  const above = rect.top - (viewport?.offsetTop ?? 0);
  const below = (viewport?.height ?? globalThis.innerHeight) - above -
    rect.height;
  const openAbove = below < 240 && above > below;
  schoolPopup.classList.toggle("above", openAbove);
  const space = Math.max(88, (openAbove ? above : below) - 16);
  schoolPopup.style.setProperty("--available-space", `${space}px`);
}

function highlightSchool(index) {
  schoolOptions.children[activeIndex]?.setAttribute("aria-selected", "false");
  activeIndex = index;
  const option = schoolOptions.children[index];
  if (option) {
    option.setAttribute("aria-selected", "true");
    schoolInput.setAttribute("aria-activedescendant", option.id);
    option.scrollIntoView({ block: "nearest" });
  } else {
    schoolInput.removeAttribute("aria-activedescendant");
  }
}

function schoolQuery() {
  return schoolInput.value.trim().toLowerCase().replace(/\s+/g, " ");
}

function matchingSchools(query) {
  if (!query) return schools;

  const words = query.split(" ");
  const exact = [];
  const prefixes = [];
  const partial = [];

  // The county list is already alphabetical, so each group stays sorted.
  for (const name of schools) {
    const lower = name.toLowerCase();
    if (lower === query) exact.push(name);
    else if (lower.startsWith(query)) prefixes.push(name);
    else if (words.every((word) => lower.includes(word))) partial.push(name);
  }
  return [...exact, ...prefixes, ...partial];
}

function showSchools() {
  const matches = matchingSchools(selectedSchool ? "" : schoolQuery());
  const options = matches.map((name, index) => {
    const option = document.createElement("li");
    option.id = `school-option-${index}`;
    option.setAttribute("role", "option");
    option.setAttribute("aria-selected", "false");
    option.textContent = name;
    return option;
  });

  schoolOptions.replaceChildren(...options);
  noSchools.hidden = matches.length > 0;
  schoolPopup.hidden = false;
  schoolInput.setAttribute("aria-expanded", "true");
  positionSchoolPopup();
  schoolPopup.scrollTop = 0;
  highlightSchool(matches.indexOf(selectedSchool));
  const noun = matches.length === 1 ? "school" : "schools";
  schoolCount.textContent = matches.length
    ? `${matches.length} ${noun} available.`
    : noSchools.textContent;
}

function closeSchools() {
  highlightSchool(-1);
  schoolPopup.hidden = true;
  schoolInput.setAttribute("aria-expanded", "false");
  schoolCount.textContent = "";
}

function resetSchool() {
  selectedSchool = "";
  clearSchool.hidden = !schoolInput.value;
  setOptions(gradeSelect, [], "Select a school first");
  resetResults(
    countySelect.value
      ? "Choose a school from the list."
      : "Choose a county to begin.",
  );
}

countySelect.addEventListener("change", () => {
  schools = uniqueSorted(
    records
      .filter((record) => record.County === countySelect.value)
      .map((record) => record.School),
  );
  closeSchools();
  schoolInput.disabled = !countySelect.value;
  schoolInput.placeholder = countySelect.value
    ? "Search or select a school"
    : "Select a county first";
  schoolInput.value = "";
  resetSchool();
});

schoolInput.addEventListener("focus", () => {
  showSchools();
  if (selectedSchool) schoolInput.select();
});
schoolInput.addEventListener("click", () => {
  if (schoolPopup.hidden) showSchools();
  if (selectedSchool) schoolInput.select();
});
schoolInput.addEventListener("blur", closeSchools);
schoolInput.addEventListener("input", () => {
  if (selectedSchool) resetSchool();
  else clearSchool.hidden = !schoolInput.value;
  showSchools();
});

schoolInput.addEventListener("keydown", (event) => {
  if (event.isComposing) return;
  const { key } = event;
  if (key === "ArrowDown" || key === "ArrowUp") {
    event.preventDefault();
    if (schoolPopup.hidden) showSchools();
    const last = schoolOptions.children.length - 1;
    if (last < 0) return;
    if (key === "ArrowDown") {
      highlightSchool(Math.min(activeIndex + 1, last));
    } else {
      highlightSchool(activeIndex < 0 ? last : Math.max(activeIndex - 1, 0));
    }
  } else if (!schoolPopup.hidden && key === "Escape") {
    event.preventDefault();
    closeSchools();
  } else if (!schoolPopup.hidden && (key === "Enter" || key === "Tab")) {
    if (key === "Enter") event.preventDefault();
    const first = schoolOptions.firstElementChild;
    const exactMatch = first?.textContent.toLowerCase() === schoolQuery();
    const option = schoolOptions.children[activeIndex] ??
      (key === "Enter" || exactMatch ? first : null);
    if (option && !event.shiftKey) chooseSchool(option.textContent);
    else closeSchools();
  }
});

// Keep focus on the input until the click has selected an option.
schoolPopup.addEventListener("mousedown", (event) => event.preventDefault());
schoolOptions.addEventListener("click", (event) => {
  const option = event.target.closest('[role="option"]');
  if (!option) return;
  chooseSchool(option.textContent);
  if (event.pointerType === "touch") schoolInput.blur();
});
clearSchool.addEventListener("click", () => {
  schoolInput.value = "";
  resetSchool();
  if (document.activeElement === schoolInput) showSchools();
  schoolInput.focus();
});

globalThis.addEventListener("resize", positionSchoolPopup);
globalThis.addEventListener("scroll", positionSchoolPopup);
globalThis.visualViewport?.addEventListener("resize", positionSchoolPopup);
globalThis.visualViewport?.addEventListener("scroll", positionSchoolPopup);

function chooseSchool(name) {
  closeSchools();
  schoolInput.value = name;
  schoolInput.setSelectionRange(0, 0);
  clearSchool.hidden = false;
  if (name === selectedSchool) return;
  selectedSchool = name;

  const schoolRecords = records.filter(
    (record) =>
      record.County === countySelect.value &&
      record.School === selectedSchool,
  );

  const gradeOrder = ["Kindergarten", "7th Grade", "12th Grade"];
  const availableGrades = new Set(schoolRecords.map((record) => record.Grade));
  const grades = gradeOrder.filter((grade) => availableGrades.has(grade));

  setOptions(gradeSelect, grades, "Select a grade level");

  if (grades.length === 1) {
    const [onlyGrade] = grades;
    gradeSelect.value = onlyGrade;

    const record = schoolRecords.find((item) => item.Grade === onlyGrade);
    if (record) {
      showRecord(
        record,
        `${onlyGrade} was selected automatically because it is the only grade level available.`,
      );
    }
    return;
  }

  resetResults("Now select a grade level.");
}

gradeSelect.addEventListener("change", () => {
  if (!gradeSelect.value) {
    resetResults("Choose a grade level to view statistics.");
    return;
  }

  const record = records.find(
    (item) =>
      item.County === countySelect.value &&
      item.School === selectedSchool &&
      item.Grade === gradeSelect.value,
  );

  if (record) {
    showRecord(record);
  } else {
    resetResults("No record was found for that selection.");
  }
});

async function loadData() {
  try {
    const response = await fetch("data.json");
    if (!response.ok) {
      throw new Error(`Data request failed with status ${response.status}`);
    }

    records = await response.json();
    setOptions(
      countySelect,
      uniqueSorted(records.map((record) => record.County)),
      "Select a county",
    );
    statusMessage.textContent = "Choose a county to begin.";
  } catch (error) {
    console.error(error);
    statusMessage.textContent =
      "Unable to load immunization data. Please refresh the page or try again later.";
    statusMessage.classList.add("error");
  }
}

loadData();
