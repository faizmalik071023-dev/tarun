import React, { useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';
import { WebsiteSettings } from '../types/index.ts';

interface StoreMapProps {
  settings: WebsiteSettings;
}

export const StoreMap: React.FC<StoreMapProps> = ({ settings }) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
  const [infoOpen, setInfoOpen] = useState(true);
  const position = {
    lat: Number.isFinite(settings.mapLat) ? settings.mapLat : 28.6675,
    lng: Number.isFinite(settings.mapLng) ? settings.mapLng : 77.2282,
  };

  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${position.lat},${position.lng}`;

  if (!apiKey) {
    return (
      <div className="h-[380px] w-full rounded-lg border border-slate-200 bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <MapPin className="w-8 h-8 text-[#0B1F3A] mb-3" />
        <h3 className="text-base font-semibold text-[#0B1F3A]">{settings.businessName}</h3>
        <p className="mt-1 text-sm text-slate-600 max-w-md">
          {settings.address}, {settings.city}
        </p>
        <p className="mt-2 text-xs font-mono text-slate-500 tabular-nums">
          Coordinates: {position.lat.toFixed(4)}, {position.lng.toFixed(4)}
        </p>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B1F3A] hover:bg-[#132F55] rounded transition-colors"
        >
          <span>Open in Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="h-[380px] w-full rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
        <APIProvider apiKey={apiKey} language="en" region="IN">
          <GoogleMap
            defaultCenter={position}
            center={position}
            defaultZoom={14}
            mapId="DEMO_MAP_ID"
            gestureHandling="cooperative"
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            style={{ width: '100%', height: '100%' }}
          >
            <AdvancedMarker
              position={position}
              title={settings.businessName}
              onClick={() => setInfoOpen(true)}
            >
              <Pin background="#C8102E" borderColor="#0B1F3A" glyphColor="#FFFFFF" />
            </AdvancedMarker>

            {infoOpen && (
              <InfoWindow position={position} onCloseClick={() => setInfoOpen(false)}>
                <div className="p-1 max-w-[230px]">
                  <p className="font-semibold text-sm text-[#0B1F3A]">{settings.businessName}</p>
                  <p className="text-xs text-slate-600 mt-1 leading-snug">
                    {settings.address}, {settings.city}
                  </p>
                  {!settings.isVerifiedDetails && (
                    <p className="text-[11px] text-amber-700 mt-1">
                      Sample Delhi market pin — update coordinates in Admin Settings.
                    </p>
                  )}
                  <a
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C8102E] hover:underline mt-2"
                  >
                    <span>Get Directions</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </InfoWindow>
            )}
          </GoogleMap>
        </APIProvider>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span className="font-mono tabular-nums">
          Lat {position.lat.toFixed(4)} · Lng {position.lng.toFixed(4)}
          {!settings.isVerifiedDetails ? ' (Sample Regional Pin)' : ''}
        </span>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-medium text-[#0B1F3A] hover:text-[#C8102E] transition-colors"
        >
          <span>Open full directions in Google Maps</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
};
