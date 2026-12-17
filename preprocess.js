
const sharp = require("sharp");
const ort = require("onnxruntime-node");

const INPUT_SIZE = 640;

async function preprocessImage(imageBuffer) {

    // 1. Read original image dimensions.
    const metadata = await sharp(imageBuffer).metadata();

    const originalWidth = metadata.width;
    const originalHeight = metadata.height;

    // 2. Calculate resize scale while preserving aspect ratio.
    const scale = Math.min(
        INPUT_SIZE / originalWidth,
        INPUT_SIZE / originalHeight
    );

    const resizedWidth = Math.round(originalWidth * scale);
    const resizedHeight = Math.round(originalHeight * scale);

    // 3. Calculate letterbox padding.
    const padLeft = Math.floor(
        (INPUT_SIZE - resizedWidth) / 2
    );

    const padTop = Math.floor(
        (INPUT_SIZE - resizedHeight) / 2
    );

    const padRight = INPUT_SIZE - resizedWidth - padLeft;
    const padBottom = INPUT_SIZE - resizedHeight - padTop;

    // 4. Resize and add padding.
    const { data } = await sharp(imageBuffer)
        .toColourspace("srgb")
        .removeAlpha()
        .resize(resizedWidth, resizedHeight, {
            fit: "fill"
        })
        .extend({
            top: padTop,
            bottom: padBottom,
            left: padLeft,
            right: padRight,
            background: {
                r: 114,
                g: 114,
                b: 114
            }
        })
        .raw()
        .toBuffer({ resolveWithObject: true });

    // 5. Convert RGB pixels into NCHW Float32 data.
    const input = new Float32Array(
        3 * INPUT_SIZE * INPUT_SIZE
    );

    const planeSize = INPUT_SIZE * INPUT_SIZE;

    for (let i = 0; i < planeSize; i++) {

        const pixelIndex = i * 3;

        const red = data[pixelIndex];
        const green = data[pixelIndex + 1];
        const blue = data[pixelIndex + 2];

        input[i] = red / 255;
        input[planeSize + i] = green / 255;
        input[2 * planeSize + i] = blue / 255;
    }

    // 6. Create the ONNX input tensor.
    const tensor = new ort.Tensor(
        "float32",
        input,
        [1, 3, INPUT_SIZE, INPUT_SIZE]
    );

    return {
        tensor,
        originalWidth,
        originalHeight,
        scale,
        padLeft,
        padTop
    };
}

module.exports = { preprocessImage };
