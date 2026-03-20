/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Fuel, 
  Truck, 
  AlertTriangle, 
  MapPin, 
  Settings, 
  ChevronRight, 
  Activity,
  User,
  Clock,
  Navigation,
  CheckCircle2,
  XCircle,
  Zap,
  Map as MapIcon,
  Menu,
  X,
  History,
  Droplets
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Station, Terminal, Driver, Incident } from './types';
import { getDispatchSuggestion } from './services/aiService';
import LiveMap from './components/LiveMap';

// Mock Data (Chicago Area)
const INITIAL_STATIONS: Station[] = [
  {
    id: 's1',
    name: 'Downtown Express',
    location: '123 Main St',
    lat: 41.88,
    lng: -87.63,
    tanks: [
      { 
        id: 't1', fuelType: 'Regular', capacity: 10000, currentLevel: 1200, criticalLevel: 2000,
        history: [
          { id: 'h1', amount: 8000, timestamp: '2026-03-18T14:30:00Z', driver: 'John Smith' },
          { id: 'h2', amount: 8500, timestamp: '2026-03-15T09:15:00Z', driver: 'Sarah Miller' }
        ]
      },
      { 
        id: 't2', fuelType: 'Premium', capacity: 8000, currentLevel: 4500, criticalLevel: 1500,
        history: [
          { id: 'h3', amount: 6000, timestamp: '2026-03-17T11:00:00Z', driver: 'Mike Ross' }
        ]
      },
      { id: 't3', fuelType: 'Diesel', capacity: 10000, currentLevel: 8000, criticalLevel: 2000 },
    ]
  },
  {
    id: 's2',
    name: 'Highway Hub',
    location: 'I-95 Exit 45',
    lat: 41.85,
    lng: -87.65,
    tanks: [
      { 
        id: 't4', fuelType: 'Regular', capacity: 15000, currentLevel: 14000, criticalLevel: 3000,
        history: [
          { id: 'h4', amount: 12000, timestamp: '2026-03-19T16:45:00Z', driver: 'David Chen' }
        ]
      },
      { id: 't5', fuelType: 'Diesel', capacity: 20000, currentLevel: 3500, criticalLevel: 4000 },
    ]
  }
];

const TERMINALS: Terminal[] = [
  { id: 'term1', name: 'Port Terminal A', distance: 12, pricePerGallon: 2.85, allocationRemaining: 50000, lat: 41.80, lng: -87.70 },
  { id: 'term2', name: 'Inland Depot B', distance: 35, pricePerGallon: 2.81, allocationRemaining: 15000, lat: 41.90, lng: -87.60 },
  { id: 'term3', name: 'River Terminal C', distance: 22, pricePerGallon: 2.83, allocationRemaining: 0, lat: 41.82, lng: -87.55 },
];

const INITIAL_DRIVERS: Driver[] = [
  { id: 'd1', name: 'John Smith', status: 'Available', hosRemaining: 8.5, lat: 41.86, lng: -87.64 },
  { id: 'd2', name: 'Sarah Miller', status: 'On Road', hosRemaining: 4.2, lat: 41.83, lng: -87.68, jobEta: 3.5, jobTimeEstimate: 3.8 },
  { id: 'd3', name: 'Mike Ross', status: 'Available', hosRemaining: 11.0, lat: 41.92, lng: -87.65 },
  { id: 'd4', name: 'Emma Wilson', status: 'Call Out', hosRemaining: 0 },
  { id: 'd5', name: 'David Chen', status: 'Available', hosRemaining: 9.5, lat: 41.75, lng: -87.58 },
  { id: 'd6', name: 'Lisa Wong', status: 'On Road', hosRemaining: 2.5, lat: 41.88, lng: -87.63, jobEta: 2.0, jobTimeEstimate: 2.1 },
];

const INITIAL_INCIDENTS: Incident[] = [
  { 
    id: 'i1', 
    type: 'Call Out', 
    severity: 'High', 
    description: 'Driver Emma Wilson called out for 2:00 AM shift.', 
    timestamp: '2026-03-20T02:15:00Z',
    status: 'Open'
  },
  { 
    id: 'i2', 
    type: 'Terminal Malfunction', 
    severity: 'Medium', 
    description: 'Loading arm 4 at Port Terminal A is down.', 
    timestamp: '2026-03-20T08:30:00Z',
    status: 'Open'
  }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'inventory' | 'sourcing' | 'execution' | 'crisis' | 'map'>('inventory');
  const [stations, setStations] = useState<Station[]>(INITIAL_STATIONS);
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const [drivers, setDrivers] = useState<Driver[]>(INITIAL_DRIVERS);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Simulate real-time GPS tracking and telemetry for active drivers
  useEffect(() => {
    // Store velocities for smooth movement
    const velocities: Record<string, { dx: number, dy: number }> = {};
    
    const interval = setInterval(() => {
      setDrivers(prevDrivers => prevDrivers.map(driver => {
        if ((driver.status === 'On Road' || driver.status === 'Available') && driver.lat && driver.lng) {
          // Initialize or update velocity
          if (!velocities[driver.id]) {
            velocities[driver.id] = {
              dx: (Math.random() - 0.5) * 0.0005,
              dy: (Math.random() - 0.5) * 0.0005
            };
          } else {
            // Gradually change velocity
            velocities[driver.id].dx += (Math.random() - 0.5) * 0.0001;
            velocities[driver.id].dy += (Math.random() - 0.5) * 0.0001;
            
            // Cap velocity
            const maxV = 0.0008;
            velocities[driver.id].dx = Math.max(-maxV, Math.min(maxV, velocities[driver.id].dx));
            velocities[driver.id].dy = Math.max(-maxV, Math.min(maxV, velocities[driver.id].dy));
          }

          let newHos = driver.hosRemaining;
          let newJobEta = driver.jobEta;
          let newJobTimeEstimate = driver.jobTimeEstimate;

          if (driver.status === 'On Road') {
            // Simulate time passing (accelerated for demo: 0.01 hours per 2 seconds)
            newHos = Math.max(0, driver.hosRemaining - 0.01);
            
            if (newJobEta !== undefined) {
              newJobEta = Math.max(0, newJobEta - 0.01);
            }
            
            if (newJobTimeEstimate !== undefined) {
              // Fluctuate the telemetry estimate slightly based on "traffic"
              const fluctuation = (Math.random() - 0.4) * 0.05; // slightly biased to increase
              newJobTimeEstimate = Math.max(0, newJobTimeEstimate - 0.01 + fluctuation);
            }
          }

          return {
            ...driver,
            lat: driver.lat + velocities[driver.id].dy,
            lng: driver.lng + velocities[driver.id].dx,
            hosRemaining: Number(newHos.toFixed(2)),
            jobEta: newJobEta !== undefined ? Number(newJobEta.toFixed(2)) : undefined,
            jobTimeEstimate: newJobTimeEstimate !== undefined ? Number(newJobTimeEstimate.toFixed(2)) : undefined
          };
        }
        return driver;
      }));
    }, 2000); // Update every 2 seconds

    return () => clearInterval(interval);
  }, []);

  const handleRefill = (stationId: string, tankId: string, amount: number) => {
    setStations(prev => prev.map(station => {
      if (station.id === stationId) {
        return {
          ...station,
          tanks: station.tanks.map(tank => {
            if (tank.id === tankId) {
              const newHistoryEntry = {
                id: Math.random().toString(36).substr(2, 9),
                amount: amount,
                timestamp: new Date().toISOString(),
                driver: 'System Auto-Dispatch'
              };
              return {
                ...tank,
                currentLevel: Math.min(tank.capacity, tank.currentLevel + amount),
                history: [newHistoryEntry, ...(tank.history || [])]
              };
            }
            return tank;
          })
        };
      }
      return station;
    }));
  };

  const getAiHelp = async (context: string) => {
    setLoadingAi(true);
    const suggestion = await getDispatchSuggestion(context);
    setAiSuggestion(suggestion);
    setLoadingAi(false);
  };

  const handleTabChange = (tab: 'inventory' | 'sourcing' | 'execution' | 'crisis' | 'map') => {
    setActiveTab(tab);
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="flex h-screen bg-[#F8F9FA] text-[#1A1A1A] font-sans overflow-hidden">
      {/* Mobile overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-50
        w-64 bg-[#151619] text-white flex flex-col border-r border-white/10
        transform transition-transform duration-300 ease-in-out
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        <div className="p-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#FF6321] rounded-lg flex items-center justify-center shadow-lg shadow-orange-500/20 shrink-0">
              <Fuel className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight">DispatchPro</h1>
              <p className="text-[10px] text-white/50 uppercase tracking-widest font-semibold">Nerve Center</p>
            </div>
          </div>
          <button className="lg:hidden text-white/50 hover:text-white p-1" onClick={() => setIsMobileMenuOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
          <SidebarItem 
            icon={<LayoutDashboard size={20} />} 
            label="Inventory" 
            active={activeTab === 'inventory'} 
            onClick={() => handleTabChange('inventory')} 
          />
          <SidebarItem 
            icon={<Navigation size={20} />} 
            label="Sourcing" 
            active={activeTab === 'sourcing'} 
            onClick={() => handleTabChange('sourcing')} 
          />
          <SidebarItem 
            icon={<Truck size={20} />} 
            label="Execution" 
            active={activeTab === 'execution'} 
            onClick={() => handleTabChange('execution')} 
          />
          <SidebarItem 
            icon={<MapIcon size={20} />} 
            label="Live Map" 
            active={activeTab === 'map'} 
            onClick={() => handleTabChange('map')} 
          />
          <SidebarItem 
            icon={<AlertTriangle size={20} />} 
            label="Crisis Center" 
            active={activeTab === 'crisis'} 
            onClick={() => handleTabChange('crisis')} 
            badge={incidents.filter(i => i.status === 'Open').length}
          />
        </nav>

        <div className="p-6 border-t border-white/5">
          <div className="flex items-center gap-3 p-3 bg-white/5 rounded-xl">
            <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-xs font-bold">RB</div>
            <div className="flex-1 overflow-hidden">
              <p className="text-sm font-medium truncate">Ranveer B.</p>
              <p className="text-[10px] text-white/40 uppercase">Head Dispatcher</p>
            </div>
            <Settings size={16} className="text-white/40 cursor-pointer hover:text-white transition-colors" />
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white border-b border-[#E5E7EB] flex items-center justify-between px-4 lg:px-8 shadow-sm z-10 shrink-0">
          <div className="flex items-center gap-3 lg:gap-4">
            <button 
              className="p-2 -ml-2 lg:hidden text-gray-600 hover:bg-gray-100 rounded-lg"
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Menu size={24} />
            </button>
            <h2 className="text-lg lg:text-xl font-semibold capitalize truncate">{activeTab.replace('-', ' ')}</h2>
            <div className="hidden md:block h-4 w-[1px] bg-gray-200"></div>
            <div className="hidden md:flex items-center gap-2 text-xs font-medium text-gray-500">
              <Clock size={14} />
              <span>System Time: 03:52 AM</span>
            </div>
          </div>
          <div className="flex items-center gap-2 lg:gap-4">
            <button 
              onClick={() => getAiHelp(`Current active tab is ${activeTab}. There are ${incidents.filter(i => i.status === 'Open').length} open incidents.`)}
              className="flex items-center gap-1 lg:gap-2 px-3 py-1.5 lg:px-4 lg:py-2 bg-[#FF6321]/10 text-[#FF6321] rounded-full text-xs lg:text-sm font-semibold hover:bg-[#FF6321]/20 transition-all"
            >
              <Zap size={16} fill="currentColor" />
              <span className="hidden sm:inline">AI Dispatch Assist</span>
              <span className="sm:hidden">AI Assist</span>
            </button>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 lg:p-8">
          <AnimatePresence mode="wait">
            {activeTab === 'inventory' && (
              <motion.div 
                key="inventory"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {stations.map(station => (
                    <StationCard key={station.id} station={station} onRefill={handleRefill} />
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === 'sourcing' && (
              <motion.div 
                key="sourcing"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
                  <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                    <h3 className="font-bold text-lg">Terminal Price Optimization (The Rack)</h3>
                    <span className="text-xs font-mono text-gray-400">OPIS DATA FEED: ACTIVE</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="bg-gray-50 text-[10px] uppercase tracking-wider text-gray-500 font-bold">
                          <th className="px-6 py-4">Terminal</th>
                          <th className="px-6 py-4">Distance</th>
                          <th className="px-6 py-4">Price/Gal</th>
                          <th className="px-6 py-4">Allocation</th>
                          <th className="px-6 py-4">Status</th>
                          <th className="px-6 py-4">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {TERMINALS.map(terminal => (
                          <tr key={terminal.id} className="hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-4 font-semibold">{terminal.name}</td>
                            <td className="px-6 py-4 text-gray-500">{terminal.distance} miles</td>
                            <td className="px-6 py-4 font-mono text-emerald-600 font-bold">${terminal.pricePerGallon.toFixed(2)}</td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                  <div 
                                    className={`h-full ${terminal.allocationRemaining > 0 ? 'bg-blue-500' : 'bg-red-500'}`} 
                                    style={{ width: `${(terminal.allocationRemaining / 50000) * 100}%` }}
                                  ></div>
                                </div>
                                <span className="text-xs font-mono">{terminal.allocationRemaining.toLocaleString()} gal</span>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              {terminal.allocationRemaining > 0 ? (
                                <span className="px-2 py-1 bg-emerald-100 text-emerald-700 rounded-md text-[10px] font-bold uppercase">Open</span>
                              ) : (
                                <span className="px-2 py-1 bg-red-100 text-red-700 rounded-md text-[10px] font-bold uppercase">Closed</span>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              <button 
                                onClick={() => setActiveTab('map')}
                                className="text-[#FF6321] font-bold text-xs hover:underline"
                              >
                                Route on Map
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'execution' && (
              <motion.div 
                key="execution"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                  <div className="xl:col-span-2 space-y-6">
                    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                      <h3 className="font-bold text-lg mb-6">Load Planning & Compartmentalization</h3>
                      <div className="flex gap-4 items-center justify-center p-4 lg:p-8 bg-gray-50 rounded-xl border-2 border-dashed border-gray-200 overflow-x-auto">
                        <div className="w-[600px] shrink-0 bg-gray-200 h-32 rounded-2xl relative flex overflow-hidden border-4 border-gray-300 shadow-inner">
                          <div className="flex-1 border-r-2 border-gray-300 bg-orange-500/20 flex flex-col items-center justify-center p-2">
                            <span className="text-[10px] font-bold uppercase text-orange-700">Comp 1</span>
                            <span className="text-xs font-mono">3,000 Regular</span>
                          </div>
                          <div className="flex-1 border-r-2 border-gray-300 bg-blue-500/20 flex flex-col items-center justify-center p-2">
                            <span className="text-[10px] font-bold uppercase text-blue-700">Comp 2</span>
                            <span className="text-xs font-mono">2,000 Premium</span>
                          </div>
                          <div className="flex-1 border-r-2 border-gray-300 bg-gray-500/20 flex flex-col items-center justify-center p-2">
                            <span className="text-[10px] font-bold uppercase text-gray-700">Comp 3</span>
                            <span className="text-xs font-mono">3,000 Diesel</span>
                          </div>
                          <div className="flex-1 bg-white/50 flex flex-col items-center justify-center p-2">
                            <span className="text-[10px] font-bold uppercase text-gray-400">Comp 4</span>
                            <span className="text-xs font-mono text-gray-400">Empty</span>
                          </div>
                        </div>
                      </div>
                      <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="p-4 bg-gray-50 rounded-xl">
                          <p className="text-[10px] text-gray-400 uppercase font-bold">Total Weight</p>
                          <p className="text-lg font-bold">78,450 lbs</p>
                          <p className="text-[10px] text-emerald-600 font-bold">✓ LEGAL</p>
                        </div>
                        <div className="p-4 bg-gray-50 rounded-xl">
                          <p className="text-[10px] text-gray-400 uppercase font-bold">Total Volume</p>
                          <p className="text-lg font-bold">8,000 gal</p>
                        </div>
                        <div className="p-4 bg-gray-50 rounded-xl">
                          <p className="text-[10px] text-gray-400 uppercase font-bold">Efficiency</p>
                          <p className="text-lg font-bold">84%</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                      <h3 className="font-bold text-lg mb-4">Driver Status & HOS</h3>
                      <div className="space-y-4">
                        {drivers.map(driver => {
                          const hosWarning = driver.jobTimeEstimate !== undefined && driver.jobTimeEstimate > driver.hosRemaining;
                          const nearLimit = driver.hosRemaining < 2.0;
                          
                          return (
                            <div key={driver.id} className={`flex flex-col gap-2 p-3 rounded-xl transition-colors border ${hosWarning || nearLimit ? 'bg-red-50 border-red-100' : 'hover:bg-gray-50 border-transparent hover:border-gray-100'}`}>
                              <div className="flex items-center gap-4">
                                <div className={`w-2 h-2 rounded-full ${
                                  driver.status === 'Available' ? 'bg-emerald-500' : 
                                  driver.status === 'On Road' ? 'bg-blue-500' : 
                                  driver.status === 'Call Out' ? 'bg-red-500' : 'bg-gray-300'
                                }`}></div>
                                <div className="flex-1">
                                  <p className="text-sm font-bold flex items-center gap-2">
                                    {driver.name}
                                    {(hosWarning || nearLimit) && <AlertTriangle size={14} className="text-red-500" />}
                                  </p>
                                  <p className="text-[10px] text-gray-400 uppercase font-bold">{driver.status}</p>
                                </div>
                                <div className="text-right">
                                  <p className={`text-xs font-mono font-bold ${hosWarning || nearLimit ? 'text-red-600' : ''}`}>{driver.hosRemaining}h</p>
                                  <p className="text-[10px] text-gray-400 uppercase font-bold">HOS Left</p>
                                </div>
                              </div>
                              
                              {driver.status === 'On Road' && driver.jobTimeEstimate !== undefined && (
                                <div className="mt-2 pt-2 border-t border-gray-100/50 flex justify-between items-center bg-white/50 rounded-lg p-2">
                                  <div>
                                    <p className="text-[10px] text-gray-400 uppercase font-bold">Live Telemetry</p>
                                    <p className="text-xs font-mono font-bold">Est. Job Time: {driver.jobTimeEstimate}h</p>
                                  </div>
                                  <div className="text-right">
                                    <p className="text-[10px] text-gray-400 uppercase font-bold">ETA</p>
                                    <p className="text-xs font-mono font-bold">{driver.jobEta}h</p>
                                  </div>
                                </div>
                              )}
                              {hosWarning && (
                                <p className="text-[10px] font-bold text-red-600 bg-red-100 px-2 py-1 rounded mt-1">
                                  VIOLATION RISK: Job time exceeds remaining HOS!
                                </p>
                              )}
                              {!hosWarning && nearLimit && driver.status !== 'Call Out' && driver.status !== 'Off Duty' && (
                                <p className="text-[10px] font-bold text-orange-600 bg-orange-100 px-2 py-1 rounded mt-1">
                                  WARNING: HOS nearing limit.
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'map' && (
              <motion.div 
                key="map"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="h-[600px] lg:h-[calc(100vh-160px)]"
              >
                <LiveMap stations={stations} terminals={TERMINALS} drivers={drivers} />
              </motion.div>
            )}

            {activeTab === 'crisis' && (
              <motion.div 
                key="crisis"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                      <div className="flex justify-between items-center mb-6">
                        <h3 className="font-bold text-lg">Active Incidents</h3>
                        <button className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-bold hover:bg-red-700 transition-colors">
                          Report New Incident
                        </button>
                      </div>
                      <div className="space-y-4">
                        {incidents.map(incident => (
                          <div key={incident.id} className="p-4 border border-gray-100 rounded-2xl bg-gray-50 flex gap-4">
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                              incident.severity === 'Critical' ? 'bg-red-100 text-red-600' :
                              incident.severity === 'High' ? 'bg-orange-100 text-orange-600' :
                              'bg-blue-100 text-blue-600'
                            }`}>
                              <AlertTriangle size={24} />
                            </div>
                            <div className="flex-1">
                              <div className="flex justify-between items-start mb-1">
                                <h4 className="font-bold text-base">{incident.type}</h4>
                                <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${
                                  incident.severity === 'Critical' ? 'bg-red-600 text-white' :
                                  incident.severity === 'High' ? 'bg-orange-500 text-white' :
                                  'bg-blue-500 text-white'
                                }`}>{incident.severity}</span>
                              </div>
                              <p className="text-sm text-gray-600 mb-3">{incident.description}</p>
                              <div className="flex items-center gap-4 text-[10px] text-gray-400 font-bold uppercase">
                                <span className="flex items-center gap-1"><Clock size={12} /> {new Date(incident.timestamp).toLocaleTimeString()}</span>
                                <span className="flex items-center gap-1"><User size={12} /> Reported by System</span>
                              </div>
                            </div>
                            <div className="flex flex-col gap-2">
                              <button className="p-2 hover:bg-white rounded-lg transition-colors text-gray-400 hover:text-emerald-500">
                                <CheckCircle2 size={20} />
                              </button>
                              <button className="p-2 hover:bg-white rounded-lg transition-colors text-gray-400 hover:text-red-500">
                                <XCircle size={20} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="bg-[#151619] text-white rounded-2xl p-6 shadow-xl border border-white/10">
                      <div className="flex items-center gap-2 mb-4">
                        <Zap size={20} className="text-[#FF6321]" fill="currentColor" />
                        <h3 className="font-bold text-lg">AI Crisis Triage</h3>
                      </div>
                      <div className="bg-white/5 rounded-xl p-4 min-h-[200px] flex flex-col">
                        {loadingAi ? (
                          <div className="flex-1 flex flex-col items-center justify-center gap-3">
                            <div className="w-6 h-6 border-2 border-[#FF6321] border-t-transparent rounded-full animate-spin"></div>
                            <p className="text-xs text-white/40 font-mono">Analyzing logistics data...</p>
                          </div>
                        ) : aiSuggestion ? (
                          <div className="flex-1">
                            <p className="text-sm leading-relaxed text-white/80 italic">"{aiSuggestion}"</p>
                          </div>
                        ) : (
                          <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center">
                            <p className="text-xs text-white/40">Select an incident to generate an AI-powered mitigation strategy.</p>
                            <button 
                              onClick={() => getAiHelp("Driver Emma Wilson called out for 2:00 AM shift. Need to triage critical loads.")}
                              className="w-full py-2 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-bold transition-all"
                            >
                              Analyze Emma's Call-out
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function SidebarItem({ icon, label, active, onClick, badge }: { 
  icon: React.ReactNode, 
  label: string, 
  active: boolean, 
  onClick: () => void,
  badge?: number
}) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${
        active 
        ? 'bg-[#FF6321] text-white shadow-lg shadow-orange-500/20' 
        : 'text-white/50 hover:text-white hover:bg-white/5'
      }`}
    >
      <span className={`${active ? 'text-white' : 'text-white/30 group-hover:text-white/60'}`}>{icon}</span>
      <span className="flex-1 text-left font-semibold text-sm">{label}</span>
      {badge && badge > 0 && (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${active ? 'bg-white text-[#FF6321]' : 'bg-red-500 text-white'}`}>
          {badge}
        </span>
      )}
      <ChevronRight size={14} className={`transition-transform ${active ? 'rotate-90 opacity-100' : 'opacity-0 group-hover:opacity-40'}`} />
    </button>
  );
}

function StationCard({ station, onRefill }: { station: Station; onRefill: (stationId: string, tankId: string, amount: number) => void; key?: string | number }) {
  const [showHistory, setShowHistory] = useState(false);
  const [showRefill, setShowRefill] = useState(false);
  const [selectedTank, setSelectedTank] = useState(station.tanks[0].id);
  const [refillAmount, setRefillAmount] = useState(1000);
  const [isRefilling, setIsRefilling] = useState(false);

  const handleRefillSubmit = () => {
    setIsRefilling(true);
    setTimeout(() => {
      onRefill(station.id, selectedTank, refillAmount);
      setIsRefilling(false);
      setShowRefill(false);
    }, 800);
  };

  return (
    <>
      <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex justify-between items-start mb-6">
          <div>
            <h3 className="font-bold text-lg">{station.name}</h3>
            <div className="flex items-center gap-1 text-xs text-gray-400 font-medium">
              <MapPin size={12} />
              <span>{station.location}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-1 bg-gray-50 rounded-full text-[10px] font-bold text-gray-500 uppercase">
            <Activity size={12} />
            <span>Telemetry Live</span>
          </div>
        </div>

        <div className="space-y-4">
          {station.tanks.map(tank => {
            const percentage = (tank.currentLevel / tank.capacity) * 100;
            const isCritical = tank.currentLevel <= tank.criticalLevel;
            
            return (
              <div key={tank.id} className="space-y-2">
                <div className="flex justify-between items-end">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-400">{tank.fuelType}</span>
                    <p className="text-sm font-mono font-bold">{tank.currentLevel.toLocaleString()} / {tank.capacity.toLocaleString()} gal</p>
                  </div>
                  {isCritical && (
                    <span className="text-[10px] font-black text-red-600 uppercase flex items-center gap-1 animate-pulse">
                      <AlertTriangle size={10} /> Critical Low
                    </span>
                  )}
                </div>
                <div className="h-3 bg-gray-100 rounded-full overflow-hidden border border-gray-200/50">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    className={`h-full rounded-full ${
                      isCritical ? 'bg-red-500' : 
                      tank.fuelType === 'Premium' ? 'bg-blue-500' : 
                      tank.fuelType === 'Diesel' ? 'bg-gray-600' : 'bg-orange-500'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 pt-6 border-t border-gray-100 flex justify-between items-center">
          <button 
            onClick={() => setShowHistory(true)}
            className="text-xs font-bold text-gray-400 hover:text-gray-600 transition-colors uppercase tracking-widest flex items-center gap-1"
          >
            <History size={14} /> View History
          </button>
          <button 
            onClick={() => setShowRefill(true)}
            className="px-4 py-2 bg-[#151619] text-white rounded-lg text-xs font-bold hover:bg-black transition-colors flex items-center gap-2"
          >
            <Droplets size={14} /> Schedule Refill
          </button>
        </div>
      </div>

      {/* History Modal */}
      <AnimatePresence>
        {showHistory && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <History className="text-[#FF6321]" />
                  {station.name} - History
                </h3>
                <button onClick={() => setShowHistory(false)} className="text-gray-400 hover:text-gray-600">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6">
                <div className="space-y-4">
                  {station.tanks.flatMap(t => 
                    (t.history || []).map(h => ({ ...h, fuelType: t.fuelType }))
                  )
                  .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                  .map((historyItem) => (
                    <div key={historyItem.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                          <Droplets size={14} />
                        </div>
                        <div>
                          <p className="font-bold text-sm">Refill Completed</p>
                          <p className="text-xs text-gray-500">
                            {historyItem.fuelType} • {historyItem.amount.toLocaleString()} gal
                            {historyItem.driver && ` • ${historyItem.driver}`}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-gray-900">
                          {new Date(historyItem.timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </p>
                        <p className="text-xs text-gray-500">
                          {new Date(historyItem.timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                    </div>
                  ))}
                  
                  {station.tanks.every(t => !t.history || t.history.length === 0) && (
                    <div className="text-center py-8 text-gray-400">
                      <History size={32} className="mx-auto mb-2 opacity-50" />
                      <p className="text-sm font-medium">No refill history available.</p>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Refill Modal */}
      <AnimatePresence>
        {showRefill && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden"
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-gray-50">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Droplets className="text-[#FF6321]" />
                  Schedule Refill
                </h3>
                <button onClick={() => setShowRefill(false)} className="text-gray-400 hover:text-gray-600">
                  <X size={20} />
                </button>
              </div>
              <div className="p-6 space-y-6">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Select Tank</label>
                  <select 
                    value={selectedTank}
                    onChange={(e) => setSelectedTank(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white font-medium focus:ring-2 focus:ring-[#FF6321] focus:border-transparent outline-none"
                  >
                    {station.tanks.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.fuelType} (Current: {t.currentLevel.toLocaleString()} / {t.capacity.toLocaleString()} gal)
                      </option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Refill Amount (Gallons)</label>
                  <input 
                    type="number" 
                    value={refillAmount}
                    onChange={(e) => setRefillAmount(Number(e.target.value))}
                    min={100}
                    step={100}
                    className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white font-mono font-bold focus:ring-2 focus:ring-[#FF6321] focus:border-transparent outline-none"
                  />
                </div>

                <button 
                  onClick={handleRefillSubmit}
                  disabled={isRefilling}
                  className="w-full py-3 bg-[#FF6321] text-white rounded-xl font-bold hover:bg-[#e5581c] transition-colors flex items-center justify-center gap-2 disabled:opacity-70"
                >
                  {isRefilling ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Processing...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={18} /> Confirm Refill
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
