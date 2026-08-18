const jsonMode = document.querySelector("#jsonMode");
const jsonRoomTabs = document.querySelector("#jsonRoomTabs");
const jsonPatientName = document.querySelector("#jsonPatientName");
const jsonRoomLine = document.querySelector("#jsonRoomLine");
const jsonPatientChips = document.querySelector("#jsonPatientChips");
const jsonStatus = document.querySelector("#jsonStatus");
const jsonIoGoalValue = document.querySelector("#jsonIoGoalValue");
const jsonIoGraph = document.querySelector("#jsonIoGraph");
const jsonSummaryText = document.querySelector("#jsonSummaryText");
const jsonTaskList = document.querySelector("#jsonTaskList");
const jsonFileLabel = document.querySelector("#jsonFileLabel");
const jsonRawPanel = document.querySelector("#jsonRawPanel");
const jsonRawToggle = document.querySelector("#jsonRawToggle");
const jsonEditor = document.querySelector("#jsonEditor");
const jsonSaveButton = document.querySelector("#jsonSaveButton");
const jsonRevertButton = document.querySelector("#jsonRevertButton");

const jsonState = {
  rooms: [],
  selectedRoom: null,
  selectedData: null,
  selectedRaw: ""
};

if (jsonMode) initJsonMode();

async function initJsonMode() {
  jsonSaveButton.addEventListener("click", saveSelectedRoomJson);
  jsonRevertButton.addEventListener("click", revertSelectedRoomJson);
  jsonRawToggle.addEventListener("click", toggleRawEditor);
  jsonEditor.addEventListener("input", () => setJsonStatus("Unsaved"));

  try {
    setJsonStatus("Loading");
    const response = await fetch("/api/json/rooms");
    if (!response.ok) throw new Error("Unable to load rooms");
    const payload = await response.json();
    jsonState.rooms = payload.rooms || [];
    renderJsonRoomTabs();
    await selectJsonRoom(jsonState.rooms[0] || null);
  } catch {
    setJsonStatus("Unable to load");
  }
}

function renderJsonRoomTabs() {
  jsonRoomTabs.innerHTML = "";

  jsonState.rooms.forEach((room) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `json-room-tab${room === jsonState.selectedRoom ? " active" : ""}`;
    button.textContent = room;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(room === jsonState.selectedRoom));
    button.addEventListener("click", () => selectJsonRoom(room));
    jsonRoomTabs.append(button);
  });
}

async function selectJsonRoom(room) {
  if (!room) {
    jsonPatientName.textContent = "--";
    jsonPatientChips.innerHTML = "";
    jsonFileLabel.textContent = "--";
    jsonEditor.value = "";
    setJsonStatus("No rooms");
    return;
  }

  jsonState.selectedRoom = room;
  renderJsonRoomTabs();
  setJsonStatus("Loading");

  try {
    const response = await fetch(`/api/json/rooms/${encodeURIComponent(room)}`);
    if (!response.ok) throw new Error("Unable to load room");
    const data = normalizePatientJson(await response.json(), room);
    jsonState.selectedData = data;
    jsonState.selectedRaw = stringifyJson(data);
    jsonFileLabel.textContent = `patient-json/${room}.json`;
    renderDashboard();
    setJsonStatus("Loaded");
  } catch {
    setJsonStatus("Unable to load");
  }
}

async function saveSelectedRoomJson() {
  if (!jsonState.selectedRoom) return;

  try {
    const parsed = normalizePatientJson(JSON.parse(jsonEditor.value), jsonState.selectedRoom);
    setJsonStatus("Saving");
    const response = await fetch(`/api/json/rooms/${encodeURIComponent(jsonState.selectedRoom)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed)
    });
    if (!response.ok) throw new Error("Unable to save room");
    jsonState.selectedData = parsed;
    jsonState.selectedRaw = stringifyJson(parsed);
    renderDashboard();
    setJsonStatus("Saved");
  } catch {
    setJsonStatus("Invalid JSON");
  }
}

function revertSelectedRoomJson() {
  if (!jsonState.selectedRaw) return;
  jsonState.selectedData = normalizePatientJson(JSON.parse(jsonState.selectedRaw), jsonState.selectedRoom);
  renderDashboard();
  setJsonStatus("Reverted");
}

function toggleRawEditor() {
  const collapsed = jsonRawPanel.classList.toggle("collapsed");
  jsonMode.classList.toggle("raw-open", !collapsed);
  jsonRawToggle.setAttribute("aria-expanded", String(!collapsed));
}

function renderDashboard() {
  const patient = jsonState.selectedData;
  if (!patient) return;

  jsonPatientName.textContent = patient.name || patient.label || `Room ${patient.room}`;
  jsonRoomLine.textContent = `Room ${patient.room}`;
  jsonPatientChips.innerHTML = "";
  jsonPatientChips.append(
    dashboardChip(patient.acuity || "Stable", "acuity"),
    ...patient.tags.map((tag) => dashboardChip(tag, "tag"))
  );

  jsonIoGoalValue.textContent = patient.ioGoal || "--";
  renderIoGraph(patient.ioReadings);
  jsonSummaryText.textContent = patient.summary || "No summary";
  renderTasks(patient.tasks);
  jsonEditor.value = stringifyJson(patient);
}

function renderIoGraph(readings) {
  jsonIoGraph.innerHTML = "";
  const ticks = Array.from({ length: 12 }, (_, index) => {
    const tick = document.createElement("span");
    tick.textContent = `${index * 2}h`;
    return tick;
  });
  jsonIoGraph.append(...ticks);

  if (!Array.isArray(readings) || !readings.length) {
    const empty = document.createElement("strong");
    empty.textContent = "No IO readings";
    jsonIoGraph.append(empty);
  }
}

function renderTasks(tasks) {
  jsonTaskList.innerHTML = "";
  const groupedTasks = groupTasksByWindow(tasks);

  taskWindowLabels().forEach((windowLabel) => {
    jsonTaskList.append(taskWindow(windowLabel, groupedTasks.get(windowLabel) || []));
  });

  const unscheduledTasks = groupedTasks.get("Unscheduled") || [];
  if (unscheduledTasks.length) jsonTaskList.append(taskWindow("Unscheduled", unscheduledTasks));
}

function groupTasksByWindow(tasks) {
  return tasks.reduce((groups, task) => {
    const windowLabel = getTaskWindowLabel(task);
    if (!groups.has(windowLabel)) groups.set(windowLabel, []);
    groups.get(windowLabel).push(task);
    return groups;
  }, new Map());
}

function taskWindow(windowLabel, tasks) {
  const section = document.createElement("section");
  const heading = document.createElement("h4");
  const list = document.createElement("div");
  section.className = "json-task-window";
  heading.textContent = windowLabel;
  list.className = "json-task-window-list";

  if (!tasks.length) {
    list.append(emptyDashboardItem("No tasks"));
  } else {
    tasks.forEach((task) => list.append(taskItem(task)));
  }

  section.append(heading, list);
  return section;
}

function taskItem(task) {
  const row = document.createElement("article");
  const title = document.createElement("strong");
  const meta = document.createElement("span");
  row.className = "json-task-item";
  title.textContent = task.text || "Untitled task";
  meta.textContent = task.category || "General";
  row.append(title, meta);
  return row;
}

function getTaskWindowLabel(task) {
  const explicitWindow = String(task.window || task.timeWindow || "").trim();
  if (/^(?:[01]\d|2[0-3])00$/.test(explicitWindow)) return explicitWindow;

  const scheduledValue = task.dueAt || task.scheduledAt || task.time;
  if (!scheduledValue) return "Unscheduled";

  const scheduledAt = new Date(scheduledValue);
  if (Number.isNaN(scheduledAt.getTime())) return "Unscheduled";

  const hour = Math.floor(scheduledAt.getHours() / 2) * 2;
  return `${String(hour).padStart(2, "0")}00`;
}

function taskWindowLabels() {
  return Array.from({ length: 12 }, (_, index) => `${String(index * 2).padStart(2, "0")}00`);
}

function normalizePatientJson(data, room) {
  return {
    room: String(data.room || room),
    label: data.label || data.name || `Room ${room}`,
    name: data.name || "",
    acuity: data.acuity || "Watcher",
    tags: Array.isArray(data.tags) ? data.tags : [],
    ioGoal: data.ioGoal || "",
    ioReadings: Array.isArray(data.ioReadings) ? data.ioReadings : [],
    summary: data.summary || "",
    tasks: Array.isArray(data.tasks) ? data.tasks : [],
    createdAt: data.createdAt || new Date().toISOString(),
    updatedAt: data.updatedAt || new Date().toISOString()
  };
}

function dashboardChip(text, variant) {
  const chip = document.createElement("span");
  chip.className = `json-chip ${variant}`;
  chip.textContent = text;
  return chip;
}

function emptyDashboardItem(text) {
  const item = document.createElement("div");
  item.className = "json-empty-item";
  item.textContent = text;
  return item;
}

function stringifyJson(data) {
  return `${JSON.stringify(data, null, 2)}\n`;
}

function setJsonStatus(status) {
  jsonStatus.textContent = status;
  jsonStatus.dataset.status = status.toLowerCase().replace(/\s+/g, "-");
}
