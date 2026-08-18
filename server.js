import { createReadStream, existsSync, statSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const patientJsonRoot = join(root, "patient-json");
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

const routeFiles = {
  "/cover": "/cover.html",
  "/json": "/json.html"
};

const server = createServer(async (request, response) => {
  const url = new URL(request.url || "/", `http://${request.headers.host}`);

  try {
    if (url.pathname.startsWith("/api/json/rooms")) {
      await handleJsonApi(request, response, url);
      return;
    }

    serveStatic(response, routeFiles[url.pathname] || url.pathname);
  } catch {
    response.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Server error");
  }
});

function serveStatic(response, routePath) {
  const requestedPath = routePath === "/" ? "/index.html" : decodeURIComponent(routePath);
  const filePath = normalize(join(root, requestedPath));

  if (!filePath.startsWith(root) || !existsSync(filePath) || !statSync(filePath).isFile()) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }

  response.writeHead(200, { "Content-Type": contentTypes[extname(filePath)] || "application/octet-stream" });
  createReadStream(filePath).pipe(response);
}

async function handleJsonApi(request, response, url) {
  await mkdir(patientJsonRoot, { recursive: true });

  if (url.pathname === "/api/json/rooms") {
    if (request.method !== "GET") {
      sendText(response, 405, "Method not allowed");
      return;
    }

    const files = await readdir(patientJsonRoot);
    const rooms = files
      .filter((file) => file.endsWith(".json"))
      .map((file) => file.slice(0, -5))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    sendJson(response, 200, { rooms });
    return;
  }

  const room = getRoomFromPath(url.pathname);
  if (!room) {
    sendText(response, 404, "Not found");
    return;
  }

  const filePath = getRoomFilePath(room);
  if (!filePath) {
    sendText(response, 400, "Invalid room");
    return;
  }

  if (request.method === "GET") {
    try {
      const rawJson = await readFile(filePath, "utf8");
      response.writeHead(200, { "Content-Type": contentTypes[".json"] });
      response.end(rawJson);
    } catch {
      sendText(response, 404, "Room not found");
    }
    return;
  }

  if (request.method === "PUT") {
    try {
      const rawBody = await readRequestBody(request);
      const parsed = JSON.parse(rawBody);
      await writeFile(filePath, `${JSON.stringify(parsed, null, 2)}\n`);
      sendJson(response, 200, { ok: true, room });
    } catch {
      sendText(response, 400, "Invalid JSON");
    }
    return;
  }

  sendText(response, 405, "Method not allowed");
}

function getRoomFromPath(pathname) {
  const prefix = "/api/json/rooms/";
  if (!pathname.startsWith(prefix)) return null;
  const room = decodeURIComponent(pathname.slice(prefix.length));
  return room && !room.includes("/") ? room : null;
}

function getRoomFilePath(room) {
  if (!/^[A-Za-z0-9-]+$/.test(room)) return null;
  const filePath = normalize(join(patientJsonRoot, `${room}.json`));
  return filePath.startsWith(patientJsonRoot) ? filePath : null;
}

async function readRequestBody(request) {
  let body = "";
  for await (const chunk of request) body += chunk;
  return body;
}

function sendJson(response, status, payload) {
  response.writeHead(status, { "Content-Type": contentTypes[".json"] });
  response.end(JSON.stringify(payload));
}

function sendText(response, status, text) {
  response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  response.end(text);
}

server.listen(port, host, () => {
  console.log(`ICU Tasks running at http://${host}:${port}`);
});
