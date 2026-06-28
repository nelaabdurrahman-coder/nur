
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Navigation, MapPin, Smartphone, Info, RefreshCw, AlertTriangle, Compass as CompassIcon, Maximize2, Check, Smartphone as PhoneIcon, Zap } from 'lucide-react';

interface QiblaProps {
  location: { lat: number; lon: number } | null;
  t: (path: string, options?: any) => any;
}

const QiblaFinder: React.FC<QiblaProps> = ({ location, t }) => {
  const [qiblaBearing, setQiblaBearing] = useState<number | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [heading, setHeading] = useState<number>(0);
  const [isSupported, setIsSupported] = useState<boolean>(true);
  const [isPermissionGranted, setIsPermissionGranted] = useState<boolean>(false);
  const [isAligned, setIsAligned] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isAbsolute, setIsAbsolute] = useState<boolean>(false);
  const [isFlat, setIsFlat] = useState<boolean>(true);
  
  // High-performance ref to handle high-frequency sensor updates and smoothing logic
  const sensorState = useRef({
    currentHeading: 0,
    targetHeading: 0,
    alpha: 0.15, // Smoothing factor (0.1 = very smooth/laggy, 0.3 = responsive/jittery)
    lastTimestamp: 0
  });

  // Precise coordinates of the Holy Kaaba in Mecca
  const kaabaLat = 21.422487;
  const kaabaLon = 39.826206;

  /**
   * Calculates the Great Circle bearing from point A to point B.
   * Standard navigational formula.
   */
  const calculateBearing = useCallback((lat1: number, lon1: number, lat2: number, lon2: number) => {
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const λ1 = (lon1 * Math.PI) / 180;
    const λ2 = (lon2 * Math.PI) / 180;
    const Δλ = λ2 - λ1;

    const y = Math.sin(Δλ) * Math.cos(φ2);
    const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
    const θ = Math.atan2(y, x);
    return ((θ * 180) / Math.PI + 360) % 360;
  }, []);

  const calculateDistance = useCallback((lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }, []);

  useEffect(() => {
    if (location) {
      const bearing = calculateBearing(location.lat, location.lon, kaabaLat, kaabaLon);
      const dist = calculateDistance(location.lat, location.lon, kaabaLat, kaabaLon);
      setQiblaBearing(bearing);
      setDistance(dist);
    }
  }, [location, calculateBearing, calculateDistance]);

  /**
   * Main orientation handler.
   * Prioritizes webkitCompassHeading (iOS) and deviceorientationabsolute (Android).
   */
  useEffect(() => {
    const handleOrientation = (event: DeviceOrientationEvent) => {
      let rawHeading: number | null = null;
      
      // 1. Accuracy Check: Pitch and Roll
      const beta = event.beta || 0;
      const gamma = event.gamma || 0;
      setIsFlat(Math.abs(beta) < 25 && Math.abs(gamma) < 25);

      // 2. Absolute Heading Logic
      // iOS / Safari (The Gold Standard for Web Compass)
      if ((event as any).webkitCompassHeading !== undefined) {
        rawHeading = (event as any).webkitCompassHeading;
        setIsAbsolute(true);
      } 
      // Android / Chrome - Preferred Absolute Event
      else if (event.absolute && event.alpha !== null) {
        rawHeading = 360 - event.alpha;
        setIsAbsolute(true);
      }
      // Standard Relative Fallback
      else if (event.alpha !== null) {
        rawHeading = 360 - event.alpha;
        setIsAbsolute(false);
      }

      if (rawHeading !== null) {
        // 3. Shortest-Path Interpolation (Low-Pass Filter)
        // This ensures the compass doesn't "spin around" when crossing 359 -> 0
        let current = sensorState.current.currentHeading;
        let diff = rawHeading - current;
        
        if (diff > 180) diff -= 360;
        if (diff < -180) diff += 360;
        
        const smoothed = (current + sensorState.current.alpha * diff + 360) % 360;
        sensorState.current.currentHeading = smoothed;
        setHeading(smoothed);

        // 4. Alignment Evaluation
        if (qiblaBearing !== null) {
          const alignmentDiff = Math.abs(smoothed - qiblaBearing);
          const normalizedDiff = Math.min(alignmentDiff, 360 - alignmentDiff);
          const alignedNow = normalizedDiff < 4;
          
          if (alignedNow && !isAligned && navigator.vibrate) {
            navigator.vibrate(50); // Haptic feedback on first alignment
          }
          setIsAligned(alignedNow);
        }
      }
    };

    if (isPermissionGranted) {
      // Listen to both for compatibility
      window.addEventListener('deviceorientationabsolute', handleOrientation, true);
      window.addEventListener('deviceorientation', handleOrientation, true);
    }

    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation);
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [isPermissionGranted, qiblaBearing, isAligned]);

  const requestPermission = async () => {
    setError(null);
    try {
      // iOS 13+ requires explicit opt-in
      if (typeof (DeviceOrientationEvent as any).requestPermission === 'function') {
        const response = await (DeviceOrientationEvent as any).requestPermission();
        if (response === 'granted') {
          setIsPermissionGranted(true);
        } else {
          setError("Sensor access was denied. Please allow 'Motion & Orientation' in your browser settings.");
          setIsSupported(false);
        }
      } else {
        // Android / Desktop - Usually automatic but we check for event existence
        if (window.DeviceOrientationEvent) {
          setIsPermissionGranted(true);
        } else {
          setError("Your device does not appear to have a magnetometer (compass) sensor.");
          setIsSupported(false);
        }
      }
    } catch (err) {
      setError("Failed to initialize sensors. Check your device's security and privacy settings.");
      setIsSupported(false);
    }
  };

  // UI Transformation Math:
  // ringRotation: Keeps the 'N' marking pointing North in the physical world.
  const ringRotation = -heading;
  // targetRotation: Points the needle to Mecca relative to the device top.
  const targetRotation = qiblaBearing !== null ? (qiblaBearing - heading) : 0;

  return (
    <div className="max-w-3xl mx-auto space-y-10 animate-in fade-in duration-1000 pb-32 px-4">
      <div className="text-center space-y-3">
        <h2 className="text-5xl font-black text-slate-900 dark:text-white tracking-tighter uppercase leading-none">{t('qibla.title')}</h2>
        <p className="text-slate-500 dark:text-slate-400 font-medium text-lg">{t('qibla.subtitle')}</p>
      </div>

      <div className={`bg-white dark:bg-slate-900 p-8 md:p-16 rounded-[6rem] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.15)] border transition-all duration-1000 flex flex-col items-center relative overflow-hidden ${isAligned ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 ring-[24px] ring-emerald-500/5' : 'border-slate-100 dark:border-slate-800'}`}>
        
        {isAligned && (
          <div className="absolute inset-0 bg-emerald-400/[0.03] animate-pulse-soft pointer-events-none"></div>
        )}

        {!isPermissionGranted ? (
          <div className="flex flex-col items-center py-24 text-center space-y-12">
            <div className="w-48 h-48 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-[4.5rem] flex items-center justify-center shadow-inner relative group">
              <div className="absolute inset-0 bg-emerald-500/10 animate-ping rounded-[4.5rem] duration-[4s]"></div>
              <CompassIcon size={96} className="group-hover:rotate-[360deg] transition-transform duration-[2s] ease-in-out" />
            </div>
            
            <div className="space-y-4">
              <h3 className="text-4xl font-black text-slate-800 dark:text-white">{t('qibla.enableTitle')}</h3>
              <p className="text-slate-500 dark:text-slate-400 text-base leading-relaxed max-w-sm mx-auto font-medium">
                {error || t('qibla.enableDesc')}
              </p>
            </div>

            <button 
              onClick={requestPermission} 
              className="px-20 py-7 bg-emerald-600 dark:bg-emerald-700 text-white rounded-[3rem] font-black shadow-2xl hover:bg-emerald-700 dark:hover:bg-emerald-600 active:scale-95 transition-all flex items-center group relative overflow-hidden"
            >
              <Navigation size={28} className="mr-3 rotate-45 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform z-10" /> 
              <span className="relative z-10 text-2xl uppercase tracking-[0.05em]">{t('qibla.startButton')}</span>
              <div className="absolute inset-0 bg-gradient-to-tr from-emerald-400/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
            </button>
          </div>
        ) : (
          <>
            {/* Real-time Status & Calibration Feedback */}
            <div className="absolute top-12 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-3">
              {!isFlat && (
                <div className="px-8 py-3 bg-amber-500 text-white text-[11px] font-black uppercase tracking-[0.2em] rounded-full shadow-2xl flex items-center gap-3 animate-bounce border-4 border-white dark:border-slate-900">
                  <PhoneIcon size={16} />
                  Hold Device Flat
                </div>
              )}
              {isAbsolute ? (
                <div className="px-5 py-2 bg-emerald-100 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 text-[9px] font-black uppercase tracking-[0.25em] rounded-full border border-emerald-500/30 shadow-sm backdrop-blur-xl">
                  High-Precision Magnetic North
                </div>
              ) : (
                <div className="px-5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-400 text-[9px] font-black uppercase tracking-[0.25em] rounded-full border border-slate-500/10 backdrop-blur-xl">
                  Calibrating Sensors...
                </div>
              )}
            </div>

            <div className="relative w-80 h-80 md:w-[36rem] md:h-[36rem] flex items-center justify-center">
              
              {/* COMPASS OUTER BEZEL (WORLD-LOCKED) */}
              <div 
                className="absolute inset-0 transition-transform duration-100 ease-out z-10" 
                style={{ transform: `rotate(${ringRotation}deg)` }}
              >
                {/* Cardinal Directions */}
                {['N', 'E', 'S', 'W'].map((label, i) => (
                  <div 
                    key={label} 
                    className={`absolute w-full h-full font-black text-5xl flex justify-center pt-12 ${label === 'N' ? 'text-rose-600' : 'text-slate-400 dark:text-slate-600'}`} 
                    style={{ transform: `rotate(${i * 90}deg)` }}
                  >
                    <span className={label === 'N' ? 'scale-150 drop-shadow-xl animate-pulse-soft' : ''}>{label}</span>
                  </div>
                ))}
                
                {/* Precision Scale Markings (Every 2 and 10 degrees) */}
                {[...Array(180)].map((_, i) => (
                  <div 
                    key={i} 
                    className="absolute w-full h-full flex justify-center" 
                    style={{ transform: `rotate(${i * 2}deg)` }}
                  >
                    <div className={`w-0.5 mt-8 ${i % 45 === 0 ? 'bg-rose-400 h-14 w-1.5' : i % 5 === 0 ? 'bg-slate-300 dark:bg-slate-700 h-8 w-1' : 'bg-slate-200 dark:bg-slate-800 h-3 opacity-30'}`}></div>
                  </div>
                ))}

                {/* Internal Decorative Geometry */}
                <div className="absolute inset-32 border-[3px] border-slate-100 dark:border-slate-800 rounded-full opacity-20 shadow-inner"></div>
                <div className="absolute inset-40 border-[1px] border-slate-100 dark:border-slate-800 rounded-full opacity-10"></div>
              </div>

              {/* QIBLA NEEDLE (DYNAMIC TARGET) */}
              <div 
                className="absolute inset-0 transition-transform duration-[400ms] ease-out z-20 flex justify-center" 
                style={{ transform: `rotate(${targetRotation}deg)` }}
              >
                <div className="relative -top-32 flex flex-col items-center">
                  {/* The Pointer Head */}
                  <div className={`w-0 h-0 border-l-[28px] border-r-[28px] border-b-[56px] border-l-transparent border-r-transparent mb-[-2px] transition-all duration-700 ${isAligned ? 'border-b-emerald-500 drop-shadow-[0_0_40px_rgba(16,185,129,1)]' : 'border-b-rose-500'}`}></div>
                  <div className={`w-8 h-80 md:h-[26rem] rounded-full transition-colors duration-700 ${isAligned ? 'bg-emerald-500 shadow-[0_0_50px_rgba(16,185,129,0.5)]' : 'bg-rose-500'} shadow-2xl`}></div>
                  
                  {/* Kaaba Emblem */}
                  <div className={`p-12 rounded-[5rem] shadow-[0_20px_60px_-10px_rgba(0,0,0,0.4)] transition-all duration-700 border-[12px] mt-[-100px] z-30 ${isAligned ? 'bg-emerald-600 border-emerald-400 scale-125' : 'bg-rose-600 border-rose-400'}`}>
                    <Navigation className="text-white fill-current" size={72} />
                  </div>
                  
                  {/* Label */}
                  <div className={`mt-20 px-12 py-5 rounded-[2.5rem] text-lg font-black uppercase tracking-[0.6em] shadow-2xl transition-all duration-700 border-2 ${isAligned ? 'bg-emerald-600 text-white border-emerald-400 animate-pulse' : 'bg-white dark:bg-slate-800 text-slate-400 border-slate-100 dark:border-slate-700'}`}>
                    Qibla
                  </div>
                </div>
              </div>
              
              {/* FORWARD ORIENTATION GUIDE (STATIC TOP) */}
              <div className="absolute top-[-60px] left-1/2 -translate-x-1/2 flex flex-col items-center z-40">
                <div className="w-4 h-36 bg-emerald-500 rounded-full blur-[1px] shadow-[0_0_40px_rgba(16,185,129,1)] animate-pulse"></div>
                <div className="px-10 py-4 bg-emerald-600 text-white text-[12px] font-black rounded-full mt-[-30px] uppercase border-[6px] border-white dark:border-slate-900 shadow-2xl tracking-[0.4em] whitespace-nowrap">
                  Face Forward
                </div>
              </div>

              {/* Solid Housing Frame */}
              <div className="absolute inset-0 border-[40px] border-slate-50 dark:border-slate-800/80 rounded-full shadow-inner z-0"></div>
            </div>

            {/* Comprehensive Metrics Dashboard */}
            <div className="mt-32 w-full space-y-10 z-40">
               <div className="grid grid-cols-2 gap-8">
                  <div className="bg-slate-50 dark:bg-slate-800/40 p-14 rounded-[4.5rem] border border-slate-100 dark:border-slate-800 flex flex-col items-center shadow-inner hover:bg-white dark:hover:bg-slate-800 transition-all group">
                    <span className="text-[13px] font-black uppercase text-slate-400 tracking-[0.25em] mb-4 group-hover:text-emerald-500 transition-colors text-center">Bearing From North</span>
                    <span className="text-6xl font-black text-slate-800 dark:text-white font-mono tracking-tighter">
                      {qiblaBearing ? `${Math.round(qiblaBearing)}°` : '--°'}
                    </span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-800/40 p-14 rounded-[4.5rem] border border-slate-100 dark:border-slate-800 flex flex-col items-center shadow-inner hover:bg-white dark:hover:bg-slate-800 transition-all group">
                    <span className="text-[13px] font-black uppercase text-slate-400 tracking-[0.25em] mb-4 group-hover:text-emerald-500 transition-colors text-center">Distance to Kaaba</span>
                    <span className="text-6xl font-black text-slate-800 dark:text-white font-mono tracking-tighter">
                      {distance ? `${Math.round(distance).toLocaleString()}` : '--'} <span className="text-2xl opacity-40">km</span>
                    </span>
                  </div>
               </div>

               <div className="flex items-start space-x-10 text-slate-400 p-14 bg-slate-50 dark:bg-slate-800/20 rounded-[4.5rem] border border-slate-100 dark:border-slate-800">
                 <div className="p-7 bg-emerald-50 dark:bg-emerald-900/40 rounded-[3.5rem] text-emerald-500 shrink-0 shadow-lg ring-8 ring-emerald-500/5">
                    <Zap size={44} />
                 </div>
                 <div className="space-y-4">
                   <p className="text-2xl leading-tight font-black text-slate-800 dark:text-slate-200 uppercase tracking-tighter">
                     Navigation Best Practices
                   </p>
                   <p className="text-sm font-medium opacity-70 leading-relaxed uppercase tracking-[0.15em]">
                     1. Remove magnetic cases or covers.<br/>
                     2. Perform a "Figure-8" motion in the air to calibrate magnetic sensors.<br/>
                     3. Ensure you are not standing near large metal structures or power cables.
                   </p>
                 </div>
               </div>
            </div>
          </>
        )}
      </div>

      {location ? (
        <div className="flex flex-col items-center space-y-5 opacity-60">
          <div className="flex items-center space-x-5 px-12 py-6 bg-slate-100 dark:bg-slate-800/50 rounded-full text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 shadow-md">
            <MapPin size={24} className="text-emerald-500" />
            <span className="text-[13px] font-black uppercase tracking-[0.6em]">
              {location.lat.toFixed(6)}°N, {location.lon.toFixed(6)}°E
            </span>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center space-x-8 text-rose-500 bg-rose-50 dark:bg-rose-900/10 p-12 rounded-[4rem] border border-rose-100 dark:border-rose-900/30 shadow-2xl">
          <AlertTriangle size={48} />
          <span className="text-xl font-black uppercase tracking-[0.2em]">{t('qibla.error')}</span>
        </div>
      )}
    </div>
  );
};

export default QiblaFinder;
