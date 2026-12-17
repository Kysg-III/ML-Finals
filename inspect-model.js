
const ort = require("onnxruntime-node");
const fs = require("fs");
const path = require("path");
const { MODEL_FILES } = require("./classes");

const models = MODEL_FILES;

async function inspectModels() {
    for (const model of models) {
        const modelPath = path.join(__dirname, "models", model);

        if (!fs.existsSync(modelPath)) {
            console.log("\nMissing model file:", model);
            continue;
        }

        console.log("\n========================");
        console.log("MODEL:", model);
        console.log("========================");

        const session = await ort.InferenceSession.create(modelPath);

        console.log("Inputs:");

        session.inputNames.forEach(name => {
            console.log(name, session.inputMetadata[name]);
        });

        console.log("Outputs:");

        session.outputNames.forEach(name => {
            console.log(name, session.outputMetadata[name]);
        });
    }
}

inspectModels().catch(console.error);
