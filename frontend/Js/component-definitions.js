export const LED_COLOR_MAP = {
  red: '#ef4444',
  green: '#22c55e',
  blue: '#3b82f6'
};

export const WIRE_COLORS = [
  '#ef4444', '#0f172a', '#eab308', '#22c55e',
  '#3b82f6', '#f97316', '#a855f7', '#06b6d4'
];

export const RESISTOR_BAND_COLORS = [
  '#0f172a', '#78350f', '#dc2626', '#ea580c', '#eab308',
  '#16a34a', '#2563eb', '#7c3aed', '#64748b', '#f8fafc'
];

export const COMPONENT_DEFS = {
  led: {
    category: 'led',
    name: 'LED',
    width: 40,
    height: 58,
    pins: [
      { id: 'ANODE', label: 'ANODE (+)', x: 14, y: 56, side: 'bottom', capabilities: ['digital', 'pwm'], notes: 'Positive leg (longer lead).' },
      { id: 'CATHODE', label: 'CATHODE (-)', x: 27, y: 56, side: 'bottom', capabilities: ['gnd'], notes: 'Negative leg (shorter lead).' }
    ]
  },
  dht11: {
    category: 'sensor',
    name: 'DHT11 Temperature & Humidity Sensor',
    model: 'DHT11 Module (3-pin)',
    sensorType: 'DHT11',
    voltage: '3.3V – 5V',
    measurements: 'Temperature (°C), Relative Humidity (%)',
    width: 72,
    height: 100,
    bodyColor: '#3b82f6',
    pins: [
      { id: 'VCC', label: 'VCC', x: 18, y: 92, side: 'bottom', capabilities: ['power_5v', 'power_3v3'] },
      { id: 'DATA', label: 'DATA', x: 36, y: 92, side: 'bottom', capabilities: ['digital'] },
      { id: 'GND', label: 'GND', x: 54, y: 92, side: 'bottom', capabilities: ['gnd'] }
    ]
  },
  'soil-moisture': {
    category: 'sensor',
    name: 'Soil Moisture Sensor',
    model: 'Capacitive Soil Moisture Sensor',
    sensorType: 'Capacitive soil moisture',
    voltage: '3.3V – 5V',
    measurements: 'Relative soil moisture (analog)',
    width: 64,
    height: 160,
    bodyColor: '#166534',
    pins: [
      { id: 'VCC', label: 'VCC', x: 16, y: 14, side: 'top', capabilities: ['power_5v', 'power_3v3'] },
      { id: 'GND', label: 'GND', x: 32, y: 14, side: 'top', capabilities: ['gnd'] },
      { id: 'AOUT', label: 'AOUT', x: 48, y: 14, side: 'top', capabilities: ['analog'] }
    ]
  },
  'hc-sr04': {
    category: 'sensor',
    name: 'HC-SR04 Ultrasonic Sensor',
    model: 'HC-SR04',
    sensorType: 'Ultrasonic distance',
    voltage: '5V',
    measurements: 'Distance (cm)',
    width: 96,
    height: 72,
    bodyColor: '#1d4ed8',
    pins: [
      { id: 'VCC', label: 'VCC', x: 18, y: 64, side: 'bottom', capabilities: ['power_5v'] },
      { id: 'TRIG', label: 'TRIG', x: 38, y: 64, side: 'bottom', capabilities: ['digital'] },
      { id: 'ECHO', label: 'ECHO', x: 58, y: 64, side: 'bottom', capabilities: ['digital'] },
      { id: 'GND', label: 'GND', x: 78, y: 64, side: 'bottom', capabilities: ['gnd'] }
    ]
  },
  ldr: {
    category: 'sensor',
    name: 'LDR (Photoresistor)',
    model: 'GL55xx-style LDR',
    sensorType: 'Light dependent resistor',
    voltage: 'Passive (use with divider)',
    measurements: 'Light intensity (resistance)',
    width: 48,
    height: 64,
    bodyColor: '#fef3c7',
    pins: [
      { id: 'A', label: 'A', x: 16, y: 58, side: 'bottom', capabilities: ['analog'] },
      { id: 'B', label: 'B', x: 32, y: 58, side: 'bottom', capabilities: ['analog'] }
    ]
  },
  'hc-sr501': {
    category: 'sensor',
    name: 'HC-SR501 PIR Motion Sensor',
    model: 'HC-SR501',
    sensorType: 'PIR motion',
    voltage: '5V',
    measurements: 'Motion detection (digital)',
    width: 72,
    height: 88,
    bodyColor: '#e2e8f0',
    pins: [
      { id: 'VCC', label: 'VCC', x: 18, y: 80, side: 'bottom', capabilities: ['power_5v'] },
      { id: 'OUT', label: 'OUT', x: 36, y: 80, side: 'bottom', capabilities: ['digital'] },
      { id: 'GND', label: 'GND', x: 54, y: 80, side: 'bottom', capabilities: ['gnd'] }
    ]
  },
  'ir-obstacle': {
    category: 'sensor',
    name: 'IR Obstacle Avoidance Sensor',
    model: 'IR obstacle module (3-pin)',
    sensorType: 'Infrared proximity',
    voltage: '3.3V – 5V',
    measurements: 'Obstacle detection (digital)',
    width: 72,
    height: 56,
    bodyColor: '#0f172a',
    pins: [
      { id: 'VCC', label: 'VCC', x: 16, y: 48, side: 'bottom', capabilities: ['power_5v', 'power_3v3'] },
      { id: 'GND', label: 'GND', x: 36, y: 48, side: 'bottom', capabilities: ['gnd'] },
      { id: 'OUT', label: 'OUT', x: 56, y: 48, side: 'bottom', capabilities: ['digital'] }
    ]
  },
  bmp280: {
    category: 'sensor',
    name: 'BMP280 Pressure Sensor',
    model: 'BMP280 breakout',
    sensorType: 'Barometric pressure + temperature',
    voltage: '3.3V',
    measurements: 'Atmospheric pressure and temperature',
    width: 64,
    height: 48,
    bodyColor: '#1e293b',
    pins: [
      { id: 'VCC', label: 'VCC', x: 10, y: 40, side: 'bottom', capabilities: ['power_3v3'] },
      { id: 'GND', label: 'GND', x: 24, y: 40, side: 'bottom', capabilities: ['gnd'] },
      { id: 'SCL', label: 'SCL', x: 38, y: 40, side: 'bottom', capabilities: ['i2c_scl', 'digital'] },
      { id: 'SDA', label: 'SDA', x: 52, y: 40, side: 'bottom', capabilities: ['i2c_sda', 'digital'] }
    ]
  },
  'arduino-uno': {
    category: 'board',
    name: 'Arduino Uno R3',
    model: 'Arduino Uno R3',
    mcu: 'ATmega328P',
    voltage: '5V',
    width: 300,
    height: 200,
    bodyColor: '#00979d',
    pins: [
      { id: 'D0', label: 'D0/RX', x: 40, y: 14, side: 'top', capabilities: ['digital', 'uart_rx'] },
      { id: 'D1', label: 'D1/TX', x: 56, y: 14, side: 'top', capabilities: ['digital', 'uart_tx'] },
      { id: 'D2', label: 'D2', x: 72, y: 14, side: 'top', capabilities: ['digital'] },
      { id: 'D3', label: 'D3~', x: 88, y: 14, side: 'top', capabilities: ['digital', 'pwm'] },
      { id: 'D4', label: 'D4', x: 104, y: 14, side: 'top', capabilities: ['digital'] },
      { id: 'D5', label: 'D5~', x: 120, y: 14, side: 'top', capabilities: ['digital', 'pwm'] },
      { id: 'D6', label: 'D6~', x: 136, y: 14, side: 'top', capabilities: ['digital', 'pwm'] },
      { id: 'D7', label: 'D7', x: 152, y: 14, side: 'top', capabilities: ['digital'] },
      { id: 'D8', label: 'D8', x: 180, y: 14, side: 'top', capabilities: ['digital'] },
      { id: 'D9', label: 'D9~', x: 196, y: 14, side: 'top', capabilities: ['digital', 'pwm'] },
      { id: 'D10', label: 'D10~', x: 212, y: 14, side: 'top', capabilities: ['digital', 'pwm', 'spi_ss'] },
      { id: 'D11', label: 'D11~', x: 228, y: 14, side: 'top', capabilities: ['digital', 'pwm', 'spi_mosi'] },
      { id: 'D12', label: 'D12', x: 244, y: 14, side: 'top', capabilities: ['digital', 'spi_miso'] },
      { id: 'D13', label: 'D13', x: 260, y: 14, side: 'top', capabilities: ['digital', 'spi_sck'] },
      { id: 'AREF', label: 'AREF', x: 280, y: 14, side: 'top', capabilities: ['aref'] },
      { id: 'IOREF', label: 'IOREF', x: 40, y: 186, side: 'bottom', capabilities: ['power_5v'] },
      { id: 'RESET', label: 'RESET', x: 56, y: 186, side: 'bottom', capabilities: ['reset'] },
      { id: '3V3', label: '3.3V', x: 72, y: 186, side: 'bottom', capabilities: ['power_3v3'] },
      { id: '5V', label: '5V', x: 88, y: 186, side: 'bottom', capabilities: ['power_5v'] },
      { id: 'GND1', label: 'GND', x: 104, y: 186, side: 'bottom', capabilities: ['gnd'] },
      { id: 'GND2', label: 'GND', x: 120, y: 186, side: 'bottom', capabilities: ['gnd'] },
      { id: 'VIN', label: 'VIN', x: 136, y: 186, side: 'bottom', capabilities: ['vin'] },
      { id: 'A0', label: 'A0', x: 180, y: 186, side: 'bottom', capabilities: ['analog', 'digital'] },
      { id: 'A1', label: 'A1', x: 196, y: 186, side: 'bottom', capabilities: ['analog', 'digital'] },
      { id: 'A2', label: 'A2', x: 212, y: 186, side: 'bottom', capabilities: ['analog', 'digital'] },
      { id: 'A3', label: 'A3', x: 228, y: 186, side: 'bottom', capabilities: ['analog', 'digital'] },
      { id: 'A4', label: 'A4', x: 244, y: 186, side: 'bottom', capabilities: ['analog', 'digital', 'i2c_sda'] },
      { id: 'A5', label: 'A5', x: 260, y: 186, side: 'bottom', capabilities: ['analog', 'digital', 'i2c_scl'] }
    ]
  },
  'esp32-devkit': {
    category: 'board',
    name: 'ESP32 DevKit V1',
    model: 'ESP32 DevKit V1 (30-pin)',
    mcu: 'ESP32 (dual-core LX6)',
    voltage: '3.3V',
    width: 200,
    height: 340,
    bodyColor: '#1e293b',
    pins: [
      { id: '3V3', label: '3V3', x: 10, y: 24, side: 'left', capabilities: ['power_3v3'] },
      { id: 'EN', label: 'EN', x: 10, y: 44, side: 'left', capabilities: ['en'] },
      { id: 'SVP', label: 'VP/36', x: 10, y: 64, side: 'left', capabilities: ['analog', 'input_only'] },
      { id: 'SVN', label: 'VN/39', x: 10, y: 84, side: 'left', capabilities: ['analog', 'input_only'] },
      { id: 'IO34', label: 'IO34', x: 10, y: 104, side: 'left', capabilities: ['analog', 'input_only'] },
      { id: 'IO35', label: 'IO35', x: 10, y: 124, side: 'left', capabilities: ['analog', 'input_only'] },
      { id: 'IO32', label: 'IO32', x: 10, y: 144, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm'] },
      { id: 'IO33', label: 'IO33', x: 10, y: 164, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm'] },
      { id: 'IO25', label: 'IO25', x: 10, y: 184, side: 'left', capabilities: ['digital', 'analog', 'pwm'] },
      { id: 'IO26', label: 'IO26', x: 10, y: 204, side: 'left', capabilities: ['digital', 'analog', 'pwm'] },
      { id: 'IO27', label: 'IO27', x: 10, y: 224, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm'] },
      { id: 'IO14', label: 'IO14', x: 10, y: 244, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm', 'spi_sck'] },
      { id: 'IO12', label: 'IO12', x: 10, y: 264, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm', 'spi_miso', 'strapping'] },
      { id: 'GND_L', label: 'GND', x: 10, y: 284, side: 'left', capabilities: ['gnd'] },
      { id: 'IO13', label: 'IO13', x: 10, y: 304, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm', 'spi_mosi'] },
      { id: 'VIN', label: 'VIN', x: 190, y: 24, side: 'right', capabilities: ['vin'] },
      { id: 'GND_R1', label: 'GND', x: 190, y: 44, side: 'right', capabilities: ['gnd'] },
      { id: 'IO23', label: 'IO23', x: 190, y: 64, side: 'right', capabilities: ['digital', 'pwm', 'spi_mosi'] },
      { id: 'IO22', label: 'IO22', x: 190, y: 84, side: 'right', capabilities: ['digital', 'pwm', 'i2c_scl'] },
      { id: 'TX0', label: 'TX0/1', x: 190, y: 104, side: 'right', capabilities: ['digital', 'uart_tx'] },
      { id: 'RX0', label: 'RX0/3', x: 190, y: 124, side: 'right', capabilities: ['digital', 'uart_rx'] },
      { id: 'IO21', label: 'IO21', x: 190, y: 144, side: 'right', capabilities: ['digital', 'pwm', 'i2c_sda'] },
      { id: 'GND_R2', label: 'GND', x: 190, y: 164, side: 'right', capabilities: ['gnd'] },
      { id: 'IO19', label: 'IO19', x: 190, y: 184, side: 'right', capabilities: ['digital', 'pwm', 'spi_miso'] },
      { id: 'IO18', label: 'IO18', x: 190, y: 204, side: 'right', capabilities: ['digital', 'pwm', 'spi_sck'] },
      { id: 'IO5', label: 'IO5', x: 190, y: 224, side: 'right', capabilities: ['digital', 'pwm', 'spi_ss', 'strapping'] },
      { id: 'IO17', label: 'IO17', x: 190, y: 244, side: 'right', capabilities: ['digital', 'pwm', 'uart_tx'] },
      { id: 'IO16', label: 'IO16', x: 190, y: 264, side: 'right', capabilities: ['digital', 'pwm', 'uart_rx'] },
      { id: 'IO4', label: 'IO4', x: 190, y: 284, side: 'right', capabilities: ['digital', 'analog', 'touch', 'pwm'] },
      { id: 'IO0', label: 'IO0', x: 190, y: 304, side: 'right', capabilities: ['digital', 'analog', 'touch', 'pwm', 'strapping'] }
    ]
  },
  resistor: {
    category: 'passive',
    name: 'Resistor',
    model: 'Axial Resistor (2-pin)',
    defaultResistance: 220,
    width: 116,
    height: 36,
    pins: [
      { id: 'PIN_A', label: 'PIN_A', x: 6, y: 18, side: 'left', capabilities: ['passive', 'digital', 'analog', 'pwm', 'power_5v', 'power_3v3', 'gnd'] },
      { id: 'PIN_B', label: 'PIN_B', x: 110, y: 18, side: 'right', capabilities: ['passive', 'digital', 'analog', 'pwm', 'power_5v', 'power_3v3', 'gnd'] }
    ]
  }
};
