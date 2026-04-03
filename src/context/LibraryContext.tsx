import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';

export interface ComponentDefinition {
  type: string;
  label: string;
  iconName: string; 
  color: string;
  pinsLeft?: string[];
  pinsRight?: string[];
  pinsTop?: string[];
  pinsBottom?: string[];
  imageUrl?: string;
  imageFilter?: string;
  imageFlip?: string;
}

export interface ComponentCategory {
  id: string;
  label: string;
  iconName: string;
  items: ComponentDefinition[];
}

interface LibraryContextType {
  categories: ComponentCategory[];
  addCategory: (category: ComponentCategory) => void;
  addComponentToCategory: (categoryId: string, component: ComponentDefinition) => void;
  removeComponentFromCategory: (categoryId: string, type: string) => void;
  getComponentDefinition: (type: string) => ComponentDefinition | undefined;
}

export const INITIAL_CATEGORIES: ComponentCategory[] = [
  {
    id: 'user',
    label: 'User Library',
    iconName: 'User',
    items: []
  },
  {
    id: 'mcu',
    label: 'MCU Library',
    iconName: 'Cpu',
    items: [
      { type: 'esp32', label: 'ESP32 Module', iconName: 'Cpu', color: 'text-zinc-700' },
      { type: 'esp32s3', label: 'ESP32-S3-WROOM-1 (44 Pin)', iconName: 'Cpu', color: 'text-blue-700' },
      {
        type: 'esp32s3cam',
        label: 'ESP32-S3-CAM',
        iconName: 'Cpu',
        color: 'text-emerald-700',
        pinsLeft: ['3V3', 'RST', 'IO4', 'IO5', 'IO6', 'IO7', 'IO15', 'IO16', 'IO17', 'IO18', 'IO8', 'IO3', 'IO46', 'IO9', 'IO10', 'IO11', 'IO12', 'IO13', 'IO14', '5V'],
        pinsRight: ['TX', 'RX', 'IO1', 'IO2', 'IO42', 'IO41', 'IO40', 'IO39', 'IO38', 'IO37', 'IO36', 'IO35', 'IO0', 'IO45', 'IO48', 'IO47', 'IO21', 'IO20', 'IO19', 'GND']
      },
    ]
  },
  {
    id: 'core',
    label: 'Core Library',
    iconName: 'LayoutGrid',
    items: [
      { type: 'vcc', label: 'VCC (Power)', iconName: 'Plus', color: 'text-red-600' },
      { type: 'gnd', label: 'GND (Ground)', iconName: 'Minus', color: 'text-zinc-800' },
      { type: 'resistor', label: 'Resistor', iconName: 'Zap', color: 'text-orange-600' },
      { type: 'led', label: 'LED', iconName: 'CircleDashed', color: 'text-red-500' },
      { type: 'capacitor', label: 'Capacitor', iconName: 'CircleDashed', color: 'text-yellow-600' },
      { type: 'inductor', label: 'Inductor', iconName: 'Zap', color: 'text-purple-600' },
      { type: 'switch', label: 'Switch', iconName: 'ToggleRight', color: 'text-zinc-700' },
      { type: 'switch_led', label: 'Switch with LED', iconName: 'Lightbulb', color: 'text-amber-500' },
    ]
  },
  {
    id: 'drive',
    label: 'Drive Library',
    iconName: 'Zap',
    items: [
      { 
        type: 'l298n', 
        label: 'L298N Motor Driver', 
        iconName: 'Zap', 
        color: 'text-red-700',
        pinsLeft: ['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'],
        pinsRight: ['OUT1', 'OUT2', 'OUT3', 'OUT4'],
        pinsBottom: ['VCC', 'GND', '5V']
      },
      {
        type: 'n20_motor',
        label: 'N20 Encoder Gear Motor',
        iconName: 'Zap',
        color: 'text-zinc-600',
        pinsLeft: [
          'Motor +',
          'VCC (Encoder +)',
          'C2 (Encoder CH 2)',
          'C1 (Encoder CH 1)',
          'GND (Encoder -)',
          'Motor -'
        ]
      },
      {
        type: 'tb6612',
        label: 'TB6612 Motor Driver',
        iconName: 'Zap',
        color: 'text-red-700',
        pinsLeft: ['VM', 'VCC', 'GND', 'PWMA', 'AIN2', 'AIN1', 'STBY'],
        pinsRight: ['AO1', 'AO2', 'BO1', 'BO2', 'PWMB', 'BIN2', 'BIN1']
      },
      { 
        type: 'a4988', 
        label: 'A4988 Stepper Driver', 
        iconName: 'Zap', 
        color: 'text-green-700',
        pinsLeft: ['ENABLE', 'MS1', 'MS2', 'MS3', 'RESET', 'SLEEP', 'STEP', 'DIR'],
        pinsRight: ['VMOT', 'GND', '2B', '2A', '1A', '1B', 'VDD', 'GND']
      },
      { 
        type: 'servo', 
        label: 'SG90 Servo Header', 
        iconName: 'Zap', 
        color: 'text-orange-500',
        pinsLeft: ['PWM', 'VCC', 'GND']
      }
    ]
  },
  {
    id: 'power',
    label: 'Power Library',
    iconName: 'Zap',
    items: [
      {
        type: 'lm2596',
        label: 'LM2596 DC Converter',
        iconName: 'Zap',
        color: 'text-blue-600',
        pinsLeft: ['IN+', 'IN-'],
        pinsRight: ['OUT+', 'OUT-']
      }
    ]
  },
  {
    id: 'sensor',
    label: 'Sensor Library',
    iconName: 'Eye',
    items: [
      {
        type: 'vl53l5cx',
        label: 'VL53L5CX ToF Sensor',
        iconName: 'Eye',
        color: 'text-emerald-700',
        pinsLeft: ['VIN', 'GND', 'SCL', 'SDA', 'INT', 'LPn']
      },
      {
        type: 'mpu9250',
        label: 'MPU-9250 9-Axis Sensor (GY-9250)',
        iconName: 'Compass',
        color: 'text-indigo-700',
        pinsLeft: ['VCC', 'GND', 'SCL', 'SDA', 'EDA', 'ECL', 'ADO', 'INT', 'NCS', 'FSYNC']
      }
    ]
  },
  {
    id: 'output',
    label: 'Output Library',
    iconName: 'Zap',
    items: [
      { 
        type: 'rgb_led', 
        label: 'RGB LED (Common Anode/Cathode)', 
        iconName: 'CircleDashed', 
        color: 'text-pink-600' 
      }
    ]
  }
];

const LibraryContext = createContext<LibraryContextType | undefined>(undefined);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<ComponentCategory[]>(() => {
    const saved = localStorage.getItem('SCHESIO_LIBRARY');
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as ComponentCategory[];
        // Merge strategy: Always use hardcoded MCU/Core items but keep saved User items and custom categories
        return INITIAL_CATEGORIES.map(initialCat => {
          const savedCat = parsed.find(c => c.id === initialCat.id);
          if (savedCat) {
            // For build-in categories, we merge the items (prioritize built-in, but keep user additions)
            if (initialCat.id === 'mcu' || initialCat.id === 'core' || initialCat.id === 'drive' || initialCat.id === 'power' || initialCat.id === 'sensor' || initialCat.id === 'output') return initialCat;
            return savedCat;
          }
          return initialCat;
        }).concat(parsed.filter(p => !INITIAL_CATEGORIES.some(i => i.id === p.id)));
      } catch (e) {
        console.error("Failed to load library", e);
        return INITIAL_CATEGORIES;
      }
    }
    return INITIAL_CATEGORIES;
  });

  useEffect(() => {
    try {
      localStorage.setItem('SCHESIO_LIBRARY', JSON.stringify(categories));
    } catch (e) {
      console.error("Failed to save library state", e);
      if (e instanceof Error && e.name === 'QuotaExceededError') {
        alert("브라우저 저장 공간이 가득 찼습니다! 너무 큰 이미지를 여러 개 추가하신 것 같습니다. 일부 커스텀 부품을 삭제하시거나 작은 이미지를 사용해 주세요.");
      }
    }
  }, [categories]);

  const addCategory = (cat: ComponentCategory) => {
    setCategories(prev => [...prev, cat]);
  };

  const addComponentToCategory = (categoryId: string, comp: ComponentDefinition) => {
    setCategories(prev => 
      prev.map(cat => 
        cat.id === categoryId 
          ? { ...cat, items: [...cat.items, comp] }
          : cat
      )
    );
  };

  const removeComponentFromCategory = (categoryId: string, type: string) => {
    setCategories(prev => 
      prev.map(cat => 
        cat.id === categoryId 
          ? { ...cat, items: cat.items.filter(i => i.type !== type) }
          : cat
      )
    );
  };

  const getComponentDefinition = (type: string) => {
    for (const cat of categories) {
      const found = cat.items.find(i => i.type === type);
      if (found) return found;
    }
    return undefined;
  };

  return (
    <LibraryContext.Provider value={{ categories, addCategory, addComponentToCategory, removeComponentFromCategory, getComponentDefinition }}>
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const context = useContext(LibraryContext);
  if (!context) throw new Error("useLibrary must be used within LibraryProvider");
  return context;
}
