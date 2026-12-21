// src/components/ui/LocationSelector.tsx
import React, { useState, useEffect } from 'react';
import { Location, GeocodingResult } from '../../types/location';
import { 
  getCurrentLocation, 
  reverseGeocode, 
  searchLocations,
  requestLocationPermission
} from '../../services/locationService';
import LoadingSpinner from './LoadingSpinner';
import AnimatedButton from './AnimatedButton';
import { MapPin, Search, LocateFixed } from 'lucide-react';

interface LocationSelectorProps {
  onSelect: (location: Location) => void;
  onError?: (error: string) => void;
  className?: string;
  placeholder?: string;
}

const LocationSelector: React.FC<LocationSelectorProps> = ({ 
  onSelect, 
  onError, 
  className = '',
  placeholder = 'Search for a location...'
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodingResult[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [loading, setLoading] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    checkPermissionStatus();
  }, []);

  const checkPermissionStatus = async () => {
    try {
      const status = await requestLocationPermission();
      setPermissionStatus(status.status);
    } catch (error) {
      console.error('Error checking location permission:', error);
    }
  };

  const handleSearch = async (query: string) => {
    if (query.length < 3) {
      setSearchResults([]);
      return;
    }

    setLoading(true);
    try {
      const results = await searchLocations(query);
      setSearchResults(results);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Search failed';
      onError?.(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);

    // Clear previous timeout
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }

    // Set new timeout for search
    if (query.length >= 3) {
      const timeout = setTimeout(() => {
        handleSearch(query);
      }, 500);
      setSearchTimeout(timeout);
    } else {
      setSearchResults([]);
    }
  };

  const handleUseCurrentLocation = async () => {
    if (permissionStatus === 'denied') {
      onError?.('Location permission denied. Please enable location services.');
      return;
    }

    setLoading(true);
    try {
      const location = await getCurrentLocation();
      const geocoded = await reverseGeocode(location.lat, location.lng);
      
      const fullLocation: Location = {
        ...location,
        name: geocoded.address,
        address: geocoded.address
      };
      
      setSelectedLocation(fullLocation);
      onSelect(fullLocation);
      setSearchQuery(geocoded.address);
      setSearchResults([]);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to get current location';
      onError?.(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectResult = async (result: GeocodingResult) => {
    const location: Location = {
      id: `loc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name: result.address,
      address: result.address,
      lat: result.lat,
      lng: result.lng,
      timestamp: new Date()
    };

    setSelectedLocation(location);
    onSelect(location);
    setSearchQuery(result.address);
    setSearchResults([]);
  };

  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 text-neutral-400" size={18} />
        <input
          type="text"
          value={searchQuery}
          onChange={handleSearchChange}
          placeholder={placeholder}
          className="w-full pl-10 pr-28 py-3 bg-black/30 border border-cyan-500/30 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-primary"
        />
        
        <div className="absolute right-2 top-1/2 transform -translate-y-1/2 flex space-x-2">
          <AnimatedButton
            variant="ghost"
            size="sm"
            onClick={handleUseCurrentLocation}
            disabled={permissionStatus === 'denied' || loading}
          >
            <LocateFixed size={16} />
          </AnimatedButton>
        </div>
      </div>

      {loading && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
          <LoadingSpinner size="sm" />
        </div>
      )}

      {searchResults.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-black/90 backdrop-blur-sm border border-cyan-500/30 rounded-lg shadow-lg max-h-60 overflow-y-auto">
          {searchResults.map((result, index) => (
            <div
              key={index}
              className="p-3 hover:bg-primary/10 cursor-pointer border-b border-cyan-500/20 last:border-b-0"
              onClick={() => handleSelectResult(result)}
            >
              <div className="flex items-start">
                <MapPin className="mt-1 mr-2 text-primary flex-shrink-0" size={16} />
                <div>
                  <p className="text-white text-sm">{result.address}</p>
                  <p className="text-xs text-neutral-400">
                    {result.lat.toFixed(4)}, {result.lng.toFixed(4)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedLocation && (
        <div className="mt-2 p-3 bg-primary/10 border border-primary/30 rounded-lg">
          <div className="flex items-center">
            <MapPin className="text-primary mr-2" size={16} />
            <div>
              <p className="text-white text-sm font-medium">{selectedLocation.name}</p>
              <p className="text-xs text-neutral-400">
                {selectedLocation.lat.toFixed(4)}, {selectedLocation.lng.toFixed(4)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LocationSelector;