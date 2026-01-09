export class ImageCompressorModel {
    constructor() {
        this.file = null;
        this.originalSize = 0;
        this.compressedSize = 0;
        this.preview = null;
        this.output = null;
    }

    setFile(file, preview) {
        this.file = file;
        this.originalSize = file.size;
        this.preview = preview;
        this.output = null;
        this.compressedSize = 0;
    }

    setOutput(output, size) {
        this.output = output;
        this.compressedSize = size;
    }

    getCompressionRatio() {
        if (this.originalSize > 0 && this.compressedSize > 0) {
            return ((1 - this.compressedSize / this.originalSize) * 100).toFixed(2);
        }
        return 0;
    }

    // DCT Transform (Discrete Cosine Transform)
    dct2d(block) {
        const N = 8;
        const result = Array(N).fill(0).map(() => Array(N).fill(0));
        
        for (let u = 0; u < N; u++) {
            for (let v = 0; v < N; v++) {
                let sum = 0;
                for (let x = 0; x < N; x++) {
                    for (let y = 0; y < N; y++) {
                        sum += block[x][y] * 
                               Math.cos((2 * x + 1) * u * Math.PI / 16) *
                               Math.cos((2 * y + 1) * v * Math.PI / 16);
                    }
                }
                const cu = u === 0 ? 1 / Math.sqrt(2) : 1;
                const cv = v === 0 ? 1 / Math.sqrt(2) : 1;
                result[u][v] = 0.25 * cu * cv * sum;
            }
        }
        return result;
    }

    // IDCT Transform (Inverse DCT)
    idct2d(block) {
        const N = 8;
        const result = Array(N).fill(0).map(() => Array(N).fill(0));
        
        for (let x = 0; x < N; x++) {
            for (let y = 0; y < N; y++) {
                let sum = 0;
                for (let u = 0; u < N; u++) {
                    for (let v = 0; v < N; v++) {
                        const cu = u === 0 ? 1 / Math.sqrt(2) : 1;
                        const cv = v === 0 ? 1 / Math.sqrt(2) : 1;
                        sum += cu * cv * block[u][v] *
                               Math.cos((2 * x + 1) * u * Math.PI / 16) *
                               Math.cos((2 * y + 1) * v * Math.PI / 16);
                    }
                }
                result[x][y] = 0.25 * sum;
            }
        }
        return result;
    }

    // Quantization matrix (tùy chỉnh theo quality)
    getQuantizationMatrix(quality) {
        const baseMatrix = [
            [16, 11, 10, 16, 24, 40, 51, 61],
            [12, 12, 14, 19, 26, 58, 60, 55],
            [14, 13, 16, 24, 40, 57, 69, 56],
            [14, 17, 22, 29, 51, 87, 80, 62],
            [18, 22, 37, 56, 68, 109, 103, 77],
            [24, 35, 55, 64, 81, 104, 113, 92],
            [49, 64, 78, 87, 103, 121, 120, 101],
            [72, 92, 95, 98, 112, 100, 103, 99]
        ];
        
        let scale;
        if (quality < 50) {
            scale = 5000 / quality;
        } else if (quality === 50) {
            scale = 100;
        } else {
            scale = 200 - quality * 2;
        }
        
        const qMatrix = baseMatrix.map(row => 
            row.map(val => Math.max(1, Math.floor((val * scale + 50) / 100)))
        );
        
        // Sharpening khi quality > 50
        if (quality > 50) {
            const sharpenFactor = (quality - 50) / 50;
            for (let i = 4; i < 8; i++) {
                for (let j = 4; j < 8; j++) {
                    qMatrix[i][j] = Math.max(1, Math.floor(qMatrix[i][j] * (1 - sharpenFactor * 0.5)));
                }
            }
        }
        
        return qMatrix;
    }

    // Quantize block
    quantize(block, qMatrix) {
        return block.map((row, i) => 
            row.map((val, j) => Math.round(val / qMatrix[i][j]))
        );
    }

    // Dequantize block
    dequantize(block, qMatrix) {
        return block.map((row, i) => 
            row.map((val, j) => val * qMatrix[i][j])
        );
    }

    // Zigzag scan
    zigzagScan(block) {
        const result = [];
        const zigzag = [
            [0,0],[0,1],[1,0],[2,0],[1,1],[0,2],[0,3],[1,2],
            [2,1],[3,0],[4,0],[3,1],[2,2],[1,3],[0,4],[0,5],
            [1,4],[2,3],[3,2],[4,1],[5,0],[6,0],[5,1],[4,2],
            [3,3],[2,4],[1,5],[0,6],[0,7],[1,6],[2,5],[3,4],
            [4,3],[5,2],[6,1],[7,0],[7,1],[6,2],[5,3],[4,4],
            [3,5],[2,6],[1,7],[2,7],[3,6],[4,5],[5,4],[6,3],
            [7,2],[7,3],[6,4],[5,5],[4,6],[3,7],[4,7],[5,6],
            [6,5],[7,4],[7,5],[6,6],[5,7],[6,7],[7,6],[7,7]
        ];
        
        for (const [i, j] of zigzag) {
            result.push(block[i][j]);
        }
        return result;
    }

    // Reverse zigzag scan
    reverseZigzag(zigzag) {
        const block = Array(8).fill(0).map(() => Array(8).fill(0));
        const zigzagOrder = [
            [0,0],[0,1],[1,0],[2,0],[1,1],[0,2],[0,3],[1,2],
            [2,1],[3,0],[4,0],[3,1],[2,2],[1,3],[0,4],[0,5],
            [1,4],[2,3],[3,2],[4,1],[5,0],[6,0],[5,1],[4,2],
            [3,3],[2,4],[1,5],[0,6],[0,7],[1,6],[2,5],[3,4],
            [4,3],[5,2],[6,1],[7,0],[7,1],[6,2],[5,3],[4,4],
            [3,5],[2,6],[1,7],[2,7],[3,6],[4,5],[5,4],[6,3],
            [7,2],[7,3],[6,4],[5,5],[4,6],[3,7],[4,7],[5,6],
            [6,5],[7,4],[7,5],[6,6],[5,7],[6,7],[7,6],[7,7]
        ];
        
        zigzag.forEach((val, idx) => {
            const [i, j] = zigzagOrder[idx];
            block[i][j] = val;
        });
        return block;
    }

    // RGB to YCbCr conversion
    rgbToYCbCr(r, g, b) {
        const y = 0.299 * r + 0.587 * g + 0.114 * b;
        const cb = -0.168736 * r - 0.331264 * g + 0.5 * b + 128;
        const cr = 0.5 * r - 0.418688 * g - 0.081312 * b + 128;
        return [y, cb, cr];
    }

    // YCbCr to RGB conversion
    ycbcrToRgb(y, cb, cr) {
        const cbShifted = cb - 128;
        const crShifted = cr - 128;
        
        const r = y + 1.402 * crShifted;
        const g = y - 0.344136 * cbShifted - 0.714136 * crShifted;
        const b = y + 1.772 * cbShifted;
        
        return [
            Math.max(0, Math.min(255, Math.round(r))),
            Math.max(0, Math.min(255, Math.round(g))),
            Math.max(0, Math.min(255, Math.round(b)))
        ];
    }
}

// Huffman Node
export class HuffmanNode {
    constructor(freq, symbol = null, left = null, right = null) {
        this.freq = freq;
        this.symbol = symbol;
        this.left = left;
        this.right = right;
    }
}

// Huffman Encoder
export class HuffmanEncoder {
    buildHuffmanTree(frequencies) {
        const heap = Object.entries(frequencies)
            .map(([symbol, freq]) => new HuffmanNode(freq, parseInt(symbol)))
            .sort((a, b) => a.freq - b.freq);

        while (heap.length > 1) {
            heap.sort((a, b) => a.freq - b.freq);
            const left = heap.shift();
            const right = heap.shift();
            const parent = new HuffmanNode(left.freq + right.freq, null, left, right);
            heap.push(parent);
        }

        return heap[0];
    }

    generateHuffmanCodes(root) {
        const codes = {};
        const traverse = (node, code = '') => {
            if (node.symbol !== null) {
                codes[node.symbol] = code || '0';
                return;
            }
            if (node.left) traverse(node.left, code + '0');
            if (node.right) traverse(node.right, code + '1');
        };
        traverse(root);
        return codes;
    }

    buildFreqTable(blocks) {
        const freq = {};
        blocks.flat().forEach(val => {
            freq[val] = (freq[val] || 0) + 1;
        });
        return freq;
    }
}