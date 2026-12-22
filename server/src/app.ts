import express from "express";
import cors from "cors";
import helmet from "helmet";
import authRoutes from "./routes/auth.routes.js";
import matchRoutes from "./routes/match.routes.js";
import path from "node:path";
import { fileURLToPath } from "node:url";


const app = express();

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(helmet());

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:5173"
}));

app.use(express.json({ limit: "16kb" }));

app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);

app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok"
  });
});

app.get("/api/time", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");

  res.json({
    serverTime: Date.now(),
  });
});




// Serve the compiled React application in production.
if (process.env.NODE_ENV === "production") {
  const currentDir = path.dirname(
    fileURLToPath(import.meta.url)
  );

  const clientDistPath = path.resolve(
    currentDir,
    "../../client/dist"
  );

  // Serve frontend assets.
  app.use(express.static(clientDistPath));

  // Support React Router client-side navigation.
  app.use((req, res, next) => {
    if (
      req.method !== "GET" ||
      req.path === "/api" ||
      req.path.startsWith("/api/") ||
      req.path === "/ws" ||
      path.extname(req.path)
    ) {
      next();
      return;
    }

    res.sendFile(
      path.join(clientDistPath, "index.html")
    );
  });
}

export default app;