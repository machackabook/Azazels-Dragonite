import React, { useState } from 'react';
import { 
  FileCode, 
  Binary, 
  Download, 
  Copy, 
  Check, 
  Cpu, 
  Code2, 
  Layers, 
  RefreshCw,
  FileCheck2,
  FileSpreadsheet,
  Terminal,
  ExternalLink,
  Eye
} from 'lucide-react';
import { EXTRACTED_RAW_SCRIPT, EXTRACTED_PF_CONF } from '../services/sovereignProtocol';

export const DocumentRecreator: React.FC = () => {
  const [copiedScript, setCopiedScript] = useState<boolean>(false);
  const [copiedBits, setCopiedBits] = useState<boolean>(false);
  const [bitsOffset, setBitsOffset] = useState<number>(0);
  const [sampleTextToEncode, setSampleTextToEncode] = useState<string>(EXTRACTED_RAW_SCRIPT);
  const [generatedBitstream, setGeneratedBitstream] = useState<string>('');
  const [isEncoding, setIsEncoding] = useState<boolean>(false);

  // Re-encode text into the exact bitstream format
  const handleRecreateBits = () => {
    setIsEncoding(true);
    setTimeout(() => {
      const bytes = new TextEncoder().encode(sampleTextToEncode);
      let output = '';
      const bytesPerLine = 16;

      for (let i = 0; i < Math.min(bytes.length, 512); i += bytesPerLine) {
        const bitOffsetStr = String(i * 8).padStart(10, '0');
        const chunk = bytes.slice(i, i + bytesPerLine);
        const binaryChunk = Array.from(chunk)
          .map((b) => b.toString(2).padStart(8, '0'))
          .join(' ');

        output += `${bitOffsetStr}: ${binaryChunk}\n`;
      }

      if (bytes.length > 512) {
        output += `... [${bytes.length - 512} additional bytes encoded into bitstream]`;
      }

      setGeneratedBitstream(output);
      setIsEncoding(false);
    }, 250);
  };

  const copyScript = () => {
    navigator.clipboard.writeText(EXTRACTED_RAW_SCRIPT);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2000);
  };

  const copyBits = () => {
    navigator.clipboard.writeText(generatedBitstream);
    setCopiedBits(true);
    setTimeout(() => setCopiedBits(false), 2000);
  };

  const downloadRecreatedBits = () => {
    const bytes = new TextEncoder().encode(sampleTextToEncode);
    let output = '';
    const bytesPerLine = 16;
    for (let i = 0; i < bytes.length; i += bytesPerLine) {
      const bitOffsetStr = String(i * 8).padStart(10, '0');
      const chunk = bytes.slice(i, i + bytesPerLine);
      const binaryChunk = Array.from(chunk)
        .map((b) => b.toString(2).padStart(8, '0'))
        .join(' ');
      output += `${bitOffsetStr}: ${binaryChunk}\n`;
    }

    const blob = new Blob([output], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sovereign_recreated_document.bits.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Overview Card */}
      <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-3.5 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-400">
            <Binary className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                RECONSTRUCTION ENGINE
              </span>
              <span className="text-xs font-mono text-slate-400">
                Document 137451921129154222
              </span>
            </div>
            <h2 className="text-xl font-bold font-mono text-white tracking-tight">
              Binary Extraction & Document Recreator
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Inspect the decoded Apple iWork archive, handwritten preview artifact, decompressed Snappy protobuf stream, and re-encode original bit patterns.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={copyScript}
            className="px-3.5 py-2 rounded-lg font-mono text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 transition-all cursor-pointer"
          >
            {copiedScript ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copiedScript ? 'Copied' : 'Copy Script'}</span>
          </button>
        </div>
      </div>

      {/* Grid: Document Artifact Preview & Extraction Pipeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Original Document Preview Artifact */}
        <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Eye className="w-4 h-4 text-cyan-400" />
              <span>Document Visual Preview (preview.jpg)</span>
            </h3>
            <span className="text-[11px] font-mono text-slate-400">
              Decoded from whole_archive.bits
            </span>
          </div>

          <div className="rounded-xl border border-slate-800 overflow-hidden bg-slate-900/50 flex flex-col items-center justify-center p-3">
            <img 
              src="/preview.jpg" 
              alt="Protocol Sovereign Seal Handwritten Preview" 
              className="max-h-[380px] w-auto object-contain rounded-lg shadow-2xl border border-slate-800"
              onError={(e) => {
                // Fallback if image fails to render
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
            <div className="mt-3 text-center text-xs font-mono text-slate-400">
              Handwritten note decoded from Apple Notes/iWork package artifact.
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono space-y-1">
            <div className="text-slate-400"><strong>Document ID:</strong> 137451921129154222</div>
            <div className="text-slate-400"><strong>Archive UUID:</strong> 38BE65DB-086E-48B0-ABD8-EDD19707B130</div>
            <div className="text-slate-400"><strong>Engine:</strong> NotesArchive / T14.1 (7369.0.73)</div>
          </div>
        </div>

        {/* Right: Decoding Algorithm Specification */}
        <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
          <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            <span>Extraction Algorithm Methodology</span>
          </h3>

          <div className="space-y-3 font-mono text-xs">
            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1">
              <div className="text-cyan-400 font-bold flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-cyan-950 border border-cyan-700 flex items-center justify-center text-[10px]">1</span>
                Bit Stream Demultiplexing
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Parsed 9,221 lines formatted as <code className="text-cyan-300">offset: byte_0 byte_1 ...</code> into 147,514 contiguous binary bytes using base-2 radix parsing.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1">
              <div className="text-emerald-400 font-bold flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-emerald-950 border border-emerald-700 flex items-center justify-center text-[10px]">2</span>
                ZIP Container Signature Detection
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Identified PKZIP magic header (<code className="text-emerald-300">0x50 0x4B 0x03 0x04</code>). Unpacked Apple iWork bundle containing <code className="text-emerald-300">Index/Document.iwa</code> and <code className="text-emerald-300">preview.jpg</code>.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1">
              <div className="text-amber-400 font-bold flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-amber-950 border border-amber-700 flex items-center justify-center text-[10px]">3</span>
                Snappy-Framed Decompression
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Unpacked 24-bit little-endian frame header (<code className="text-amber-300">0x00 0xF6 0x26 0x00</code> = 9,974 bytes) and executed raw Snappy LZ77 token decompressor producing 17,299-byte Protobuf.
              </p>
            </div>

            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 space-y-1">
              <div className="text-purple-400 font-bold flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-purple-950 border border-purple-700 flex items-center justify-center text-[10px]">4</span>
                Protobuf Instruction Extraction
              </div>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Harvested clean UTF-8 text containing the complete Sovereign Seal protocol directives, <code className="text-purple-300">hdiutil</code> parameters, and Packet Filter rules.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Document Recreator Engine */}
      <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-cyan-400" />
              <span>Document Recreator: Binary Bitstream Generator</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Reconstruct the exact 8-bit spaced binary bitstream with 10-digit offset formatting from any script or text.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleRecreateBits}
              disabled={isEncoding}
              className="px-3.5 py-1.5 rounded-lg font-mono text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isEncoding ? 'animate-spin' : ''}`} />
              <span>{isEncoding ? 'Encoding Bits...' : 'Re-encode to Bits'}</span>
            </button>
            {generatedBitstream && (
              <button
                onClick={downloadRecreatedBits}
                className="px-3.5 py-1.5 rounded-lg font-mono text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export .bits.txt</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1">
              Source Payload to Encode into Binary Bitstream:
            </label>
            <textarea
              rows={8}
              value={sampleTextToEncode}
              onChange={(e) => setSampleTextToEncode(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 font-mono text-xs text-slate-300 focus:outline-none focus:border-cyan-500 resize-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-1">
              <span>Recreated Bitstream Output:</span>
              {generatedBitstream && (
                <button
                  onClick={copyBits}
                  className="hover:text-cyan-400 flex items-center gap-1 cursor-pointer"
                >
                  {copiedBits ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedBits ? 'Copied' : 'Copy Bits'}</span>
                </button>
              )}
            </div>
            <div className="h-44 px-3 py-2 rounded-lg bg-black font-mono text-[11px] text-cyan-400 border border-slate-800 overflow-y-auto whitespace-pre leading-relaxed select-all">
              {generatedBitstream || '// Click "Re-encode to Bits" to generate the 8-bit stream with 10-digit offset formatting...'}
            </div>
          </div>
        </div>
      </div>

      {/* Raw Extracted Script Viewer */}
      <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <FileCode className="w-4 h-4 text-cyan-400" />
            <span>Complete Extracted Sovereign Seal Script (sovereign_seal.sh)</span>
          </h3>
          <button
            onClick={copyScript}
            className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
          >
            {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>Copy Full Script</span>
          </button>
        </div>

        <div className="p-4 rounded-xl bg-black border border-slate-800 font-mono text-xs text-emerald-400 overflow-x-auto whitespace-pre leading-relaxed select-all">
          {EXTRACTED_RAW_SCRIPT}
        </div>
      </div>
    </div>
  );
};
