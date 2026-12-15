import React, { useState, useEffect } from 'react';
import { 
  Cpu, 
  Hash, 
  CheckCircle2, 
  XCircle, 
  Play, 
  RefreshCw, 
  Layers, 
  Copy, 
  Check, 
  Terminal, 
  Zap, 
  Clock, 
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Search
} from 'lucide-react';
import { 
  StratumJobTemplate, 
  VerificationResult, 
  SAMPLE_STRATUM_JOB, 
  DIFFICULTY_1_TARGET, 
  HeaderDigestReconstructor 
} from '../services/stratumEngine';

export const StratumVerifier: React.FC = () => {
  const [job, setJob] = useState<StratumJobTemplate>(SAMPLE_STRATUM_JOB);
  const [extranonce2, setExtranonce2] = useState<string>('00000001');
  const [ntime, setNtime] = useState<string>('675a1c20');
  const [nonce, setNonce] = useState<string>('1a2b3c4d');
  const [targetInt, setTargetInt] = useState<bigint>(DIFFICULTY_1_TARGET);
  const [targetLabel, setTargetLabel] = useState<string>('DIFF_1');

  const [result, setResult] = useState<VerificationResult | null>(null);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Auto-scan / miner state
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanAttempts, setScanAttempts] = useState<number>(0);

  // Execute verification
  const handleVerify = async (en2: string = extranonce2, nt: string = ntime, n: string = nonce) => {
    setIsVerifying(true);
    try {
      const reconstructor = new HeaderDigestReconstructor(job);
      const res = await reconstructor.verifySubmission(en2, nt, n, targetInt);
      setResult(res);
    } catch (err: any) {
      console.error('Stratum verification error:', err);
    } finally {
      setIsVerifying(false);
    }
  };

  useEffect(() => {
    handleVerify();
  }, [extranonce2, ntime, nonce, targetInt]);

  // Roll Extranonce2
  const handleRollExtranonce2 = () => {
    const val = (parseInt(extranonce2, 16) + 1) & 0xffffffff;
    setExtranonce2(val.toString(16).padStart(8, '0'));
  };

  // Roll Nonce
  const handleRollNonce = () => {
    const array = new Uint8Array(4);
    crypto.getRandomValues(array);
    const hex = Array.from(array)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    setNonce(hex);
  };

  // Nonce Scanner (Simulates ASIC search loop)
  const handleScanForValidShare = async () => {
    setIsScanning(true);
    setScanAttempts(0);
    const reconstructor = new HeaderDigestReconstructor(job);

    let found = false;
    let attempts = 0;
    const maxAttempts = 150;

    for (let i = 0; i < maxAttempts; i++) {
      attempts++;
      const array = new Uint8Array(4);
      crypto.getRandomValues(array);
      const testNonce = Array.from(array)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');

      const res = await reconstructor.verifySubmission(extranonce2, ntime, testNonce, targetInt);
      if (res.meets_target) {
        setNonce(testNonce);
        setResult(res);
        found = true;
        break;
      }
    }

    setScanAttempts(attempts);
    setIsScanning(false);
    if (!found) {
      // Re-verify current
      handleVerify();
    }
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(field);
    setTimeout(() => setCopiedField(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-5 rounded-xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="p-3.5 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-400">
            <Cpu className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950 text-cyan-300 border border-cyan-800">
                STRATUM V1 PROTOCOL
              </span>
              <span className="text-xs font-mono text-slate-400">
                ASIC Control Board &amp; Pool Share Verifier
              </span>
            </div>
            <h2 className="text-xl font-bold font-mono text-white tracking-tight flex items-center gap-2">
              Block Header Reconstruction &amp; Double-SHA256 Verifier
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Demonstrates exact ASIC mining control board midstate caching, 76-byte header prefix assembly, Stratum word-swapped endianness translation, and mining pool share validation.
            </p>
          </div>
        </div>

        {/* Share Status Badge */}
        {result && (
          <div className="flex items-center gap-2">
            <span className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold border flex items-center gap-1.5 shadow-lg ${
              result.meets_target
                ? 'bg-emerald-950/80 border-emerald-500 text-emerald-300 shadow-emerald-950/40'
                : 'bg-amber-950/80 border-amber-500/60 text-amber-300'
            }`}>
              {result.meets_target ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <XCircle className="w-4 h-4 text-amber-400" />}
              <span>{result.meets_target ? 'SHARE ACCEPTED (≤ TARGET)' : 'ABOVE TARGET (TRY NEXT NONCE)'}</span>
            </span>
          </div>
        )}
      </div>

      {/* Interactive Miner Submission Control Bar */}
      <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyan-400" />
              <span>mining.submit Parameters (Miner → Pool Server)</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Adjust parameters submitted by the ASIC worker to observe real-time header and midstate transformation.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleScanForValidShare}
              disabled={isScanning}
              className="px-3 py-1.5 rounded-lg font-mono text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white flex items-center gap-1.5 transition-all cursor-pointer shadow-lg shadow-cyan-950/40"
            >
              <Search className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'Scanning Nonces...' : 'Auto-Scan Nonce'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Extranonce2 */}
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
            <div className="flex justify-between items-center text-xs font-mono text-slate-400">
              <span>extranonce2 ({job.extranonce2_size}B Hex):</span>
              <button
                onClick={handleRollExtranonce2}
                className="text-cyan-400 hover:text-cyan-300 text-[11px] flex items-center gap-1 cursor-pointer"
                title="Roll extranonce2 (+1)"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Roll</span>
              </button>
            </div>
            <input
              type="text"
              value={extranonce2}
              maxLength={8}
              onChange={(e) => setExtranonce2(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-black border border-slate-700 font-mono text-xs text-cyan-300 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* nTime */}
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
            <div className="flex justify-between items-center text-xs font-mono text-slate-400">
              <span>ntime (Timestamp Hex):</span>
              <span className="text-[10px] text-slate-500">Big-Endian</span>
            </div>
            <input
              type="text"
              value={ntime}
              maxLength={8}
              onChange={(e) => setNtime(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-black border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
            />
          </div>

          {/* Nonce */}
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
            <div className="flex justify-between items-center text-xs font-mono text-slate-400">
              <span>nonce (4-Byte Hex):</span>
              <button
                onClick={handleRollNonce}
                className="text-cyan-400 hover:text-cyan-300 text-[11px] flex items-center gap-1 cursor-pointer"
                title="Randomize Nonce"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Random</span>
              </button>
            </div>
            <input
              type="text"
              value={nonce}
              maxLength={8}
              onChange={(e) => setNonce(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded bg-black border border-slate-700 font-mono text-xs text-yellow-300 focus:outline-none focus:border-cyan-500 font-bold"
            />
          </div>

          {/* Difficulty Target */}
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
            <div className="text-xs font-mono text-slate-400">Target Difficulty:</div>
            <select
              value={targetLabel}
              onChange={(e) => {
                setTargetLabel(e.target.value);
                if (e.target.value === 'DIFF_1') setTargetInt(DIFFICULTY_1_TARGET);
                else if (e.target.value === 'DIFF_EASY') setTargetInt(BigInt('0x000FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF'));
                else if (e.target.value === 'DIFF_HARD') setTargetInt(BigInt('0x00000000000000FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF'));
              }}
              className="w-full px-2.5 py-1.5 rounded bg-black border border-slate-700 font-mono text-xs text-white focus:outline-none focus:border-cyan-500"
            >
              <option value="DIFF_1">Difficulty 1 (Pool Default)</option>
              <option value="DIFF_EASY">Easy Test Target (0x000FFFFF...)</option>
              <option value="DIFF_HARD">Bitcoin Mainnet (High Diff)</option>
            </select>
          </div>
        </div>

        {scanAttempts > 0 && (
          <div className="text-xs font-mono text-slate-400 flex items-center gap-2">
            <span>Scan finished: tested <strong>{scanAttempts}</strong> nonces.</span>
            {result?.meets_target && (
              <span className="text-emerald-400 font-bold flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> Valid share candidate isolated!
              </span>
            )}
          </div>
        )}
      </div>

      {/* Hardware ASIC Pipeline Stages */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column: Reconstruction Stages 1 to 4 */}
          <div className="space-y-4">
            {/* Step 1: Coinbase TX */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex justify-between items-center text-xs font-mono">
                <span className="text-cyan-400 font-bold flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-cyan-950 border border-cyan-700 flex items-center justify-center text-[10px]">1</span>
                  Coinbase Transaction &amp; TXID
                </span>
                <span className="text-slate-500">coinb1 + en1 + en2 + coinb2</span>
              </div>
              <div className="p-2.5 rounded bg-black border border-slate-900 font-mono text-[11px] text-slate-300 break-all space-y-1">
                <div><span className="text-slate-500">Coinbase TXID (Display LE):</span> <code className="text-emerald-400 font-bold">{result.coinbase_txid_display}</code></div>
                <div className="text-slate-500 text-[10px]">Computed via sha256d(raw_coinbase)</div>
              </div>
            </div>

            {/* Step 2: Merkle Root Folding */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex justify-between items-center text-xs font-mono">
                <span className="text-cyan-400 font-bold flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-cyan-950 border border-cyan-700 flex items-center justify-center text-[10px]">2</span>
                  Merkle Root Folding
                </span>
                <span className="text-slate-500">{job.merkle_branch_hex.length} Branch Siblings</span>
              </div>
              <div className="p-2.5 rounded bg-black border border-slate-900 font-mono text-[11px] text-slate-300 break-all space-y-1">
                <div><span className="text-slate-500">Merkle Root (Display LE):</span> <code className="text-cyan-300 font-bold">{result.merkle_root_display}</code></div>
                <div className="text-slate-500 text-[10px]">Folded via sha256d(current_txid || branch_hash)</div>
              </div>
            </div>

            {/* Step 3 & 4: 76-Byte Header Prefix */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex justify-between items-center text-xs font-mono">
                <span className="text-cyan-400 font-bold flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-cyan-950 border border-cyan-700 flex items-center justify-center text-[10px]">3</span>
                  76-Byte Header Prefix (prefix76)
                </span>
                <span className="text-slate-500">76 Bytes Exact</span>
              </div>
              <div className="p-2.5 rounded bg-black border border-slate-900 font-mono text-[11px] text-cyan-400 break-all select-all">
                {result.prefix76_hex}
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                [Version: 4B] + [PrevHash: 32B Word-Swapped] + [Merkle Root: 32B] + [nTime: 4B] + [nBits: 4B]
              </div>
            </div>
          </div>

          {/* Right Column: ASIC Hardware Chunk 1 Midstate & Chunk 2 Tail */}
          <div className="space-y-4">
            {/* Step 5: Hardware ASIC Chunk 1 (64B) & SHA-256 Midstate */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex justify-between items-center text-xs font-mono">
                <span className="text-purple-400 font-bold flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-purple-950 border border-purple-700 flex items-center justify-center text-[10px]">4</span>
                  ASIC Chunk 1 &amp; SHA-256 Midstate
                </span>
                <span className="text-purple-300 font-semibold">32-Byte State (H0..H7)</span>
              </div>
              <div className="p-2.5 rounded bg-black border border-slate-900 font-mono text-[11px] text-purple-300 break-all select-all">
                <div className="text-slate-500 mb-0.5">Calculated Midstate (H0..H7):</div>
                <div className="font-bold">{result.midstate_hex}</div>
              </div>
              <p className="text-[10px] font-mono text-slate-500 leading-relaxed">
                ASIC mining control boards pre-compute this 32-byte internal state vector once per <code className="text-slate-400">extranonce2</code>. Hashing chips only process the remaining 16 bytes per nonce!
              </p>
            </div>

            {/* Step 6: Chunk 2 Tail & Nonce */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex justify-between items-center text-xs font-mono">
                <span className="text-yellow-400 font-bold flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-yellow-950 border border-yellow-700 flex items-center justify-center text-[10px]">5</span>
                  Chunk 2 Tail (16 Bytes) + Nonce
                </span>
                <span className="text-yellow-300">Fast Nonce Pipeline</span>
              </div>
              <div className="p-2.5 rounded bg-black border border-slate-900 font-mono text-[11px] text-yellow-300 break-all select-all">
                <div className="text-slate-500 mb-0.5">Chunk 2 Tail (MerkleTail 4B + nTime 4B + nBits 4B + Nonce 4B):</div>
                <div className="font-bold">{result.chunk2_tail_hex}</div>
              </div>
            </div>

            {/* Step 7: Final Double-SHA256 Block Digest & Target */}
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <div className="flex justify-between items-center text-xs font-mono">
                <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                  <span className="w-4 h-4 rounded-full bg-emerald-950 border border-emerald-700 flex items-center justify-center text-[10px]">6</span>
                  Double-SHA256 Block Hash
                </span>
                <span className={result.meets_target ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                  {result.meets_target ? 'Target Met' : 'Target Exceeded'}
                </span>
              </div>
              <div className="p-2.5 rounded bg-black border border-slate-900 font-mono text-[11px] space-y-1.5">
                <div>
                  <div className="text-slate-500">Block Hash (Big-Endian Display):</div>
                  <div className={`font-bold break-all select-all ${result.meets_target ? 'text-emerald-400' : 'text-white'}`}>
                    {result.block_hash_display}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Target Ceiling:</div>
                  <div className="font-mono text-slate-400 break-all select-all text-[10px]">
                    {result.target_hex}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Raw 80-Byte Header Inspector */}
      {result && (
        <div className="p-5 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-mono font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>Full Reconstructed 80-Byte Bitcoin Block Header (header80)</span>
            </h3>
            <button
              onClick={() => copyToClipboard(result.header80_hex, 'header80')}
              className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
            >
              {copiedField === 'header80' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>Copy Header Hex</span>
            </button>
          </div>

          <div className="p-3.5 rounded-lg bg-black border border-slate-900 font-mono text-xs text-cyan-300 break-all select-all leading-relaxed">
            {result.header80_hex}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center font-mono text-[11px]">
            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <div className="text-slate-500">Version (4B)</div>
              <div className="text-white font-bold">{job.version_hex}</div>
            </div>
            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <div className="text-slate-500">PrevHash (32B)</div>
              <div className="text-white font-bold truncate">{job.prevhash_hex.slice(0, 10)}...</div>
            </div>
            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <div className="text-slate-500">Merkle (32B)</div>
              <div className="text-white font-bold truncate">{result.merkle_root_display.slice(0, 10)}...</div>
            </div>
            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <div className="text-slate-500">nTime (4B)</div>
              <div className="text-white font-bold">{ntime}</div>
            </div>
            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <div className="text-slate-500">Nonce (4B)</div>
              <div className="text-yellow-400 font-bold">{nonce}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
