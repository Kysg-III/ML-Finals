// Imports
const fs = require("fs");
const path = require("path");
const ort = require("onnxruntime-node");
const { preprocessImage } = require("./preprocess");
const { decodePredictions, applyNMS } = require("./postprocess");
const { CLASSES } = require("./classes");

// Registry of model paths, one ONNX file per class (keyboard / mouse / mic).
const modelPaths = Object.fromEntries(
    CLASSES.map(c => [c.key, path.join(__dirname, "models", c.model)])
);

const modelSessions = {};

async function loadModel(key) {

    if (!modelPaths[key]) {
        throw new Error("Invalid model selection.");
    }

    if (!fs.existsSync(modelPaths[key])) {
        const error = new Error(`Model file not found: models/${path.basename(modelPaths[key])}`);
        error.code = "MODEL_MISSING";
        throw error;
    }

    if (!modelSessions[key]) {
        console.log(`Loading ${key} model...`);
        modelSessions[key] = await ort.InferenceSession.create(modelPaths[key]);
        console.log(`${key} model loaded successfully.`);
    }

    return modelSessions[key];
}

// selection is "all" or a class key from classes.js (for example "mouse").
async function runDetection(imageBuffer, selection, confidenceThreshold) {

    // 1. Determine which models should run.
    let selectedModels;

    if (selection === "all") {
        selectedModels = Object.keys(modelPaths);
    } else if (modelPaths[selection]) {
        selectedModels = [selection];
    } else {
        throw new Error("Invalid class selection.");
    }

    // 2. Preprocess the image only once.
    const processed = await preprocessImage(imageBuffer);

    // 3. Run each selected model and keep only its own class.
    const allDetections = [];
    let totalInferenceTimeMs = 0;

    for (const key of selectedModels) {

        const session = await loadModel(key);

        const inputName = session.inputNames[0];
        const outputName = session.outputNames[0];

        const inferenceStart = performance.now();

        const results = await session.run({
            [inputName]: processed.tensor
        });

        totalInferenceTimeMs += performance.now() - inferenceStart;

        const detections = decodePredictions(
            results[outputName],
            confidenceThreshold,
            processed
        );

        const classId = CLASSES.find(c => c.key === key).id;

        allDetections.push(
            ...detections.filter(detection => detection.classId === classId)
        );
    }

    // 4. Apply NMS after merging all model predictions.
    const filteredDetections = applyNMS(allDetections, 0.45);

    return {
        detections: filteredDetections,
        objectCount: filteredDetections.length,
        imageWidth: processed.originalWidth,
        imageHeight: processed.originalHeight,
        modelsUsed: selectedModels,
        inferenceTimeMs: totalInferenceTimeMs
    };
}

module.exports = {
    runDetection
};
