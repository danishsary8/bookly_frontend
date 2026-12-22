model.json and weights.bin are a smaller version of MobileNet V2 (1.0, 224) by Google, for TensorFlow.js.
Source:  https://storage.googleapis.com/tfjs-models/savedmodel/mobilenet_v2_1.0_224/model.json
Licence: Apache License 2.0, https://www.apache.org/licenses/LICENSE-2.0 (copy in LICENSE.txt)
Changes: the last layer is removed and large tables are stored as 8-bit numbers (scripts/shrink-snap-model.mjs).
