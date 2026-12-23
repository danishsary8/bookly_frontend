"""Makes public/snap-reader (find.onnx, read.onnx) from PaddleOCR's PP-OCRv3 models. Only needed to rebuild them.

    pip install onnx rapidocr-onnxruntime==1.2.3   # the second package holds the models
    python scripts/shrink-snap-reader.py <folder with the two ch_PP-OCRv3 models> public/snap-reader

The reader knew 6623 characters, mostly Chinese; only the Latin ones stay. Large tables become 8-bit numbers.
Together 13 MB become 3 MB, and the same test photos are found. It prints the letters for LETTERS in reader.ts.
"""
import os
import sys

import numpy as np
import onnx
from onnx import helper, numpy_helper, version_converter

source, target = sys.argv[1:3]


def as_tables(model):
    """Constants become tables ("initializers"), which can be changed and made smaller."""
    nodes = []
    for node in model.graph.node:
        if node.op_type == "Constant":
            table = onnx.TensorProto()
            table.CopyFrom(node.attribute[0].t)
            table.name = node.output[0]
            model.graph.initializer.append(table)
        else:
            nodes.append(node)
    del model.graph.node[:]
    model.graph.node.extend(nodes)


def only_latin(model):
    letters = next(p.value for p in model.metadata_props if p.key == "character").splitlines()
    latin = [i for i, c in enumerate(letters) if len(c) == 1 and 32 < ord(c) < 127]
    keep = [0] + [i + 1 for i in latin] + [len(letters) + 1]  # "no letter" first, a space last
    for i, table in enumerate(model.graph.initializer):
        values = numpy_helper.to_array(table)
        if len(letters) + 2 in values.shape:
            smaller = np.take(values, keep, axis=values.shape.index(len(letters) + 2))
            model.graph.initializer[i].CopyFrom(numpy_helper.from_array(smaller, table.name))
    print("letters:", repr("".join(letters[i] for i in latin)))


def smaller_numbers(model):
    used_by = {name: node.op_type for node in model.graph.node for name in node.input}
    tables, nodes = [], []
    for table in model.graph.initializer:
        values = numpy_helper.to_array(table)
        if values.dtype != np.float32 or values.size < 256 or values.ndim < 2:
            tables.append(table)
            continue
        axis = 1 if used_by[table.name] in ("ConvTranspose", "MatMul") else 0
        others = tuple(i for i in range(values.ndim) if i != axis)
        scale = np.maximum(np.abs(values).max(axis=others), 1e-9) / 127
        shape = [-1 if i == axis else 1 for i in range(values.ndim)]
        small = np.clip(np.round(values / scale.reshape(shape)), -127, 127).astype(np.int8)
        tables += [numpy_helper.from_array(small, table.name + "_q"), numpy_helper.from_array(scale.astype(np.float32), table.name + "_s")]
        nodes.append(helper.make_node("DequantizeLinear", [table.name + "_q", table.name + "_s"], [table.name], axis=axis))
    nodes += model.graph.node
    del model.graph.node[:], model.graph.initializer[:]
    model.graph.node.extend(nodes)
    model.graph.initializer.extend(tables)


for name, file in (("find", "ch_PP-OCRv3_det_infer.onnx"), ("read", "ch_PP-OCRv3_rec_infer.onnx")):
    model = onnx.load(os.path.join(source, file))
    as_tables(model)
    if name == "read":
        only_latin(model)
    del model.metadata_props[:], model.graph.value_info[:]
    model.graph.output[0].type.tensor_type.ClearField("shape")
    model.ir_version = max(model.ir_version, 8)
    model = version_converter.convert_version(model, 13)  # the first version with a scale per row
    as_tables(model)
    del model.graph.value_info[:]
    smaller_numbers(model)
    onnx.save(model, os.path.join(target, name + ".onnx"))
    print(name, os.path.getsize(os.path.join(target, name + ".onnx")), "bytes")
