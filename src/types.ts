export interface Station {
  id: string;
  name: string;
  location: string;
  lat: number;
  lng: number;
  tanks: Tank[];
}

export interface Tank {
  id: string;
  fuelType: 'Regular' | 'Premium' | 'Diesel';
  capacity: number;
  currentLevel: number;
  criticalLevel: number;
  history?: RefillHistory[];
}

export interface RefillHistory {
  id: string;
  amount: number;
  timestamp: string;
  driver?: string;
}

export interface Terminal {
  id: string;
  name: string;
  distance: number;
  pricePerGallon: number;
  allocationRemaining: number;
  lat: number;
  lng: number;
}

export interface Driver {
  id: string;
  name: string;
  status: 'Available' | 'On Road' | 'Off Duty' | 'Call Out';
  hosRemaining: number; // in hours
  lat?: number;
  lng?: number;
  jobEta?: number; // Estimated time of arrival in hours
  jobTimeEstimate?: number; // Telemetry mock: estimated time to complete job in hours
}

export interface Incident {
  id: string;
  type: 'Breakdown' | 'Accident' | 'Terminal Malfunction' | 'Call Out';
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  description: string;
  timestamp: string;
  status: 'Open' | 'Resolved';
}
