import { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  UploadCloud,
  CheckCircle2,
  RefreshCw,
  Smartphone,
  Globe,
  ShieldCheck,
  AlertTriangle,
  Info,
  Check,
} from 'lucide-react';
import { toast } from 'react-toastify';

export default function AppBrandingSettingsCard() {
  const [branding, setBranding] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewSrc, setPreviewSrc] = useState(null);
  const [appName, setAppName] = useState('');
  const [shortName, setShortName] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const fetchBranding = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/branding', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setBranding(data);
        setAppName(data.appName || 'MW Learn - Tuition Platform');
        setShortName(data.shortName || 'MW Learn');
      }
    } catch (err) {
      console.warn('Failed to fetch branding:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBranding();
  }, []);

  const handleFileSelect = (file) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error('Logo file size must be less than 10MB');
      return;
    }
    setSelectedFile(file);
    const objectUrl = URL.createObjectURL(file);
    setPreviewSrc(objectUrl);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handlePublishLogo = async () => {
    if (!selectedFile) {
      toast.error('Please choose an image file first');
      return;
    }

    try {
      setUploading(true);
      const formData = new FormData();
      formData.append('logo', selectedFile);
      if (appName) formData.append('appName', appName);
      if (shortName) formData.append('shortName', shortName);

      const res = await fetch('/api/branding/logo', {
        method: 'POST',
        body: formData,
      });

      const result = await res.json();

      if (!res.ok || !result.success) {
        throw new Error(result.message || 'Failed to update logo');
      }

      toast.success('PWA Logo published successfully! Icons updated across all platforms.');
      setBranding(result.branding);
      setSelectedFile(null);
      setPreviewSrc(null);

      // Force favicon update on current page
      const favLink = document.querySelector("link[rel*='icon']");
      if (favLink && result.branding.faviconUrl) {
        favLink.href = `${result.branding.faviconUrl}&t=${Date.now()}`;
      }

      // Tell Service Worker to purge old cached icons
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({
          type: 'PURGE_ICON_CACHE',
          version: result.branding.version,
        });
      }
    } catch (err) {
      toast.error(err.message || 'Failed to publish logo');
    } finally {
      setUploading(false);
    }
  };

  const currentLogoUrl = previewSrc || branding?.logoUrl || '/lms/icons/logo.png';

  return (
    <div className="rounded-2xl p-6 sm:p-8 bg-white border border-slate-200/90 shadow-xs relative overflow-hidden space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-100 shadow-xs">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              App Branding & PWA App Icon
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Live Dynamic
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Update application logo, favicon, and mobile PWA icons instantly without rebuilding code.
            </p>
          </div>
        </div>

        <button
          onClick={fetchBranding}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors w-fit"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {/* Live Preview Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Mobile PWA Icon Preview */}
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 flex flex-col items-center text-center">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1">
            <Smartphone className="w-3.5 h-3.5 text-blue-600" />
            Home Screen App Icon
          </span>
          <div className="relative mb-2">
            <div className="w-20 h-20 rounded-[22px] bg-slate-900 shadow-lg shadow-black/20 p-2 flex items-center justify-center border border-white/20 overflow-hidden">
              <img
                src={currentLogoUrl}
                alt="App Icon"
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.target.src = '/lms/icons/logo.png';
                }}
              />
            </div>
            {previewSrc && (
              <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-md bg-amber-500 text-white font-bold text-[9px] shadow-xs">
                Draft
              </span>
            )}
          </div>
          <span className="text-xs font-bold text-slate-800 truncate max-w-[130px]">
            {shortName || 'MW Learn'}
          </span>
          <span className="text-[10px] text-slate-400 mt-0.5">Android, iOS & Desktop</span>
        </div>

        {/* In-App Splash & Topbar Preview */}
        <div className="rounded-2xl border border-slate-200/80 bg-slate-950 p-4 flex flex-col items-center text-center text-white relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-28 h-28 bg-blue-600/30 rounded-full blur-2xl pointer-events-none" />
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
            In-App Splash / Topbar
          </span>
          <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-md p-1.5 flex items-center justify-center border border-white/20 mb-2 shadow-inner">
            <img
              src={currentLogoUrl}
              alt="Topbar Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <span className="text-xs font-black tracking-wide text-white">
            {appName ? appName.split('-')[0].trim() : 'MW LEARN'}
          </span>
          <span className="text-[10px] text-slate-400">Mobile LMS Topbar & Splash</span>
        </div>

        {/* Website Favicon Preview */}
        <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 flex flex-col items-center text-center">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1">
            <Globe className="w-3.5 h-3.5 text-cyan-600" />
            Browser Tab Favicon
          </span>
          <div className="w-full max-w-[180px] bg-white rounded-t-xl border border-slate-200 p-2 shadow-xs mb-2">
            <div className="flex items-center gap-2">
              <img
                src={previewSrc || branding?.faviconUrl || '/lms/icons/favicon.png'}
                alt="Favicon"
                className="w-4 h-4 object-contain rounded-xs"
              />
              <span className="text-[10px] font-semibold text-slate-700 truncate">
                {shortName || 'MW Learn'} — Tuition
              </span>
            </div>
          </div>
          <span className="text-xs font-bold text-slate-800">Browser Favicon</span>
          <span className="text-[10px] text-slate-400 mt-0.5">32x32 & 64x64 Retina</span>
        </div>
      </div>

      {/* App Identity & Version Metadata Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-100/80 border border-slate-200/70 text-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="text-slate-600">PWA Application ID:</span>
          <code className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-100">
            {branding?.pwaAppId || '/lms/'}
          </code>
          <span className="text-[10px] text-emerald-700 font-medium bg-emerald-50 px-1.5 py-0.5 rounded-xs border border-emerald-100">
            Protected & Stable
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-500">Active Version:</span>
          <span className="font-mono font-semibold text-slate-700 bg-white px-2 py-0.5 rounded-md border border-slate-200">
            v{branding?.version || '1.0'}
          </span>
        </div>
      </div>

      {/* Upload New Logo Area */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Upload & Publish New Logo</h3>

        {/* Drag and Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
            dragOver
              ? 'border-blue-500 bg-blue-50/50'
              : 'border-slate-300 hover:border-blue-400 bg-slate-50/50 hover:bg-blue-50/20'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files?.[0])}
          />

          <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center mb-3 shadow-xs">
            <UploadCloud className="w-6 h-6" />
          </div>

          <p className="text-xs sm:text-sm font-bold text-slate-700">
            {selectedFile ? (
              <span className="text-blue-600 flex items-center justify-center gap-1">
                <Check className="w-4 h-4" />
                Selected: {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
              </span>
            ) : (
              'Drag & drop a new logo here, or click to browse'
            )}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            High-resolution PNG, JPG, or SVG (Square recommended, minimum 512×512)
          </p>
        </div>

        {/* Inputs for Title and Action Button */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
              Full Application Name
            </label>
            <input
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="e.g. MW Learn - Tuition Platform"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1">
              App Short Name (Phone Icon Label)
            </label>
            <input
              type="text"
              value={shortName}
              onChange={(e) => setShortName(e.target.value)}
              placeholder="e.g. MW Learn"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>
        </div>

        {/* Publish Action Button */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div className="text-xs text-slate-500">
            {selectedFile ? (
              <span className="text-emerald-700 font-medium">Ready to publish new master icon.</span>
            ) : (
              <span>Select an image to enable publishing.</span>
            )}
          </div>

          <button
            onClick={handlePublishLogo}
            disabled={!selectedFile || uploading}
            className={`w-full sm:w-auto px-6 py-3 rounded-xl text-xs font-bold text-white transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer ${
              !selectedFile || uploading
                ? 'bg-slate-300 shadow-none cursor-not-allowed opacity-60'
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-blue-500/25 active:scale-[0.98]'
            }`}
          >
            {uploading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Resizing & Publishing Icons...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Publish New Logo & Refresh PWA Icons
              </>
            )}
          </button>
        </div>
      </div>

      {/* Platform & Cache Behaviors Information Box */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 sm:p-5 space-y-3">
        <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
          <Info className="w-4 h-4 text-blue-600" />
          Cross-Platform Icon Update Behavior
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-600">
          {/* Android */}
          <div className="rounded-xl bg-white p-3 border border-slate-200/70 space-y-1">
            <span className="font-bold text-slate-900 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Android (Chrome WebAPK)
            </span>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Chrome checks the manifest automatically. The icon on the student's home screen updates silently in the background within 24h or on next app launch.
            </p>
          </div>

          {/* iOS */}
          <div className="rounded-xl bg-white p-3 border border-slate-200/70 space-y-1">
            <span className="font-bold text-slate-900 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              iOS (iPhone & iPad)
            </span>
            <p className="text-[11px] leading-relaxed text-slate-500">
              In-app logo and splash update immediately. Due to Apple iOS restrictions, existing home screen shortcuts require removing and tapping "Add to Home Screen" again. The app notifies iOS users automatically.
            </p>
          </div>

          {/* Desktop & Security */}
          <div className="rounded-xl bg-white p-3 border border-slate-200/70 space-y-1">
            <span className="font-bold text-slate-900 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
              Preserved User Data
            </span>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Student login sessions, tokens, offline cache, and exam marks are 100% preserved because the PWA Application ID (<code className="font-bold">/lms/</code>) never changes.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
