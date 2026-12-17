// Single source of truth for the detection classes (server side).
// Order must match the trained model's class indices (0 = keyboard, 1 = mouse, 2 = mic).
// Keep public/js/classes.js in sync with this file.
//
// Like the reference project, each class has its own ONNX file in /models.
// A model only contributes detections for its own class id.
const CLASSES = [
    { id: 0, key: "keyboard",   name: "Keyboard",   model: "keyboard.onnx" },
    { id: 1, key: "mouse",      name: "Mouse",      model: "mouse.onnx" },
    { id: 2, key: "microphone", name: "Microphone", model: "mic.onnx" }
];

const classNames = Object.fromEntries(CLASSES.map(c => [c.id, c.name]));
const modelKeys = CLASSES.map(c => c.key);
const MODEL_FILES = CLASSES.map(c => c.model);

module.exports = { CLASSES, MODEL_FILES, classNames, modelKeys };
