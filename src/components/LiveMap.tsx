import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Station, Terminal, Driver } from '../types';
import { MapPin, Truck, Fuel, Clock, DollarSign, CheckCircle2 } from 'lucide-react';

// Fix for default marker icons in React Leaflet
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom Icons
const createCustomIcon = (color: string, iconHtml: string) => {
  return L.divIcon({
    className: 'custom-div-icon',
    html: `<div style="background-color: ${color}; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; border: 2px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);">${iconHtml}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
  });
};

const stationIcon = createCustomIcon('#FF6321', '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>');
const terminalIcon = createCustomIcon('#3B82F6', '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="3" x2="15" y1="22" y2="22"/><line x1="4" x2="14" y1="9" y2="9"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/></svg>');
const driverIcon = createCustomIcon('#10B981', '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17h4V5H2v12h3"/><path d="M20 17h2v-3.34a4 4 0 0 0-1.17-2.83L19 9h-5v8h2"/><path d="M14 17h1"/><circle cx="7.5" cy="17.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>');

interface RouteOption {
  terminal: Terminal;
  nearestDriver: Driver | null;
  distanceMiles: number;
  deadheadMiles: number;
  durationMins: number;
  transportCost: number;
  deadheadCost: number;
  fuelCost: number;
  totalCost: number;
  coordinates: [number, number][];
}

// Haversine distance formula
const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 3958.8; // Radius of the earth in miles
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLon/2) * Math.sin(dLon/2); 
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a)); 
  return R * c; // Distance in miles
};

interface LiveMapProps {
  stations: Station[];
  terminals: Terminal[];
  drivers: Driver[];
}

// Component to handle map bounds and routing
const MapController = ({ stations, terminals, route }: { stations: Station[], terminals: Terminal[], route: [number, number][] | null }) => {
  const map = useMap();

  useEffect(() => {
    if (!route) {
      const bounds = L.latLngBounds([]);
      stations.forEach(s => bounds.extend([s.lat, s.lng]));
      terminals.forEach(t => bounds.extend([t.lat, t.lng]));
      
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [50, 50] });
      }
    }
  }, [stations, terminals, map, route]);

  useEffect(() => {
    if (route && route.length > 0) {
      const bounds = L.latLngBounds(route);
      map.fitBounds(bounds, { padding: [80, 80] });
    }
  }, [route, map]);

  return null;
};

export default function LiveMap({ stations, terminals, drivers }: LiveMapProps) {
  const [route, setRoute] = useState<[number, number][] | null>(null);
  const [selectedStation, setSelectedStation] = useState<Station | null>(null);
  const [smartOptions, setSmartOptions] = useState<RouteOption[] | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [activeRouteIndex, setActiveRouteIndex] = useState<number | null>(null);

  // Default center (Chicago area)
  const center: [number, number] = [41.8781, -87.6298];

  const handleStationSelect = async (stationId: string) => {
    if (!stationId) {
      setSelectedStation(null);
      setRoute(null);
      setSmartOptions(null);
      setActiveRouteIndex(null);
      return;
    }

    const station = stations.find(s => s.id === stationId) || null;
    setSelectedStation(station);
    setRoute(null);
    setSmartOptions(null);
    setActiveRouteIndex(null);

    if (!station) return;

    setAnalyzing(true);
    try {
      const availableDrivers = drivers.filter(d => d.status === 'Available' && d.lat && d.lng);

      const options = await Promise.all(terminals.map(async (terminal) => {
        // Skip terminals with no allocation
        if (terminal.allocationRemaining <= 0) return null;

        // Find nearest available driver
        let nearestDriver: Driver | null = null;
        let minDriverDist = Infinity;
        
        availableDrivers.forEach(d => {
          const dist = getDistance(d.lat!, d.lng!, terminal.lat, terminal.lng);
          if (dist < minDriverDist) {
            minDriverDist = dist;
            nearestDriver = d;
          }
        });

        let url = `https://router.project-osrm.org/route/v1/driving/${terminal.lng},${terminal.lat};${station.lng},${station.lat}?overview=full&geometries=geojson`;
        if (nearestDriver) {
          url = `https://router.project-osrm.org/route/v1/driving/${nearestDriver.lng},${nearestDriver.lat};${terminal.lng},${terminal.lat};${station.lng},${station.lat}?overview=full&geometries=geojson`;
        }

        const res = await fetch(url);
        const data = await res.json();
        
        if (data.code === 'Ok' && data.routes.length > 0) {
          const routeData = data.routes[0];
          const totalDistanceMiles = routeData.distance * 0.000621371;
          const totalDurationMins = routeData.duration / 60;
          
          let deadheadMiles = 0;
          let transportMiles = totalDistanceMiles;
          
          if (nearestDriver && routeData.legs && routeData.legs.length === 2) {
             deadheadMiles = routeData.legs[0].distance * 0.000621371;
             transportMiles = routeData.legs[1].distance * 0.000621371;
          }

          // Cost Assumptions
          const deadheadCost = deadheadMiles * 2.00; // $2.00 per mile deadhead
          const transportCost = transportMiles * 3.50; // $3.50 per mile transport cost
          const fuelCost = terminal.pricePerGallon * 8000; // 8000 gal load
          
          const coordinates = routeData.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]] as [number, number]);
          
          return {
            terminal,
            nearestDriver,
            distanceMiles: transportMiles,
            deadheadMiles,
            durationMins: totalDurationMins,
            transportCost,
            deadheadCost,
            fuelCost,
            totalCost: transportCost + fuelCost + deadheadCost,
            coordinates
          };
        }
        return null;
      }));
      
      const validOptions = options.filter(Boolean) as RouteOption[];
      validOptions.sort((a, b) => a.totalCost - b.totalCost); // Sort by cheapest total cost
      
      setSmartOptions(validOptions);
      if (validOptions.length > 0) {
        setRoute(validOptions[0].coordinates);
        setActiveRouteIndex(0);
      }
    } catch (error) {
      console.error("Error fetching routes:", error);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden relative">
      <div className="p-4 border-b border-gray-100 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-gray-50 z-10">
        <h3 className="font-bold text-lg flex items-center gap-2">
          <MapPin size={20} className="text-[#FF6321]" />
          Smart Dispatch Routing
        </h3>
        
        <div className="flex flex-col sm:flex-row w-full lg:w-auto gap-2 lg:gap-4">
          <select 
            className="w-full sm:w-auto text-sm border border-gray-300 rounded-lg px-3 py-2 bg-white font-bold text-[#FF6321] focus:ring-2 focus:ring-[#FF6321] focus:border-transparent outline-none"
            value={selectedStation?.id || ''}
            onChange={(e) => handleStationSelect(e.target.value)}
          >
            <option value="">Select Destination Station...</option>
            {stations.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>

          <button 
            onClick={() => handleStationSelect('')}
            className="w-full sm:w-auto px-4 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm font-bold hover:bg-gray-300 transition-colors"
          >
            Clear
          </button>
        </div>
      </div>
      
      <div className="flex-1 relative">
        {/* Smart Dispatch Overlay Panel */}
        {selectedStation && (
          <div className="absolute top-4 right-4 left-4 sm:left-auto z-[1000] sm:w-80 max-h-[calc(100%-2rem)] overflow-y-auto bg-white rounded-xl shadow-2xl border border-gray-200 flex flex-col">
            <div className="p-4 border-b border-gray-100 bg-gray-50 rounded-t-xl shrink-0">
              <h4 className="font-bold text-lg text-gray-900 leading-tight">Smart Dispatch</h4>
              <p className="text-xs text-gray-500 mt-1">Destination: <span className="font-bold text-[#FF6321]">{selectedStation.name}</span></p>
            </div>
            
            {analyzing ? (
               <div className="p-8 flex flex-col items-center justify-center gap-3">
                 <div className="w-6 h-6 border-2 border-[#FF6321] border-t-transparent rounded-full animate-spin"></div>
                 <p className="text-sm font-bold text-gray-500">Analyzing routes & costs...</p>
               </div>
            ) : smartOptions && (
              <div className="p-2 space-y-2">
                {/* Available Drivers Section */}
                <div className="px-2 pt-2 pb-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">Available Drivers Nearby</p>
                  <div className="flex gap-2 overflow-x-auto pb-2 snap-x hide-scrollbar">
                    {drivers.filter(d => d.status === 'Available').map(d => (
                      <div key={d.id} className="shrink-0 w-32 bg-emerald-50 border border-emerald-100 rounded-lg p-2 text-xs snap-start">
                        <div className="flex items-center gap-1 mb-1">
                          <Truck size={12} className="text-emerald-600" />
                          <p className="font-bold text-emerald-700 truncate">{d.name}</p>
                        </div>
                        <p className="text-emerald-600 font-mono">{d.hosRemaining}h HOS</p>
                      </div>
                    ))}
                    {drivers.filter(d => d.status === 'Available').length === 0 && (
                      <p className="text-xs text-red-500 font-bold p-2">No drivers available!</p>
                    )}
                  </div>
                </div>

                <div className="px-2 pt-2 pb-1 border-t border-gray-100">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Route Options (8,000 gal load)</p>
                </div>
                
                {smartOptions.length === 0 ? (
                  <div className="p-4 text-center text-sm text-gray-500">No viable routes found (check terminal allocations).</div>
                ) : (
                  smartOptions.map((opt, idx) => (
                    <div 
                      key={opt.terminal.id} 
                      onClick={() => { setActiveRouteIndex(idx); setRoute(opt.coordinates); }}
                      className={`p-3 mx-2 mb-2 rounded-xl border cursor-pointer transition-all ${activeRouteIndex === idx ? 'border-[#FF6321] bg-orange-50 shadow-sm' : 'border-gray-100 hover:border-orange-200 hover:bg-orange-50/50'}`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h5 className="font-bold text-sm text-gray-900">{opt.terminal.name}</h5>
                        {idx === 0 && <span className="bg-emerald-100 text-emerald-700 text-[10px] font-bold px-2 py-0.5 rounded uppercase flex items-center gap-1"><CheckCircle2 size={10}/> Best Value</span>}
                      </div>
                      
                      <div className="grid grid-cols-2 gap-2 text-xs mb-3 bg-white/50 p-2 rounded-lg">
                        <div>
                          <p className="text-gray-500 mb-0.5">Fuel Price</p>
                          <p className="font-mono font-bold text-gray-700">${opt.terminal.pricePerGallon.toFixed(2)}/gal</p>
                        </div>
                        <div>
                          <p className="text-gray-500 mb-0.5">Transport</p>
                          <p className="font-mono font-bold text-gray-700">${opt.transportCost.toFixed(0)} <span className="text-gray-400 font-sans text-[10px]">({opt.distanceMiles.toFixed(1)}mi)</span></p>
                        </div>
                        {opt.nearestDriver && (
                          <div className="col-span-2 border-t border-gray-100 pt-1 mt-1">
                            <p className="text-gray-500 mb-0.5 flex items-center gap-1">
                              <Truck size={10} /> Nearest Driver: {opt.nearestDriver.name}
                            </p>
                            <p className="font-mono font-bold text-gray-700">
                              +${opt.deadheadCost.toFixed(0)} <span className="text-gray-400 font-sans text-[10px]">({opt.deadheadMiles.toFixed(1)}mi deadhead)</span>
                            </p>
                          </div>
                        )}
                      </div>
                      
                      <div className="pt-2 border-t border-gray-200/50 flex justify-between items-center">
                        <span className="text-xs font-bold text-gray-500 flex items-center gap-1"><Clock size={12}/> {opt.durationMins.toFixed(0)} min</span>
                        <div className="text-right">
                          <span className="text-[10px] text-gray-400 uppercase font-bold block leading-none mb-0.5">Total Est. Cost</span>
                          <span className="font-bold text-sm text-[#FF6321] leading-none">${opt.totalCost.toLocaleString(undefined, {maximumFractionDigits: 0})}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        <MapContainer center={center} zoom={11} style={{ height: '100%', width: '100%', zIndex: 1 }} zoomControl={false}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
          />
          
          <MapController stations={stations} terminals={terminals} route={route} />

          {/* Terminals */}
          {terminals.map(terminal => (
            <Marker key={terminal.id} position={[terminal.lat, terminal.lng]} icon={terminalIcon}>
              <Popup>
                <div className="font-sans">
                  <h4 className="font-bold text-base mb-1">{terminal.name}</h4>
                  <p className="text-xs text-gray-500 mb-2">Terminal / Rack</p>
                  <div className="bg-gray-50 p-2 rounded border border-gray-100 mb-2">
                    <p className="text-sm font-mono text-emerald-600 font-bold">${terminal.pricePerGallon.toFixed(2)}/gal</p>
                    <p className="text-xs text-gray-600">Allocation: {terminal.allocationRemaining.toLocaleString()} gal</p>
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Stations */}
          {stations.map(station => (
            <Marker key={station.id} position={[station.lat, station.lng]} icon={stationIcon}>
              <Popup>
                <div className="font-sans">
                  <h4 className="font-bold text-base mb-1">{station.name}</h4>
                  <p className="text-xs text-gray-500 mb-2">{station.location}</p>
                  <div className="space-y-1 mb-3">
                    {station.tanks.map(tank => (
                      <div key={tank.id} className="flex justify-between text-xs">
                        <span className="font-bold text-gray-600">{tank.fuelType}:</span>
                        <span className={`font-mono ${tank.currentLevel <= tank.criticalLevel ? 'text-red-500 font-bold' : ''}`}>
                          {tank.currentLevel}/{tank.capacity}
                        </span>
                      </div>
                    ))}
                  </div>
                  <button 
                    onClick={() => handleStationSelect(station.id)}
                    className="w-full py-1.5 bg-[#FF6321] text-white rounded text-xs font-bold hover:bg-[#e5581c] transition-colors"
                  >
                    Smart Dispatch to Here
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Drivers (Trucks) */}
          {drivers.map(driver => driver.lat && driver.lng ? (
            <Marker key={driver.id} position={[driver.lat, driver.lng]} icon={driverIcon}>
              <Popup>
                <div className="font-sans">
                  <h4 className="font-bold text-base mb-1">{driver.name}</h4>
                  <p className="text-xs text-gray-500 mb-2">Status: <span className="font-bold">{driver.status}</span></p>
                  <p className="text-xs">HOS Remaining: <span className="font-mono font-bold">{driver.hosRemaining}h</span></p>
                </div>
              </Popup>
            </Marker>
          ) : null)}

          {/* Route Polyline */}
          {route && (
            <Polyline 
              positions={route} 
              pathOptions={{ color: '#FF6321', weight: 5, opacity: 0.8, dashArray: '10, 10' }} 
            />
          )}
        </MapContainer>
      </div>
    </div>
  );
}
