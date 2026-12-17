
const { classNames } = require("./classes");

function decodePredictions(output, confidenceThreshold, imageInfo) {

    const data = output.data;
    const candidateCount = output.dims[2];
    const channelCount = output.dims[1];

    const detections = [];

    for (let i = 0; i < candidateCount; i++) {

        // Find the class with the highest confidence.
        let classId = -1;
        let confidence = 0;

        for (let c = 4; c < channelCount; c++) {

            const score = data[c * candidateCount + i];

            if (score > confidence) {
                confidence = score;
                classId = c - 4;
            }
        }

        // Ignore predictions below the threshold.
        if (confidence < confidenceThreshold) {
            continue;
        }

        // Read bounding box coordinates.
        const centerX = data[i];
        const centerY = data[candidateCount + i];
        const width = data[2 * candidateCount + i];
        const height = data[3 * candidateCount + i];

        // Convert center coordinates to corner coordinates.
        let x1 = centerX - width / 2;
        let y1 = centerY - height / 2;
        let x2 = centerX + width / 2;
        let y2 = centerY + height / 2;

        // Remove letterbox padding and reverse resizing.
        x1 = (x1 - imageInfo.padLeft) / imageInfo.scale;
        y1 = (y1 - imageInfo.padTop) / imageInfo.scale;
        x2 = (x2 - imageInfo.padLeft) / imageInfo.scale;
        y2 = (y2 - imageInfo.padTop) / imageInfo.scale;

        // Keep coordinates inside the original image.
        x1 = Math.max(0, Math.min(x1, imageInfo.originalWidth));
        y1 = Math.max(0, Math.min(y1, imageInfo.originalHeight));
        x2 = Math.max(0, Math.min(x2, imageInfo.originalWidth));
        y2 = Math.max(0, Math.min(y2, imageInfo.originalHeight));

        // Store valid detections.
        if (x2 > x1 && y2 > y1) {
            detections.push({
                classId,
                className: classNames[classId],
                confidence,
                x1,
                y1,
                x2,
                y2
            });
        }
    }

    return detections;
}


function calculateIoU(boxA, boxB) {

    // Calculate intersection coordinates.
    const x1 = Math.max(boxA.x1, boxB.x1);
    const y1 = Math.max(boxA.y1, boxB.y1);
    const x2 = Math.min(boxA.x2, boxB.x2);
    const y2 = Math.min(boxA.y2, boxB.y2);

    // Calculate intersection area.
    const intersectionWidth = Math.max(0, x2 - x1);
    const intersectionHeight = Math.max(0, y2 - y1);

    const intersectionArea =
        intersectionWidth * intersectionHeight;

    // Calculate individual box areas.
    const areaA =
        (boxA.x2 - boxA.x1) * (boxA.y2 - boxA.y1);

    const areaB =
        (boxB.x2 - boxB.x1) * (boxB.y2 - boxB.y1);

    const unionArea = areaA + areaB - intersectionArea;

    return unionArea > 0
        ? intersectionArea / unionArea
        : 0;
}

function applyNMS(detections, iouThreshold = 0.45) {

    // Sort predictions from highest to lowest confidence.
    const sorted = [...detections].sort(
        (a, b) => b.confidence - a.confidence
    );

    const selected = [];

    while (sorted.length > 0) {

        // Keep the most confident prediction.
        const best = sorted.shift();

        selected.push(best);

        // Remove overlapping predictions of the same class.
        for (let i = sorted.length - 1; i >= 0; i--) {

            if (sorted[i].classId !== best.classId) {
                continue;
            }

            const iou = calculateIoU(best, sorted[i]);

            if (iou > iouThreshold) {
                sorted.splice(i, 1);
            }
        }
    }

    return selected;
}


module.exports = {
    decodePredictions,
    calculateIoU,
    applyNMS
};