const storageKey = "icuTasks.v1";
const priorityRank = { High: 0, Normal: 1, Low: 2 };
const state = loadState();

const mainApp = document.querySelector("#mainApp");
const coverSheet = document.querySelector("#coverSheet");
const patientList = document.querySelector("#patientList");
const patientLabelInput = document.querySelector("#patientLabelInput");
const roomInput = document.querySelector("#roomInput");
const acuityInput = document.querySelector("#acuityInput");
const addPatientButton = document.querySelector("#addPatientButton");
const searchInput = document.querySelector("#searchInput");
const emptyState = document.querySelector("#emptyState");
const patientDetail = document.querySelector("#patientDetail");
const selectedRoom = document.querySelector("#selectedRoom");
const selectedLabel = document.querySelector("#selectedLabel");
const selectedPatientChips = document.querySelector("#selectedPatientChips");
const selectedLabelInput = document.querySelector("#selectedLabelInput");
const selectedRoomInput = document.querySelector("#selectedRoomInput");
const selectedAcuity = document.querySelector("#selectedAcuity");
const selectedIoGoalInput = document.querySelector("#selectedIoGoalInput");
const selectedTagPicker = document.querySelector("#selectedTagPicker");
const removePatientButton = document.querySelector("#removePatientButton");
const taskForm = document.querySelector("#taskForm");
const taskTextInput = document.querySelector("#taskTextInput");
const taskCategoryInput = document.querySelector("#taskCategoryInput");
const taskPriorityInput = document.querySelector("#taskPriorityInput");
const taskDueInput = document.querySelector("#taskDueInput");
const taskList = document.querySelector("#taskList");
const allTaskList = document.querySelector("#allTaskList");
const clearDoneButton = document.querySelector("#clearDoneButton");
const exportButton = document.querySelector("#exportButton");
const importInput = document.querySelector("#importInput");
const patientCount = document.querySelector("#patientCount");
const openTaskCount = document.querySelector("#openTaskCount");
const dueSoonCount = document.querySelector("#dueSoonCount");
const highPriorityCount = document.querySelector("#highPriorityCount");
const filterButtons = [...document.querySelectorAll("[data-filter]")];
const coverRowCount = document.querySelector("#coverRowCount");
const coverUpdatedClock = document.querySelector("#coverUpdatedClock");
const coverPatientRows = document.querySelector("#coverPatientRows");
const coverEmpty = document.querySelector("#coverEmpty");
const specialTags = ["New Admit", "BOLT", "OHT", "ECMO"];

let activeTaskFilter = "open";
let coverTimer = null;

if (mainApp) initMainApp();
if (coverSheet) initCoverSheet();

function initMainApp() {
  addPatientButton.addEventListener("click", addPatient);
  patientLabelInput.addEventListener("keydown", submitPatientOnEnter);
  roomInput.addEventListener("keydown", submitPatientOnEnter);
  searchInput.addEventListener("input", render);
  selectedLabelInput.addEventListener("input", updateSelectedLabel);
  selectedRoomInput.addEventListener("input", updateSelectedRoom);
  selectedAcuity.addEventListener("change", updateSelectedAcuity);
  selectedIoGoalInput.addEventListener("input", updateSelectedIoGoal);
  removePatientButton.addEventListener("click", removeSelectedPatient);
  taskForm.addEventListener("submit", addTask);
  clearDoneButton.addEventListener("click", clearDoneTasks);
  exportButton.addEventListener("click", exportData);
  importInput.addEventListener("change", importData);

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeTaskFilter = button.dataset.filter;
      render();
    });
  });

  render();
}

function initCoverSheet() {
  renderCoverSheet();
  coverTimer = setInterval(updateCoverTimers, 1000);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearInterval(coverTimer);
      coverTimer = null;
      return;
    }

    updateCoverTimers();
    coverTimer = coverTimer || setInterval(updateCoverTimers, 1000);
  });
}

function loadState() {
  const fallback = { selectedPatientId: null, patients: [] };

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (!saved || !Array.isArray(saved.patients)) return fallback;
    return {
      selectedPatientId: saved.selectedPatientId || saved.patients[0]?.id || null,
      patients: saved.patients.map(normalizePatient)
    };
  } catch {
    return fallback;
  }
}

function normalizePatient(patient) {
  return {
    ...patient,
    label: patient.label || patient.name || "Unlabeled patient",
    room: patient.room || "No room",
    acuity: patient.acuity || "Watcher",
    tags: Array.isArray(patient.tags) ? patient.tags : [],
    ioGoal: patient.ioGoal || "",
    ioReadings: Array.isArray(patient.ioReadings) ? patient.ioReadings : [],
    tasks: Array.isArray(patient.tasks) ? patient.tasks : []
  };
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(state));
}

function createId() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function submitPatientOnEnter(event) {
  if (event.key === "Enter") addPatient();
}

function addPatient() {
  const label = patientLabelInput.value.trim();
  const room = roomInput.value.trim();

  if (!label && !room) {
    patientLabelInput.focus();
    return;
  }

  const patient = {
    id: createId(),
    label: label || "Unlabeled patient",
    room: room || "No room",
    acuity: acuityInput.value,
    tags: [],
    ioGoal: "",
    ioReadings: [],
    tasks: [],
    createdAt: new Date().toISOString()
  };

  state.patients.push(patient);
  state.selectedPatientId = patient.id;
  patientLabelInput.value = "";
  roomInput.value = "";
  acuityInput.value = "Watcher";
  saveState();
  render();
  taskTextInput.focus();
}

function updateSelectedAcuity() {
  const patient = getSelectedPatient();
  if (!patient) return;
  patient.acuity = selectedAcuity.value;
  saveState();
  renderSelectedPatientHeader(patient);
  renderPatients();
}

function updateSelectedLabel() {
  const patient = getSelectedPatient();
  if (!patient) return;
  patient.label = selectedLabelInput.value.trim() || "Unlabeled patient";
  saveState();
  renderSelectedPatientHeader(patient);
  renderPatients();
}

function updateSelectedRoom() {
  const patient = getSelectedPatient();
  if (!patient) return;
  patient.room = selectedRoomInput.value.trim() || "No room";
  saveState();
  renderSelectedPatientHeader(patient);
  renderPatients();
  renderAllTasks();
}

function updateSelectedIoGoal() {
  const patient = getSelectedPatient();
  if (!patient) return;
  patient.ioGoal = selectedIoGoalInput.value.trim();
  saveState();
  renderSelectedPatientHeader(patient);
  renderPatients();
}

function toggleSelectedTag(tag, checked) {
  const patient = getSelectedPatient();
  if (!patient) return;
  const tags = new Set(patient.tags);
  if (checked) tags.add(tag);
  else tags.delete(tag);
  patient.tags = [...tags];
  saveState();
  renderSelectedPatientHeader(patient);
  renderPatients();
}

function removeSelectedPatient() {
  const patient = getSelectedPatient();
  if (!patient) return;

  const confirmation = confirm(`Remove ${patient.label} and all tasks?`);
  if (!confirmation) return;

  state.patients = state.patients.filter((item) => item.id !== patient.id);
  state.selectedPatientId = state.patients[0]?.id || null;
  saveState();
  render();
}

function addTask(event) {
  event.preventDefault();
  const patient = getSelectedPatient();
  const text = taskTextInput.value.trim();

  if (!patient || !text) {
    taskTextInput.focus();
    return;
  }

  patient.tasks.push({
    id: createId(),
    text,
    category: taskCategoryInput.value,
    priority: taskPriorityInput.value,
    dueAt: taskDueInput.value ? new Date(taskDueInput.value).toISOString() : null,
    done: false,
    createdAt: new Date().toISOString()
  });

  taskTextInput.value = "";
  taskPriorityInput.value = "Normal";
  taskDueInput.value = "";
  saveState();
  render();
  taskTextInput.focus();
}

function clearDoneTasks() {
  const patient = getSelectedPatient();
  if (!patient) return;
  patient.tasks = patient.tasks.filter((task) => !task.done);
  saveState();
  render();
}

function getSelectedPatient() {
  return state.patients.find((patient) => patient.id === state.selectedPatientId) || null;
}

function getOpenTasks(patient) {
  return patient.tasks.filter((task) => !task.done);
}

function render() {
  if (!state.selectedPatientId && state.patients.length) {
    state.selectedPatientId = state.patients[0].id;
  }

  renderSummary();
  renderPatients();
  renderSelectedPatient();
  renderAllTasks();
  saveState();
}

function renderSummary() {
  const openTasks = getAllTasks().filter(({ task }) => !task.done);
  const soonTasks = openTasks.filter(({ task }) => getDueStatus(task.dueAt) !== "");
  const highTasks = openTasks.filter(({ task }) => task.priority === "High");

  patientCount.textContent = state.patients.length;
  openTaskCount.textContent = openTasks.length;
  dueSoonCount.textContent = soonTasks.length;
  highPriorityCount.textContent = highTasks.length;
}

function renderPatients() {
  const query = searchInput.value.trim().toLowerCase();
  const patients = state.patients
    .filter((patient) => matchesPatient(patient, query))
    .sort((a, b) => String(a.room).localeCompare(String(b.room), undefined, { numeric: true }));

  patientList.innerHTML = "";

  if (!patients.length) {
    patientList.append(emptyList("No matching patients"));
    return;
  }

  patients.forEach((patient) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `patient-card${patient.id === state.selectedPatientId ? " active" : ""}`;
    button.addEventListener("click", () => {
      state.selectedPatientId = patient.id;
      render();
    });

    const copy = document.createElement("div");
    const label = document.createElement("strong");
    const room = document.createElement("span");
    label.textContent = patient.label;
    room.textContent = `${patient.room} · ${getOpenTasks(patient).length} open`;
    copy.append(label, room);

    const side = document.createElement("div");
    const badge = document.createElement("div");
    const count = document.createElement("div");
    badge.className = `badge ${patient.acuity}`;
    badge.textContent = patient.acuity;
    count.className = "task-count-pill";
    count.textContent = getOpenTasks(patient).length;
    side.append(badge, count);

    button.append(copy, side);
    patientList.append(button);
  });
}

function renderSelectedPatient() {
  const patient = getSelectedPatient();

  emptyState.classList.toggle("hidden", Boolean(patient));
  patientDetail.classList.toggle("hidden", !patient);

  if (!patient) return;

  renderSelectedPatientHeader(patient);
  selectedLabelInput.value = patient.label;
  selectedRoomInput.value = patient.room;
  selectedAcuity.value = patient.acuity;
  selectedIoGoalInput.value = patient.ioGoal || "";
  renderSelectedTagPicker(patient);

  filterButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.filter === activeTaskFilter);
  });

  const tasks = getFilteredTasks(patient).sort(compareTasks);
  taskList.innerHTML = "";

  if (!tasks.length) {
    taskList.append(emptyList(activeTaskFilter === "open" ? "No open tasks for this patient" : "No tasks in this view"));
    return;
  }

  tasks.forEach((task) => taskList.append(taskRow(patient, task, false)));
}

function renderSelectedPatientHeader(patient) {
  selectedRoom.textContent = patient.room;
  selectedLabel.textContent = patient.label;
  selectedPatientChips.innerHTML = "";
  selectedPatientChips.append(chip(patient.acuity, `acuity-${patient.acuity}`));
  patient.tags.forEach((tag) => selectedPatientChips.append(chip(tag, "special-tag")));
  if (patient.ioGoal) selectedPatientChips.append(chip(patient.ioGoal, "io-goal-tag"));
}

function renderSelectedTagPicker(patient) {
  selectedTagPicker.innerHTML = "";

  specialTags.forEach((tag) => {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    const text = document.createElement("span");
    label.className = "patient-tag-option";
    checkbox.type = "checkbox";
    checkbox.checked = patient.tags.includes(tag);
    checkbox.addEventListener("change", () => toggleSelectedTag(tag, checkbox.checked));
    text.textContent = tag;
    label.append(checkbox, text);
    selectedTagPicker.append(label);
  });
}

function renderAllTasks() {
  const query = searchInput.value.trim().toLowerCase();
  const tasks = getAllTasks()
    .filter(({ patient, task }) => !task.done && matchesTask(patient, task, query))
    .sort((a, b) => compareTasks(a.task, b.task));

  allTaskList.innerHTML = "";

  if (!tasks.length) {
    allTaskList.append(emptyList("No open tasks"));
    return;
  }

  tasks.forEach(({ patient, task }) => allTaskList.append(taskRow(patient, task, true)));
}

function renderCoverSheet() {
  const patients = [...state.patients].sort((a, b) => String(a.room).localeCompare(String(b.room), undefined, { numeric: true }));
  coverPatientRows.innerHTML = "";
  coverRowCount.textContent = patients.length;
  coverEmpty.classList.toggle("hidden", patients.length > 0);

  patients.forEach((patient) => coverPatientRows.append(coverPatientRow(patient)));
  updateCoverTimers();
}

function coverPatientRow(patient) {
  const openTasks = getOpenTasks(patient);
  const dueTasks = getDueTasks(patient);
  const nextTask = dueTasks[0] || openTasks.sort(compareTasks)[0] || null;
  const timerTasks = getCoverTimerTasks(patient);
  const highTaskCount = openTasks.filter((task) => task.priority === "High").length;
  const row = document.createElement("tr");
  row.className = `cover-row acuity-${patient.acuity}`;

  row.append(
    coverCell(patient.room, "cover-room"),
    coverCell(patient.label, "cover-patient"),
    coverAcuityCell(patient.acuity),
    coverCell(highTaskCount ? `${openTasks.length}/${highTaskCount}H` : String(openTasks.length), "cover-open-count"),
    coverCell(nextTask?.dueAt ? formatCoverDue(nextTask.dueAt) : "-", "cover-next-due"),
    coverTaskCell(nextTask),
    coverTimerCell(timerTasks)
  );

  return row;
}

function coverCell(text, className = "") {
  const cell = document.createElement("td");
  cell.className = className;
  cell.textContent = text;
  return cell;
}

function coverAcuityCell(acuity) {
  const cell = document.createElement("td");
  const badge = document.createElement("span");
  badge.className = `cover-badge ${acuity}`;
  badge.textContent = acuity;
  cell.append(badge);
  return cell;
}

function coverTaskCell(task) {
  const cell = document.createElement("td");
  cell.className = "cover-task";

  if (!task) {
    cell.textContent = "No open tasks";
    return cell;
  }

  const category = document.createElement("span");
  const text = document.createElement("span");
  category.className = "cover-task-category";
  category.textContent = task.category;
  text.textContent = task.text;
  cell.append(category, text);
  return cell;
}

function coverTimerCell(tasks) {
  const cell = document.createElement("td");
  cell.className = "cover-timers";

  if (!tasks.length) {
    const empty = document.createElement("span");
    empty.className = "cover-no-timer";
    empty.textContent = "-";
    cell.append(empty);
    return cell;
  }

  tasks.forEach((task) => cell.append(timerChip(task)));
  return cell;
}

function timerChip(task) {
  const chip = document.createElement("span");
  const icon = document.createElement("span");
  const text = document.createElement("span");
  chip.className = "timer-chip";
  chip.dataset.dueAt = task.dueAt;
  chip.title = `${task.category}: ${task.text}`;
  chip.ariaLabel = `${task.category} due ${formatDue(task.dueAt)}`;
  icon.className = "timer-icon";
  icon.setAttribute("aria-hidden", "true");
  text.className = "timer-text";
  chip.append(icon, text);
  updateTimerChip(chip);
  return chip;
}

function updateCoverTimers() {
  if (!coverSheet) return;
  coverUpdatedClock.textContent = formatClock(new Date());
  document.querySelectorAll(".timer-chip").forEach(updateTimerChip);
}

function updateTimerChip(chip) {
  const dueAt = chip.dataset.dueAt;
  const timerState = getTimerState(dueAt);
  chip.classList.toggle("overdue", timerState.overdue);
  chip.classList.toggle("soon", !timerState.overdue && timerState.difference <= 2 * 60 * 60 * 1000);
  chip.querySelector(".timer-text").textContent = timerState.label;
}

function getCoverTimerTasks(patient) {
  const dueTasks = getDueTasks(patient);
  const preferredTasks = dueTasks.filter(isCoverTimerTask);
  return (preferredTasks.length ? preferredTasks : dueTasks).slice(0, 3);
}

function getDueTasks(patient) {
  return getOpenTasks(patient)
    .filter((task) => task.dueAt)
    .sort(compareTasks);
}

function isCoverTimerTask(task) {
  if (task.category === "Labs") return true;
  return /\b(lab|cbc|bmp|cmp|lactate|abg|vbg|gas|troponin|follow ?up|f\/u|recheck|repeat|todo|to do|check)\b/i.test(task.text);
}

function getFilteredTasks(patient) {
  if (activeTaskFilter === "all") return patient.tasks;
  if (activeTaskFilter === "done") return patient.tasks.filter((task) => task.done);
  return patient.tasks.filter((task) => !task.done);
}

function getAllTasks() {
  return state.patients.flatMap((patient) => patient.tasks.map((task) => ({ patient, task })));
}

function taskRow(patient, task, showPatient) {
  const row = document.createElement("article");
  row.className = `task-item${task.done ? " done" : ""}`;

  const checkbox = document.createElement("input");
  checkbox.className = "task-check";
  checkbox.type = "checkbox";
  checkbox.checked = task.done;
  checkbox.ariaLabel = "Mark task complete";
  checkbox.addEventListener("change", () => {
    task.done = checkbox.checked;
    task.completedAt = task.done ? new Date().toISOString() : null;
    saveState();
    render();
  });

  const body = document.createElement("div");
  const title = document.createElement("div");
  title.className = "task-title";
  title.textContent = task.text;

  const meta = document.createElement("div");
  meta.className = "task-meta";

  if (showPatient) meta.append(chip(`${patient.room}: ${patient.label}`));
  meta.append(chip(task.category));
  meta.append(chip(task.priority, `priority-${task.priority}`));

  if (task.dueAt) {
    const dueStatus = getDueStatus(task.dueAt);
    meta.append(chip(formatDue(task.dueAt), dueStatus));
  }

  body.append(title, meta);

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-task";
  deleteButton.type = "button";
  deleteButton.title = "Delete task";
  deleteButton.ariaLabel = "Delete task";
  deleteButton.textContent = "×";
  deleteButton.addEventListener("click", () => {
    patient.tasks = patient.tasks.filter((item) => item.id !== task.id);
    saveState();
    render();
  });

  row.append(checkbox, body, deleteButton);
  return row;
}

function chip(text, className = "") {
  const element = document.createElement("span");
  element.className = `meta-chip ${className}`.trim();
  element.textContent = text;
  return element;
}

function emptyList(text) {
  const element = document.createElement("div");
  element.className = "empty-list";
  element.textContent = text;
  return element;
}

function compareTasks(first, second) {
  const priorityDifference = priorityRank[first.priority] - priorityRank[second.priority];
  if (priorityDifference) return priorityDifference;

  const firstDue = first.dueAt ? new Date(first.dueAt).getTime() : Number.MAX_SAFE_INTEGER;
  const secondDue = second.dueAt ? new Date(second.dueAt).getTime() : Number.MAX_SAFE_INTEGER;
  if (firstDue !== secondDue) return firstDue - secondDue;

  return new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime();
}

function getDueStatus(dueAt) {
  if (!dueAt) return "";
  const dueTime = new Date(dueAt).getTime();
  const now = Date.now();
  if (dueTime < now) return "overdue";
  if (dueTime - now <= 2 * 60 * 60 * 1000) return "soon";
  return "";
}

function formatDue(dueAt) {
  return new Intl.DateTimeFormat([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(dueAt));
}

function formatCoverDue(dueAt) {
  return new Intl.DateTimeFormat([], {
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(dueAt));
}

function formatClock(date) {
  return new Intl.DateTimeFormat([], {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit"
  }).format(date);
}

function getTimerState(dueAt) {
  const dueTime = new Date(dueAt).getTime();
  const now = Date.now();
  const rawDifference = dueTime - now;
  const difference = Math.abs(rawDifference);
  return {
    difference,
    overdue: rawDifference < 0,
    label: `${rawDifference < 0 ? "+" : ""}${formatDuration(difference)}`
  };
}

function formatDuration(milliseconds) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;

  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes}m`;

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours < 24) return minutes ? `${hours}h${minutes}m` : `${hours}h`;

  const days = Math.floor(hours / 24);
  const remainingHours = hours % 24;
  return remainingHours ? `${days}d${remainingHours}h` : `${days}d`;
}

function matchesPatient(patient, query) {
  if (!query) return true;
  const patientText = [
    patient.label,
    patient.room,
    patient.acuity,
    patient.ioGoal,
    ...patient.tags,
    ...patient.tasks.map((task) => task.text)
  ].join(" ").toLowerCase();
  return patientText.includes(query);
}

function matchesTask(patient, task, query) {
  if (!query) return true;
  return [
    patient.label,
    patient.room,
    patient.acuity,
    patient.ioGoal,
    ...patient.tags,
    task.text,
    task.category,
    task.priority
  ].join(" ").toLowerCase().includes(query);
}

function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `icu-tasks-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function importData(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.addEventListener("load", () => {
    try {
      const imported = JSON.parse(String(reader.result));
      if (!imported || !Array.isArray(imported.patients)) throw new Error("Invalid backup");
      state.patients = imported.patients.map(normalizePatient);
      state.selectedPatientId = imported.selectedPatientId || imported.patients[0]?.id || null;
      saveState();
      render();
    } catch {
      alert("That file does not look like an ICU Tasks backup.");
    } finally {
      importInput.value = "";
    }
  });
  reader.readAsText(file);
}
