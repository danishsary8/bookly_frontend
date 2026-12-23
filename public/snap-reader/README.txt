find.onnx and read.onnx are smaller versions of the PP-OCRv3 text detection and recognition models by PaddlePaddle (PaddleOCR).
Source:  https://github.com/PaddlePaddle/PaddleOCR (as ONNX files in the Python package rapidocr-onnxruntime 1.2.3)
Licence: Apache License 2.0, https://www.apache.org/licenses/LICENSE-2.0 (copy in LICENSE.txt)
Changes: only the Latin letters are kept and large tables are stored as 8-bit numbers (scripts/shrink-snap-reader.py).
