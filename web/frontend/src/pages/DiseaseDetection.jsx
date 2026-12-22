import { useCallback, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  UploadCloud,
  CheckCircle,
  AlertCircle,
  Shield,
  History,
  Camera,
  Download,
  Share2,
  MapPin,
  FlaskConical,
  Volume2,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { api, resolveApiAsset } from '../api/client';
import { useApp } from '../context/AppContext';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { speakText } from '../utils/speak';
import { captureNativeLeafPhoto, compressImageFile } from '../utils/mobileMedia';

const SUPPORTED_CROPS = [
  'Tomato',
  'Rice',
  'Potato',
  'Cotton',
  'Wheat',
  'Corn',
  'Banana',
  'Mango',
  'Chilli',
  'Sugarcane',
];

export default function DiseaseDetection() {
  const { language } = useApp();
  const [file, setFile] = useState(null);
  const [cropHint, setCropHint] = useState('');
  const [result, setResult] = useState(null);
  const [source, setSource] = useState('');
  const [storedImageUrl, setStoredImageUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [shareMsg, setShareMsg] = useState('');
  const [preview, setPreview] = useState('');
  const [samples, setSamples] = useState([]);
  const [history, setHistory] = useState([]);
  const [lastSampleId, setLastSampleId] = useState('');

  const loadMeta = useCallback(async () => {
    try {
      const [dsRes, histRes] = await Promise.all([
        api.get('/api/disease/dataset'),
        api.get('/api/disease/history'),
      ]);
      setSamples((dsRes.data?.diseases || []).slice(0, 6));
      setHistory((histRes.data?.reports || []).slice(0, 6));
    } catch {
      // Non-blocking
    }
  }, []);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  useAutoRefresh(loadMeta, 5000);

  const formatResult = (data) => {
    setSource(data.source || 'cv_ml_model');
    setStoredImageUrl(data.imageUrl || '');
    setResult({
      ...data.result,
      confidence: Math.round(data.result.confidence * (data.result.confidence <= 1 ? 100 : 1)),
    });
    loadMeta();
  };

  const submitFileAnalysis = async () => {
    if (!file) return;
    setLoading(true);
    setError('');
    setLastSampleId('');
    try {
      const prepared = await compressImageFile(file);
      const form = new FormData();
      form.append('image', prepared);
      if (cropHint) form.append('crop', cropHint);
      const { data } = await api.post('/api/disease/detect', form);
      formatResult(data);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.friendlyMessage ||
          'Unable to analyze this image. Check backend connectivity and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    await submitFileAnalysis();
  };

  const runSample = async (sampleId) => {
    setLoading(true);
    setError('');
    setLastSampleId(sampleId);
    try {
      const { data } = await api.post('/api/disease/detect', { sampleId });
      formatResult(data);
    } catch (err) {
      setError(
        err.response?.data?.error ||
          err.friendlyMessage ||
          'Unable to reach disease detection backend.'
      );
    } finally {
      setLoading(false);
    }
  };

  const selectFile = (selected) => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(selected || null);
    setResult(null);
    setError('');
    setPreview(selected ? URL.createObjectURL(selected) : '');
  };

  const clearSelectedImage = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview('');
    setResult(null);
    setError('');
  };

  const handleNativeCapture = async (mode) => {
    if (!Capacitor.isNativePlatform()) return false;
    try {
      const captured = await captureNativeLeafPhoto(mode);
      if (captured) selectFile(captured);
    } catch (err) {
      setError(err.message || 'Could not access camera or gallery.');
    }
    return true;
  };

  const handleDownloadReport = () => {
    if (!result) return;
    const content = [
      'AGROGUARD AI — CROP DISEASE REPORT',
      `Date: ${new Date().toLocaleString()}`,
      `Crop: ${result.crop}`,
      `Diagnosis: ${result.disease} (${result.disease === 'Healthy' ? 'Healthy' : 'Diseased'})`,
      `Confidence: ${result.confidence}%`,
      `Severity: ${result.severity}`,
      `Affected Area: ${result.affectedArea || 'N/A'}`,
      `Recommended Fertilizer: ${result.recommendedFertilizer || 'N/A'}`,
      `Recommended Pesticide: ${result.recommendedPesticide || 'N/A'}`,
      `Nearby Agri Store: ${result.nearbyStore || 'Local Krishi Kendra'}`,
      '',
      'Symptoms:',
      ...(result.symptoms || []).map((s) => `- ${s}`),
      '',
      'Treatment:',
      ...(result.treatment || []).map((t) => `- ${t}`),
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agroguard-${result.crop.toLowerCase()}-report.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareReport = async () => {
    if (!result) return;
    const summary = `AgroGuard AI Report: ${result.crop} — ${result.disease} (${result.confidence}% confidence, Severity: ${result.severity}). Treatment: ${(result.treatment || [])[0] || ''}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'AgroGuard AI Report', text: summary });
      } else {
        await navigator.clipboard.writeText(summary);
        setShareMsg('Report summary copied to clipboard!');
        setTimeout(() => setShareMsg(''), 2500);
      }
    } catch {
      // cancelled
    }
  };

  const isHealthy = result?.disease?.toLowerCase() === 'healthy';

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-8 animate-fade-up">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">AI Crop Disease Detection</h1>
        <p className="text-gray-500 mt-1 text-sm">
          Supports Tomato, Rice, Potato, Cotton, Wheat, Corn, Banana, Mango, Chilli &amp; Sugarcane.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <form onSubmit={handleUpload} className="bg-white agro-card p-6 sm:p-8 border border-gray-100 flex flex-col items-center space-y-5">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files?.[0]) selectFile(e.dataTransfer.files[0]);
              }}
              className="relative w-full border-2 border-dashed border-[#4CAF50] rounded-2xl p-6 text-center bg-green-50/50 hover:bg-green-50 transition-colors cursor-pointer"
            >
              {preview && (
                <div className="relative z-10 mb-4 space-y-2">
                  <img src={preview} alt="Leaf preview" className="mx-auto max-h-52 rounded-xl object-contain" />
                  <div className="flex justify-center gap-2">
                    <label
                      htmlFor="fileUpload"
                      onClick={(e) => {
                        if (Capacitor.isNativePlatform()) {
                          e.preventDefault();
                          handleNativeCapture('gallery');
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 cursor-pointer hover:border-[#4CAF50]"
                    >
                      <RefreshCw size={13} /> Replace
                    </label>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        clearSelectedImage();
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  </div>
                </div>
              )}
              <UploadCloud className="mx-auto text-[#2E7D32] mb-3" size={44} />
              <p className="font-bold text-gray-800">Drag &amp; drop leaf photo or click to browse gallery</p>
              <p className="text-xs text-gray-500 mt-1">Supports JPG, PNG (Max 8MB) • Saved to scan history</p>
              <input
                type="file"
                className="hidden"
                id="fileUpload"
                onChange={(e) => selectFile(e.target.files[0])}
                accept="image/*"
              />
              {!preview && (
                <label
                  htmlFor="fileUpload"
                  onClick={(e) => {
                    if (Capacitor.isNativePlatform()) {
                      e.preventDefault();
                      handleNativeCapture('gallery');
                    }
                  }}
                  className="absolute inset-0 cursor-pointer"
                />
              )}
            </div>

            <div className="w-full">
              <label className="block text-xs font-bold text-gray-600 mb-1.5">Crop Selection (optional hint)</label>
              <select
                value={cropHint}
                onChange={(e) => setCropHint(e.target.value)}
                className="w-full rounded-2xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-[#4CAF50]"
              >
                <option value="">Auto-detect crop</option>
                {SUPPORTED_CROPS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="flex w-full gap-3">
              <label
                htmlFor="cameraUpload"
                onClick={(e) => {
                  if (Capacitor.isNativePlatform()) {
                    e.preventDefault();
                    handleNativeCapture('camera');
                  }
                }}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-[#4CAF50] bg-green-50 py-3 text-sm font-bold text-[#2E7D32] cursor-pointer hover:bg-green-100"
              >
                <Camera size={18} /> Rear Camera
              </label>
              <input
                type="file"
                id="cameraUpload"
                className="hidden"
                accept="image/*"
                capture="environment"
                onChange={(e) => selectFile(e.target.files[0])}
              />
              <button
                type="submit"
                disabled={!file || loading}
                className="flex-1 rounded-2xl bg-[#2E7D32] py-3 text-sm font-bold text-white hover:bg-[#4CAF50] transition-colors disabled:opacity-50"
              >
                {loading ? 'Analysing...' : 'Analyse Image'}
              </button>
            </div>

            {file && <p className="text-xs font-semibold text-[#2E7D32]">{file.name}</p>}
            {error && (
              <div className="w-full rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700 flex items-center justify-between gap-2">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => (lastSampleId ? runSample(lastSampleId) : submitFileAnalysis())}
                  className="shrink-0 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-red-700"
                >
                  Retry
                </button>
              </div>
            )}
          </form>

          {samples.length > 0 && (
            <div className="bg-white agro-card p-6 border border-gray-100 space-y-3">
              <p className="text-sm font-bold text-gray-800">Sample Disease Images (Quick Test):</p>
              <div className="flex flex-wrap gap-2">
                {samples.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={loading}
                    onClick={() => runSample(s.id)}
                    className="rounded-full border border-gray-200 px-3.5 py-1.5 text-xs font-semibold text-gray-700 hover:border-[#4CAF50] hover:text-[#2E7D32] disabled:opacity-50"
                  >
                    {s.crop}: {s.disease}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {result && (
            <div className="bg-white agro-card p-6 sm:p-8 border border-gray-100 space-y-5">
              <div className="text-center pb-5 border-b border-gray-100">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-400">
                  {result.crop} • {source === 'gemini' ? 'Gemini Vision AI' : source === 'cv_ml_model' ? 'OpenCV + RandomForest ML' : source === 'on_device_cv' ? 'On-Device CV Analysis' : 'Sample Analysis'}
                </p>
                <h2 className="text-2xl font-extrabold text-gray-900 mt-1">{result.disease}</h2>
                {result.scientificName && <p className="text-xs italic text-gray-400 mt-0.5">{result.scientificName}</p>}

                <div className="flex flex-wrap justify-center gap-2 mt-3">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${isHealthy ? 'bg-green-100 text-[#2E7D32]' : 'bg-red-100 text-red-700'}`}>
                    {isHealthy ? 'Healthy' : 'Diseased'}
                  </span>
                  <span className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-bold">
                    Confidence: {result.confidence}%
                  </span>
                  <span className="bg-orange-100 text-orange-700 px-3 py-1 rounded-full text-xs font-bold">
                    Severity: {result.severity}
                  </span>
                </div>

                {result.affectedArea && (
                  <p className="text-xs text-gray-500 mt-2">Affected Area: <span className="font-semibold text-gray-800">{result.affectedArea}</span></p>
                )}
                {storedImageUrl && (
                  <p className="text-[11px] text-green-700 mt-1">
                    {storedImageUrl.startsWith('data:') ? 'Saved to on-device scan history' : `Image saved at ${storedImageUrl}`}
                  </p>
                )}
                {source === 'on_device_cv' && (
                  <p className="text-[11px] text-blue-700 mt-1">
                    On-device visual leaf scan (connect backend in Settings for full Python RandomForest ML)
                  </p>
                )}
              </div>

              <div>
                <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm">
                  <AlertCircle size={17} className="text-orange-500" /> Symptoms
                </h3>
                <ul className="mt-1.5 space-y-1 text-sm text-gray-600 list-disc pl-5">
                  {(result.symptoms || []).map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>

              <div>
                <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm">
                  <CheckCircle size={17} className="text-[#4CAF50]" /> Treatment
                </h3>
                <ul className="mt-1.5 space-y-1 text-sm text-gray-600 list-disc pl-5">
                  {(result.treatment || []).map((t, i) => <li key={i}>{t}</li>)}
                </ul>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-green-50 p-3.5 space-y-1">
                  <p className="font-bold text-[#2E7D32] flex items-center gap-1.5"><FlaskConical size={14} /> Recommended Fertiliser</p>
                  <p className="text-gray-700">{result.recommendedFertilizer || 'Balanced NPK 19-19-19'}</p>
                </div>
                <div className="rounded-2xl bg-blue-50 p-3.5 space-y-1">
                  <p className="font-bold text-blue-700 flex items-center gap-1.5"><Shield size={14} /> Recommended Pesticide</p>
                  <p className="text-gray-700">{result.recommendedPesticide || 'Approved bio-fungicide'}</p>
                </div>
              </div>

              {result.nearbyStore && (
                <div className="rounded-2xl border border-gray-100 px-4 py-3 flex items-center gap-2 text-xs text-gray-700">
                  <MapPin size={16} className="text-[#2E7D32] shrink-0" />
                  <span>Nearby Agricultural Store: <strong className="text-gray-900">{result.nearbyStore}</strong></span>
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    speakText(
                      `${result.crop}. Diagnosis: ${result.disease}. Confidence ${result.confidence} percent. Severity ${result.severity}. Treatment: ${(result.treatment || []).join('. ')}`,
                      language
                    )
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                >
                  <Volume2 size={15} /> Read Aloud
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border border-gray-200 py-2.5 text-xs font-bold text-gray-800 hover:border-[#4CAF50]"
                >
                  <Download size={15} /> Download
                </button>
                <button
                  type="button"
                  onClick={handleShareReport}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#2E7D32] py-2.5 text-xs font-bold text-white hover:bg-[#4CAF50]"
                >
                  <Share2 size={15} /> Share
                </button>
              </div>
              {shareMsg && <p className="text-xs text-center text-[#2E7D32] font-semibold">{shareMsg}</p>}
            </div>
          )}

          {history.length > 0 && (
            <div className="bg-white agro-card p-6 border border-gray-100 space-y-3">
              <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm">
                <History size={16} className="text-[#2E7D32]" /> Recent Scan History
              </h3>
              <div className="space-y-2">
                {history.map((item) => (
                  <div key={item.id} className="flex items-center justify-between rounded-2xl bg-gray-50 px-3.5 py-2.5 text-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      {item.image_url && (
                        <img src={resolveApiAsset(item.image_url)} alt={item.crop} className="h-10 w-10 rounded-xl object-cover border border-gray-200" />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-gray-800 truncate">{item.crop} — {item.disease_name}</p>
                        <p className="text-xs text-gray-400 truncate">{item.image_name} • {item.severity}</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#2E7D32] shrink-0">
                      {Math.round((item.confidence || 0) * (item.confidence <= 1 ? 100 : 1))}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
