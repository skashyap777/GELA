// src/types/location.ts
export interface Location {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  accuracy?: number; // Accuracy in meters
  timestamp: Date;
}

export interface LocationPermissionStatus {
  status: 'granted' | 'denied' | 'prompt';
  canAskAgain: boolean;
}

export interface GeocodingResult {
  lat: number;
  lng: number;
  address: string;
  placeId?: string;
  types?: string[];
}