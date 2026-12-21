// src/services/locationService.ts
import { Location, LocationPermissionStatus, GeocodingResult } from '../types/location';

/**
 * Request location permission from the user
 */
export const requestLocationPermission = async (): Promise<LocationPermissionStatus> => {
  if (!navigator.geolocation) {
    return {
      status: 'denied',
      canAskAgain: false
    };
  }

  return new Promise((resolve) => {
    // Check current permission status
    navigator.permissions.query({ name: 'geolocation' }).then(permission => {
      if (permission.state === 'granted') {
        resolve({ status: 'granted', canAskAgain: true });
      } else if (permission.state === 'denied') {
        resolve({ status: 'denied', canAskAgain: false });
      } else {
        // Permission is 'prompt', so we'll try to get location to trigger the prompt
        navigator.geolocation.getCurrentPosition(
          () => {
            resolve({ status: 'granted', canAskAgain: true });
          },
          (error) => {
            if (error.code === error.PERMISSION_DENIED) {
              resolve({ status: 'denied', canAskAgain: false });
            } else {
              resolve({ status: 'prompt', canAskAgain: true });
            }
          },
          { timeout: 10000 }
        );
      }
    });
  });
};

/**
 * Get current location of the user
 */
export const getCurrentLocation = (): Promise<Location> => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by this browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location: Location = {
          id: `loc_${Date.now()}`,
          name: 'Current Location',
          address: 'Current Location',
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: new Date(position.timestamp)
        };
        resolve(location);
      },
      (error) => {
        reject(error);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000 // 1 minute
      }
    );
  });
};

/**
 * Reverse geocode coordinates to get address
 */
export const reverseGeocode = async (lat: number, lng: number): Promise<GeocodingResult> => {
  // In a real app, this would call a geocoding service like Google Maps API
  // For demo purposes, we'll return a mock result
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        lat,
        lng,
        address: `Near Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`,
        placeId: `place_${Date.now()}`,
        types: ['locality', 'political']
      });
    }, 500);
  });
};

/**
 * Search for locations by name/address
 */
export const searchLocations = async (query: string): Promise<GeocodingResult[]> => {
  // In a real app, this would call a geocoding service
  // For demo purposes, we'll return mock results
  return new Promise((resolve) => {
    setTimeout(() => {
      if (query.toLowerCase().includes('guwahati')) {
        resolve([
          {
            lat: 26.1445,
            lng: 91.7362,
            address: 'Guwahati, Assam, India',
            placeId: 'guwahati_place_id',
            types: ['locality', 'political']
          },
          {
            lat: 26.1500,
            lng: 91.7500,
            address: 'North Guwahati, Assam, India',
            placeId: 'north_guwahati_place_id',
            types: ['sublocality', 'political']
          }
        ]);
      } else {
        resolve([
          {
            lat: 28.6139,
            lng: 77.2090,
            address: 'New Delhi, India',
            placeId: 'delhi_place_id',
            types: ['locality', 'political']
          },
          {
            lat: 19.0760,
            lng: 72.8777,
            address: 'Mumbai, Maharashtra, India',
            placeId: 'mumbai_place_id',
            types: ['locality', 'political']
          }
        ]);
      }
    }, 800);
  });
};

/**
 * Calculate distance between two points (in kilometers)
 */
export const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371; // Earth's radius in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c; // Distance in km
  return d;
};

function deg2rad(deg: number): number {
  return deg * (Math.PI / 180);
}