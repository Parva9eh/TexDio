import "dotenv/config";
import express from "express";
import cors from "cors";
import fileUpload from "express-fileupload";
import jobsRouter from "./routes/jobs.js";
import regionsRouter from "./routes/regions.js";
import shareRouter from "./routes/share.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();
const PORT = process.env.PORT ?? 8080;
const CLIENT_URL = process.env.CLIENT_URL ?? "http://localhost:5173";

app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json());
app.use(
  fileUpload({
    limits: { fileSize: 10 * 1024 * 1024 },
    abortOnLimit: true,
  })
);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", version: "2.0.0" });
});

app.use("/api/jobs", jobsRouter);
app.use("/api/share", shareRouter);
app.use("/api/regions", regionsRouter);

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`TexDio server running on http://localhost:${PORT}`);
});