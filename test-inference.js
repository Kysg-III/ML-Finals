const { decodePredictions, applyNMS } = require("./postprocess");
const sharp = require("sharp");
const ort = require("onnxruntime-node");
const path = require("path");

const { preprocessImage } = require("./preprocess");

async function testInference() {

    // 1. Generate a sample image.
    const sampleImage = await sharp({
        create: {
            width: 800,
            height: 600,
            channels: 3,
            background: { r: 200, g: 100, b: 50 }
        }
    })
    .jpeg()
    .toBuffer();

    // 2. Preprocess the image.
    const processed = await preprocessImage(sampleImage);

    // 3. Load the ONNX model.
    // Usage: node test-inference.js [keyboard.onnx|mouse.onnx|mic.onnx]
    const modelFile = process.argv[2] || "mouse.onnx";

    const modelPath = path.join(
        __dirname,
        "models",
        modelFile
    );

    const session = await ort.InferenceSession.create(modelPath);

    console.log("Model loaded successfully.");

    // 4. Run inference.
    const inputName = session.inputNames[0];

    const results = await session.run({
        [inputName]: processed.tensor
    });

    // 5. Inspect raw model output.
    const outputName = session.outputNames[0];
    const output = results[outputName];

    console.log("\nInference successful!");

    console.log("Output name:", outputName);
    console.log("Output dimensions:", output.dims);
    console.log("Output data length:", output.data.length);

    // Decode raw YOLO predictions.
    const detections = decodePredictions(
        output,
        0.5,
        processed
    );

    const filteredDetections = applyNMS(detections, 0.45);

    console.log("Before NMS:", detections.length);
    console.log("After NMS:", filteredDetections.length);
    console.log("Filtered detections:", filteredDetections);

    console.log("\nDecoded detections:");
    console.log("Detection count:", detections.length);

    console.log("\nFirst five detections:");
    console.log(detections.slice(0, 5));

    // Inspect YOLO raw predictions.
    const data = output.data;
    const candidateCount = output.dims[2];
    const channelCount = output.dims[1];

    console.log("\nChannel count:", channelCount);
    console.log("Candidate count:", candidateCount);

    for (let channel = 0; channel < channelCount; channel++) {

        const values = [];

        for (let i = 0; i < candidateCount; i++) {
            values.push(data[channel * candidateCount + i]);
        }

        const minimum = Math.min(...values);
        const maximum = Math.max(...values);

        console.log(
            `Channel ${channel}:`,
            "Min =", minimum,
            "Max =", maximum
        );
    }

    // Inspect the first five prediction candidates.
    console.log("\nFirst five candidates:");

    for (let i = 0; i < 5; i++) {

        const candidate = [];

        for (let channel = 0; channel < channelCount; channel++) {
            candidate.push(
                data[channel * candidateCount + i]
            );
        }

        console.log(`Candidate ${i}:`, candidate);
    }
}

testInference().catch(error => {
    console.error("Inference failed:", error);
});
