// Imports
const express = require("express");
const multer = require("multer");
const path = require("path");
const { runDetection } = require("./inference");
const { modelKeys } = require("./classes");

const app = express();
const PORT = process.env.PORT || 3000;

// Image upload configuration.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 10 * 1024 * 1024 // 10 MB maximum
    }
});

// Serve the frontend files.
app.use(express.static(path.join(__dirname, "public")));

// Test API endpoint.
app.get("/api/health", (req, res) => {
    res.json({
        status: "ok",
        message: "DeskVision Node.js backend is running."
    });
});

// Dashboard route.
app.get("/dashboard", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "dashboard.html"));
});

// User management route.
app.get("/user-management", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "user-management.html"));
});

// Detect route.
app.get("/detect", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "detect.html"));
});

// Model Performance route.
app.get("/model-performance", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "model-performance.html"));
});

// Test image upload endpoint.
app.post("/api/detect", upload.single("image"), async (req, res) => {

    try {

        if (!req.file) {
            return res.status(400).json({
                error: "No image uploaded."
            });
        }

        const modelName = req.body.model;
        const confidenceThreshold = Number(req.body.confidence) / 100;

        if (
            !["all", ...modelKeys].includes(modelName)
        ) {
            return res.status(400).json({
                error: "Invalid class selection."
            });
        }

        if (
            !Number.isFinite(confidenceThreshold) ||
            confidenceThreshold < 0 ||
            confidenceThreshold > 1
        ) {
            return res.status(400).json({
                error: "Invalid confidence threshold."
            });
        }

        const result = await runDetection(
            req.file.buffer,
            modelName,
            confidenceThreshold
        );

        res.json(result);

    } catch (error) {

        console.error("Detection error:", error);

        if (error.code === "MODEL_MISSING") {
            return res.status(503).json({ error: error.message });
        }

        res.status(500).json({
            error: "Image detection failed."
        });
    }

});

// Start server.
app.listen(PORT, () => {
    console.log(`DeskVision running at http://localhost:${PORT}`);
});
