// server/index.ts
import express from "express";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
var __filename = fileURLToPath(import.meta.url);
var __dirname = dirname(__filename);
var app = express();
var PORT = parseInt(process.env.PORT || "5000");
app.use(express.json());
app.use(express.static(join(__dirname, "../dist/public")));
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Server is running" });
});
app.get("*", (req, res) => {
  res.sendFile(join(__dirname, "../dist/public", "index.html"));
});
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
