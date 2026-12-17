
const sharp = require("sharp");
const { preprocessImage } = require("./preprocess");

async function testPreprocessing() {

    // Generate a sample 800 × 600 image.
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

    // Process the sample image.
    const result = await preprocessImage(sampleImage);

    console.log("Original dimensions:");
    console.log(
        result.originalWidth,
        "×",
        result.originalHeight
    );

    console.log("\nTensor dimensions:");
    console.log(result.tensor.dims);

    console.log("\nTensor data length:");
    console.log(result.tensor.data.length);

    console.log("\nLetterbox information:");
    console.log({
        scale: result.scale,
        padLeft: result.padLeft,
        padTop: result.padTop
    });
}

testPreprocessing().catch(console.error);