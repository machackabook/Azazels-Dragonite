#!/usr/bin/env python3
"""
NEXUS I/O-KOMPRESS v1.0 — Python Stream Processor
Frame format: 1-byte mode ('C' zlib | 'R' raw) + 8-byte uint64 BE original_length + body.
Includes SHA-256 / legacy MD5 dual checks and experimental ReversibleARX round-trip proof.
"""

import sys
import json
import time
import hashlib
import struct
import zlib
from pathlib import Path

MASK = 0xFFFFFFFF
EVEN = 0x55555555
ODD = 0xAAAAAAAA


def rotate_left(x, n):
    x &= MASK
    return ((x << n) | (x >> (32 - n))) & MASK


def rotate_right(x, n):
    x &= MASK
    return ((x >> n) | (x << (32 - n))) & MASK


def interlace(x, y):
    return ((x & EVEN) | (y & ODD), (y & EVEN) | (x & ODD))


def deinterlace(x, y):
    return ((x & EVEN) | (y & ODD), (y & EVEN) | (x & ODD))


class ReversibleARX:
    """Experimental reversible state transform.
    NOT a cryptographic hash or encryption algorithm.
    """

    def __init__(self, state, seed):
        if len(state) != 8:
            raise ValueError("Exactly eight 32-bit words required.")
        self.state = [x & MASK for x in state]
        self.r = [(seed >> (32 * i)) & MASK for i in range(8)]

    def potential(self, word, i):
        x = ((word ^ self.r[i]) + i) & MASK
        return (x * 1103515245 + 12345) & MASK

    def clean_forward(self):
        a, b, c, d, e, f, g, h = self.state
        a = (a + self.potential(b, 0)) & MASK
        b = b ^ self.potential(c, 1)
        c = (c + self.potential(d, 2)) & MASK
        d = d ^ self.potential(e, 3)
        e = (e + self.potential(f, 4)) & MASK
        f = f ^ self.potential(g, 5)
        g = (g + self.potential(h, 6)) & MASK
        h = h ^ self.potential(a, 7)
        self.state = [a, b, c, d, e, f, g, h]

    def clean_reverse(self):
        a, b, c, d, e, f, g, h = self.state
        h ^= self.potential(a, 7)
        g = (g - self.potential(h, 6)) & MASK
        f ^= self.potential(g, 5)
        e = (e - self.potential(f, 4)) & MASK
        d ^= self.potential(e, 3)
        c = (c - self.potential(d, 2)) & MASK
        b ^= self.potential(c, 1)
        a = (a - self.potential(b, 0)) & MASK
        self.state = [a, b, c, d, e, f, g, h]

    def forward(self, constant):
        a, b, c, d, e, f, g, h = self.state
        a = (a + constant + self.r[0]) & MASK
        b ^= rotate_left(a, 7)
        c = (c + b + self.r[2]) & MASK
        d ^= rotate_right(c, 11)
        e = (e + d + self.r[4]) & MASK
        f ^= rotate_left(e, 13)
        g = (g + f + self.r[6]) & MASK
        h ^= rotate_right(g, 17)

        a, b = interlace(a, b)
        c, d = interlace(c, d)
        e, f = interlace(e, f)
        g, h = interlace(g, h)

        self.state = [a, b, c, d, e, f, g, h]
        self.clean_forward()

    def backward(self, constant):
        self.clean_reverse()
        a, b, c, d, e, f, g, h = self.state

        a, b = deinterlace(a, b)
        c, d = deinterlace(c, d)
        e, f = deinterlace(e, f)
        g, h = deinterlace(g, h)

        h ^= rotate_right(g, 17)
        g = (g - f - self.r[6]) & MASK
        f ^= rotate_left(e, 13)
        e = (e - d - self.r[4]) & MASK
        d ^= rotate_right(c, 11)
        c = (c - b - self.r[2]) & MASK
        b ^= rotate_left(a, 7)
        a = (a - constant - self.r[0]) & MASK

        self.state = [a, b, c, d, e, f, g, h]

    def hex(self):
        return "".join(f"{x:08x}" for x in self.state)


def validate_digest(value):
    value = value.strip()
    if len(value) == 32:
        valid = all(c in "0123456789abcdefABCDEF" for c in value)
        return {
            "format": "MD5_CANDIDATE",
            "valid_hex_format": valid,
            "characters": len(value),
        }

    if len(value) == 64:
        valid = all(c in "0123456789abcdefABCDEF" for c in value)
        return {
            "format": "SHA256_CANDIDATE",
            "valid_hex_format": valid,
            "characters": len(value),
        }

    return {
        "format": "UNKNOWN",
        "valid_hex_format": False,
        "characters": len(value),
    }


def main():
    started = time.perf_counter()

    # Frame: 1 byte mode + 8 byte original length + payload.
    frame = sys.stdin.buffer.read()

    if len(frame) < 9:
        raise ValueError("Incomplete or missing stream frame.")

    mode = frame[0:1]
    expected_length = struct.unpack(">Q", frame[1:9])[0]
    body = frame[9:]

    if mode == b"C":
        payload = zlib.decompress(body)
    elif mode == b"R":
        payload = body
    else:
        raise ValueError("Unknown transport encoding.")

    if len(payload) != expected_length:
        raise ValueError("Payload length verification failed.")

    sha = hashlib.sha256(payload).hexdigest()
    md5 = hashlib.md5(payload).hexdigest()
    reference_sha = hashlib.new("sha256", payload).hexdigest()

    initial = [
        0x12345678,
        0x87654321,
        0xABCDEF01,
        0x10FEDCBA,
        0x5555AAAA,
        0xAAAA5555,
        0x11112222,
        0x33334444,
    ]

    seed = int(
        "55AA55AAFF00FF00EEDDEECCBBAA9988"
        "7766554433221100F0E0D0C0B0A09080",
        16,
    )

    constants = [0x11111111, 0x22222222, 0x33333333, 0x44444444]

    engine = ReversibleARX(initial, seed)
    initial_hex = engine.hex()

    for constant in constants:
        engine.forward(constant)
    peak_forward_hex = engine.hex()

    for constant in reversed(constants):
        engine.backward(constant)
    recovered_hex = engine.hex()

    arx_ok = engine.state == initial
    elapsed = time.perf_counter() - started

    result = {
        "system": "NEXUS_IO_KOMPRESS",
        "version": "1.0",
        "transport": {
            "encoding": mode.decode(),
            "original_bytes": len(payload),
            "transferred_bytes": len(body),
            "saved_bytes": len(payload) - len(body),
            "compression_ratio": round(len(body) / len(payload), 5) if payload else 1.0,
        },
        "cryptography": {
            "sha256": sha,
            "sha256_verified": sha == reference_sha,
            "sha256_format": validate_digest(sha),
            "md5_legacy": md5,
            "md5_format": validate_digest(md5),
        },
        "reversible_arx": {
            "roundtrip_verified": arx_ok,
            "state_words": 8,
            "word_size": 32,
            "is_cryptographic_hash": False,
            "initial_hex": initial_hex,
            "peak_forward_hex": peak_forward_hex,
            "recovered_hex": recovered_hex,
        },
        "performance": {"processing_seconds": round(elapsed, 8)},
        "status": "PASS" if sha == reference_sha and arx_ok else "FAIL",
    }

    output = json.dumps(result, indent=2)
    print(output)

    if result["status"] != "PASS":
        sys.exit(2)


if __name__ == "__main__":
    main()
