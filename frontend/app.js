/**
 * Virtual IoT Lab
 * Components, breadboard, boards (Arduino/ESP32), free rotation,
 * wires with pin attachment, dragging and history.
 */

(() => {
  'use strict';

  // ==================== DOM ====================

  const $ = selector => document.querySelector(selector);

  const canvasContainer = $('#canvas-container');
  const canvas = $('#canvas');
  const breadboardHost = $('#breadboard-host');
  const componentsLayer = $('#components-layer');
  const propertiesContent = $('#properties-content');

  let wiresLayer = $('#wires-layer');

  if (wiresLayer && wiresLayer.tagName.toLowerCase() !== 'svg') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'wires-layer';
    svg.classList.add('wires-layer');
    wiresLayer.replaceWith(svg);
    wiresLayer = svg;
  }

  Object.assign(wiresLayer.style, {
    position: 'absolute',
    inset: '0',
    width: '100%',
    height: '100%',
    overflow: 'visible',
    pointerEvents: 'none',
    zIndex: '5'
  });

  // ==================== COMPONENT DEFINITIONS ====================
  // Reusable hardware models. New boards = new definition only.

  const LED_COLOR_MAP = {
    red: '#ef4444',
    green: '#22c55e',
    blue: '#3b82f6'
  };

  /**
   * Pin capability tags used across boards:
   * digital, pwm, analog, uart_rx, uart_tx, spi_mosi, spi_miso, spi_sck, spi_ss,
   * i2c_sda, i2c_scl, power_5v, power_3v3, gnd, vin, reset, aref, en,
   * input_only, touch, strapping, flash_reserved
   */
  const COMPONENT_DEFS = {
    led: {
      category: 'led',
      name: 'LED',
      width: 40,
      height: 58
    },

    /**
     * DHT11 — common 3-pin blue module (VCC, DATA, GND).
     * Visual only; no sensor readings or electrical simulation.
     */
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
        {
          id: 'VCC',
          label: 'VCC',
          x: 18,
          y: 92,
          side: 'bottom',
          capabilities: ['power_5v', 'power_3v3'],
          notes: 'Supply 3.3V–5V DC.'
        },
        {
          id: 'DATA',
          label: 'DATA',
          x: 36,
          y: 92,
          side: 'bottom',
          capabilities: ['digital'],
          notes: 'Single-wire digital data. Often needs a pull-up resistor on real hardware.'
        },
        {
          id: 'GND',
          label: 'GND',
          x: 54,
          y: 92,
          side: 'bottom',
          capabilities: ['gnd'],
          notes: 'Ground.'
        }
      ]
    },

    /**
     * Capacitive soil moisture sensor — 3-pin module (VCC, GND, AOUT).
     * Visual only; no moisture simulation.
     */
    'soil-moisture': {
      category: 'sensor',
      name: 'Soil Moisture Sensor',
      model: 'Capacitive Soil Moisture Sensor',
      sensorType: 'Capacitive soil moisture',
      voltage: '3.3V – 5V',
      measurements: 'Relative soil moisture (analog)',
      output: 'Analog',
      width: 64,
      height: 160,
      bodyColor: '#166534',
      pins: [
        {
          id: 'VCC',
          label: 'VCC',
          x: 16,
          y: 14,
          side: 'top',
          capabilities: ['power_5v', 'power_3v3'],
          notes: 'Supply 3.3V–5V DC.'
        },
        {
          id: 'GND',
          label: 'GND',
          x: 32,
          y: 14,
          side: 'top',
          capabilities: ['gnd'],
          notes: 'Ground.'
        },
        {
          id: 'AOUT',
          label: 'AOUT',
          x: 48,
          y: 14,
          side: 'top',
          capabilities: ['analog'],
          notes: 'Analog output. Higher voltage typically means drier soil (module-dependent).'
        }
      ]
    },

    /**
     * HC-SR04 ultrasonic distance module — 4-pin (VCC, TRIG, ECHO, GND).
     * Common blue PCB with dual transducers. 5V.
     */
    'hc-sr04': {
      category: 'sensor',
      name: 'HC-SR04 Ultrasonic Sensor',
      model: 'HC-SR04',
      sensorType: 'Ultrasonic distance',
      voltage: '5V',
      measurements: 'Distance (cm)',
      output: 'Digital pulse (ECHO)',
      width: 96,
      height: 72,
      bodyColor: '#1d4ed8',
      pins: [
        { id: 'VCC',  label: 'VCC',  x: 18, y: 64, side: 'bottom', capabilities: ['power_5v'], notes: '5V supply (typical).' },
        { id: 'TRIG', label: 'TRIG', x: 38, y: 64, side: 'bottom', capabilities: ['digital'], notes: 'Trigger input (10µs pulse starts ranging).' },
        { id: 'ECHO', label: 'ECHO', x: 58, y: 64, side: 'bottom', capabilities: ['digital'], notes: 'Echo output pulse width proportional to distance.' },
        { id: 'GND',  label: 'GND',  x: 78, y: 64, side: 'bottom', capabilities: ['gnd'], notes: 'Ground.' }
      ]
    },

    /**
     * LDR — bare 2-terminal photoresistor (GL55xx style).
     * Not a breakout module; two legs only.
     */
    ldr: {
      category: 'sensor',
      name: 'LDR (Photoresistor)',
      model: 'GL55xx-style LDR',
      sensorType: 'Light dependent resistor',
      voltage: 'Passive (use with divider)',
      measurements: 'Light intensity (resistance)',
      output: 'Resistance (analog via divider)',
      width: 48,
      height: 64,
      bodyColor: '#fef3c7',
      pins: [
        { id: 'A', label: 'A', x: 16, y: 58, side: 'bottom', capabilities: ['analog'], notes: 'Terminal A. Passive device — use a voltage divider for MCU analog input.' },
        { id: 'B', label: 'B', x: 32, y: 58, side: 'bottom', capabilities: ['analog'], notes: 'Terminal B.' }
      ]
    },

    /**
     * HC-SR501 PIR motion sensor — 3-pin module with Fresnel lens.
     */
    'hc-sr501': {
      category: 'sensor',
      name: 'HC-SR501 PIR Motion Sensor',
      model: 'HC-SR501',
      sensorType: 'PIR motion',
      voltage: '5V',
      measurements: 'Motion detection (digital)',
      output: 'Digital HIGH/LOW',
      width: 72,
      height: 88,
      bodyColor: '#e2e8f0',
      pins: [
        { id: 'VCC', label: 'VCC', x: 18, y: 80, side: 'bottom', capabilities: ['power_5v'], notes: 'Typically 5V (4.5–12V module range on many boards).' },
        { id: 'OUT', label: 'OUT', x: 36, y: 80, side: 'bottom', capabilities: ['digital'], notes: 'Digital motion output.' },
        { id: 'GND', label: 'GND', x: 54, y: 80, side: 'bottom', capabilities: ['gnd'], notes: 'Ground.' }
      ]
    },

    /**
     * IR obstacle avoidance module — 3-pin (VCC, GND, OUT).
     * Common KY-032 / similar style with IR LED + photodiode.
     */
    'ir-obstacle': {
      category: 'sensor',
      name: 'IR Obstacle Avoidance Sensor',
      model: 'IR obstacle module (3-pin)',
      sensorType: 'Infrared proximity',
      voltage: '3.3V – 5V',
      measurements: 'Obstacle detection (digital)',
      output: 'Digital OUT',
      width: 72,
      height: 56,
      bodyColor: '#0f172a',
      pins: [
        { id: 'VCC', label: 'VCC', x: 16, y: 48, side: 'bottom', capabilities: ['power_5v', 'power_3v3'], notes: '3.3V–5V supply.' },
        { id: 'GND', label: 'GND', x: 36, y: 48, side: 'bottom', capabilities: ['gnd'], notes: 'Ground.' },
        { id: 'OUT', label: 'OUT', x: 56, y: 48, side: 'bottom', capabilities: ['digital'], notes: 'Digital obstacle output (polarity module-dependent).' }
      ]
    },

    /**
     * BMP280 breakout — I2C 4-pin (VCC, GND, SCL, SDA).
     * Many modules are 3.3V logic; some boards have regulators.
     */
    bmp280: {
      category: 'sensor',
      name: 'BMP280 Pressure Sensor',
      model: 'BMP280 breakout',
      sensorType: 'Barometric pressure + temperature',
      voltage: '3.3V',
      measurements: 'Atmospheric pressure and temperature',
      output: 'I2C (SCL/SDA)',
      width: 64,
      height: 48,
      bodyColor: '#1e293b',
      pins: [
        { id: 'VCC', label: 'VCC', x: 10,  y: 40, side: 'bottom', capabilities: ['power_3v3'], notes: 'Typically 3.3V. Confirm your breakout accepts 5V before wiring.' },
        { id: 'GND', label: 'GND', x: 24,  y: 40, side: 'bottom', capabilities: ['gnd'], notes: 'Ground.' },
        { id: 'SCL', label: 'SCL', x: 38,  y: 40, side: 'bottom', capabilities: ['i2c_scl', 'digital'], notes: 'I2C clock.' },
        { id: 'SDA', label: 'SDA', x: 52,  y: 40, side: 'bottom', capabilities: ['i2c_sda', 'digital'], notes: 'I2C data.' }
      ]
    },


    /**
     * Arduino Uno R3 — physical header layout (USB / DC jack on the left).
     * Digital header along the top edge (D0 near USB → D13 toward the right).
     * Power header bottom-left; analog header bottom-right.
     * Unique pin IDs only; no duplicates.
     */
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
        // Digital header TOP — two physical blocks with gap between D7 and D8
        // D0 near USB (left) → D13 toward right (matches common USB-left orientation)
        { id: 'D0',  label: 'D0/RX', x: 40,  y: 14, side: 'top', capabilities: ['digital', 'uart_rx'], notes: 'UART0 RX (Serial). Shared with USB-serial adapter.' },
        { id: 'D1',  label: 'D1/TX', x: 56,  y: 14, side: 'top', capabilities: ['digital', 'uart_tx'], notes: 'UART0 TX (Serial). Shared with USB-serial adapter.' },
        { id: 'D2',  label: 'D2',    x: 72,  y: 14, side: 'top', capabilities: ['digital'], notes: 'External interrupt INT0.' },
        { id: 'D3',  label: 'D3~',   x: 88,  y: 14, side: 'top', capabilities: ['digital', 'pwm'], notes: 'PWM. External interrupt INT1.' },
        { id: 'D4',  label: 'D4',    x: 104, y: 14, side: 'top', capabilities: ['digital'] },
        { id: 'D5',  label: 'D5~',   x: 120, y: 14, side: 'top', capabilities: ['digital', 'pwm'], notes: 'PWM.' },
        { id: 'D6',  label: 'D6~',   x: 136, y: 14, side: 'top', capabilities: ['digital', 'pwm'], notes: 'PWM.' },
        { id: 'D7',  label: 'D7',    x: 152, y: 14, side: 'top', capabilities: ['digital'] },
        // physical gap between the two digital headers
        { id: 'D8',  label: 'D8',    x: 180, y: 14, side: 'top', capabilities: ['digital'] },
        { id: 'D9',  label: 'D9~',   x: 196, y: 14, side: 'top', capabilities: ['digital', 'pwm'], notes: 'PWM.' },
        { id: 'D10', label: 'D10~',  x: 212, y: 14, side: 'top', capabilities: ['digital', 'pwm', 'spi_ss'], notes: 'PWM. SPI SS.' },
        { id: 'D11', label: 'D11~',  x: 228, y: 14, side: 'top', capabilities: ['digital', 'pwm', 'spi_mosi'], notes: 'PWM. SPI MOSI.' },
        { id: 'D12', label: 'D12',   x: 244, y: 14, side: 'top', capabilities: ['digital', 'spi_miso'], notes: 'SPI MISO.' },
        { id: 'D13', label: 'D13',   x: 260, y: 14, side: 'top', capabilities: ['digital', 'spi_sck'], notes: 'SPI SCK. Onboard LED.' },
        { id: 'AREF', label: 'AREF', x: 280, y: 14, side: 'top', capabilities: ['aref'], notes: 'Analog reference. On the real board this sits on a small header near D13.' },

        // Power header BOTTOM-LEFT (USB side): IOREF … VIN
        { id: 'IOREF', label: 'IOREF', x: 40,  y: 186, side: 'bottom', capabilities: ['power_5v'], notes: 'I/O voltage reference (5V on Uno R3).' },
        { id: 'RESET', label: 'RESET', x: 56,  y: 186, side: 'bottom', capabilities: ['reset'], notes: 'Active-low reset input.' },
        { id: '3V3',   label: '3.3V',  x: 72,  y: 186, side: 'bottom', capabilities: ['power_3v3'], notes: '3.3V from onboard regulator (low current).' },
        { id: '5V',    label: '5V',    x: 88,  y: 186, side: 'bottom', capabilities: ['power_5v'], notes: '5V rail.' },
        { id: 'GND1',  label: 'GND',   x: 104, y: 186, side: 'bottom', capabilities: ['gnd'] },
        { id: 'GND2',  label: 'GND',   x: 120, y: 186, side: 'bottom', capabilities: ['gnd'] },
        { id: 'VIN',   label: 'VIN',   x: 136, y: 186, side: 'bottom', capabilities: ['vin'], notes: 'External DC input (typically 7–12V).' },

        // Analog header BOTTOM-RIGHT: A0 … A5
        { id: 'A0', label: 'A0', x: 180, y: 186, side: 'bottom', capabilities: ['analog', 'digital'], notes: 'ADC0. Usable as digital I/O.' },
        { id: 'A1', label: 'A1', x: 196, y: 186, side: 'bottom', capabilities: ['analog', 'digital'], notes: 'ADC1.' },
        { id: 'A2', label: 'A2', x: 212, y: 186, side: 'bottom', capabilities: ['analog', 'digital'], notes: 'ADC2.' },
        { id: 'A3', label: 'A3', x: 228, y: 186, side: 'bottom', capabilities: ['analog', 'digital'], notes: 'ADC3.' },
        { id: 'A4', label: 'A4', x: 244, y: 186, side: 'bottom', capabilities: ['analog', 'digital', 'i2c_sda'], notes: 'ADC4. I2C SDA.' },
        { id: 'A5', label: 'A5', x: 260, y: 186, side: 'bottom', capabilities: ['analog', 'digital', 'i2c_scl'], notes: 'ADC5. I2C SCL.' }
      ]
    },

    /**
     * ESP32 DevKit V1 — standard 30-pin variant (15 pins per side).
     * Left column top→bottom and right column top→bottom match common
     * DOIT / generic DevKit V1 silkscreen.
     * Input-only, strapping, and flash-sensitive pins are annotated.
     */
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
        // LEFT column top → bottom (15) — DOIT / generic 30-pin DevKit V1
        { id: '3V3',  label: '3V3',  x: 10, y: 24,  side: 'left', capabilities: ['power_3v3'], notes: '3.3V regulated output.' },
        { id: 'EN',   label: 'EN',   x: 10, y: 44,  side: 'left', capabilities: ['en'], notes: 'Chip enable (active high).' },
        { id: 'SVP',  label: 'VP/36', x: 10, y: 64,  side: 'left', capabilities: ['analog', 'input_only'], notes: 'GPIO36 SENSOR_VP. Input-only. ADC1_CH0. No internal pull-up/down.' },
        { id: 'SVN',  label: 'VN/39', x: 10, y: 84,  side: 'left', capabilities: ['analog', 'input_only'], notes: 'GPIO39 SENSOR_VN. Input-only. ADC1_CH3. No internal pull-up/down.' },
        { id: 'IO34', label: 'IO34', x: 10, y: 104, side: 'left', capabilities: ['analog', 'input_only'], notes: 'Input-only. ADC1_CH6. No internal pull-up/down.' },
        { id: 'IO35', label: 'IO35', x: 10, y: 124, side: 'left', capabilities: ['analog', 'input_only'], notes: 'Input-only. ADC1_CH7. No internal pull-up/down.' },
        { id: 'IO32', label: 'IO32', x: 10, y: 144, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm'], notes: 'ADC1_CH4, Touch9.' },
        { id: 'IO33', label: 'IO33', x: 10, y: 164, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm'], notes: 'ADC1_CH5, Touch8.' },
        { id: 'IO25', label: 'IO25', x: 10, y: 184, side: 'left', capabilities: ['digital', 'analog', 'pwm'], notes: 'ADC2_CH8, DAC1. ADC2 is shared with Wi-Fi.' },
        { id: 'IO26', label: 'IO26', x: 10, y: 204, side: 'left', capabilities: ['digital', 'analog', 'pwm'], notes: 'ADC2_CH9, DAC2. ADC2 is shared with Wi-Fi.' },
        { id: 'IO27', label: 'IO27', x: 10, y: 224, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm'], notes: 'ADC2_CH7, Touch7.' },
        { id: 'IO14', label: 'IO14', x: 10, y: 244, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm', 'spi_sck'], notes: 'ADC2_CH6, Touch6, HSPI CLK.' },
        { id: 'IO12', label: 'IO12', x: 10, y: 264, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm', 'spi_miso', 'strapping'], notes: 'ADC2_CH5, Touch5, HSPI MISO. Strapping MTDI: do not drive HIGH at boot (flash voltage select).' },
        { id: 'GND_L',label: 'GND',  x: 10, y: 284, side: 'left', capabilities: ['gnd'] },
        { id: 'IO13', label: 'IO13', x: 10, y: 304, side: 'left', capabilities: ['digital', 'analog', 'touch', 'pwm', 'spi_mosi'], notes: 'ADC2_CH4, Touch4, HSPI MOSI.' },

        // RIGHT column top → bottom (15)
        { id: 'VIN',   label: 'VIN',  x: 190, y: 24,  side: 'right', capabilities: ['vin'], notes: '5V USB / external input to the 3.3V regulator.' },
        { id: 'GND_R1',label: 'GND',  x: 190, y: 44,  side: 'right', capabilities: ['gnd'] },
        { id: 'IO23',  label: 'IO23', x: 190, y: 64,  side: 'right', capabilities: ['digital', 'pwm', 'spi_mosi'], notes: 'VSPI MOSI.' },
        { id: 'IO22',  label: 'IO22', x: 190, y: 84,  side: 'right', capabilities: ['digital', 'pwm', 'i2c_scl'], notes: 'Default I2C SCL.' },
        { id: 'TX0',   label: 'TX0/1', x: 190, y: 104, side: 'right', capabilities: ['digital', 'uart_tx'], notes: 'GPIO1 UART0 TX. Shared with USB-UART bridge.' },
        { id: 'RX0',   label: 'RX0/3', x: 190, y: 124, side: 'right', capabilities: ['digital', 'uart_rx'], notes: 'GPIO3 UART0 RX. Shared with USB-UART bridge.' },
        { id: 'IO21',  label: 'IO21', x: 190, y: 144, side: 'right', capabilities: ['digital', 'pwm', 'i2c_sda'], notes: 'Default I2C SDA.' },
        { id: 'GND_R2',label: 'GND',  x: 190, y: 164, side: 'right', capabilities: ['gnd'] },
        { id: 'IO19',  label: 'IO19', x: 190, y: 184, side: 'right', capabilities: ['digital', 'pwm', 'spi_miso'], notes: 'VSPI MISO.' },
        { id: 'IO18',  label: 'IO18', x: 190, y: 204, side: 'right', capabilities: ['digital', 'pwm', 'spi_sck'], notes: 'VSPI SCK.' },
        { id: 'IO5',   label: 'IO5',  x: 190, y: 224, side: 'right', capabilities: ['digital', 'pwm', 'spi_ss', 'strapping'], notes: 'VSPI SS. Strapping pin (affects SDIO timing / boot messages if driven at reset).' },
        { id: 'IO17',  label: 'IO17', x: 190, y: 244, side: 'right', capabilities: ['digital', 'pwm', 'uart_tx'], notes: 'Commonly UART2 TX.' },
        { id: 'IO16',  label: 'IO16', x: 190, y: 264, side: 'right', capabilities: ['digital', 'pwm', 'uart_rx'], notes: 'Commonly UART2 RX.' },
        { id: 'IO4',   label: 'IO4',  x: 190, y: 284, side: 'right', capabilities: ['digital', 'analog', 'touch', 'pwm'], notes: 'ADC2_CH0, Touch0.' },
        { id: 'IO0',   label: 'IO0',  x: 190, y: 304, side: 'right', capabilities: ['digital', 'analog', 'touch', 'pwm', 'strapping'], notes: 'ADC2_CH1, Touch1. Boot strapping: hold LOW at reset to enter download mode (BOOT button).' }
      ]
    }
  };

  // ==================== STATE ====================

  const state = {
    components: [],
    wires: [],
    activeTool: null,
    selectedId: null,       // component id | 'breadboard' | wire id | pin selection object handled separately
    selectedPin: null,      // { componentId, pinId } | null

    hasBreadboard: false,
    breadboardPos: { x: 80, y: 60 },
    breadboardRotation: 0,

    zoom: 1,
    simRunning: false,
    history: [],
    historyIndex: -1,
    nextId: 1
  };

  let pointerOperation = null;
  let wirePreview = null;

  // ==================== UTILITIES ====================

  function createId() {
    return `component-${state.nextId++}`;
  }

  function getComponent(id) {
    return state.components.find(item => item.id === id);
  }

  function getSelectedWire() {
    return state.wires.find(item => item.id === state.selectedId);
  }

  function getDef(type) {
    return COMPONENT_DEFS[type] || null;
  }

  function isBoard(component) {
    const def = getDef(component.type);
    return def && def.category === 'board';
  }

  /** True when a placed component exposes connectable pins in its definition. */
  function hasPins(component) {
    const def = getDef(component.type);
    return !!(def && Array.isArray(def.pins) && def.pins.length);
  }

  // Breadboard geometry must match renderBreadboard SVG (450×220).
  // Only terminal-strip holes are connection points — decorative power-rail
  // lines are NOT terminals unless explicitly added as holes here.
  const BREADBOARD_LAYOUT = {
    id: 'breadboard',
    width: 450,
    height: 220,
    holeOriginX: 28,
    holeSpacing: 13,
    columns: 30,
    // Two terminal strips matching the existing SVG hole grid
    strips: [
      { id: 'top', startY: 43, rows: 5 },
      { id: 'bottom', startY: 125, rows: 5 }
    ]
  };

  /** Snap radius in workspace units for pins and breadboard holes. */
  const SNAP_DISTANCE = 14;

  /**
   * Build connection holes from layout (row/column based IDs).
   * ID format: bb-{strip}-r{row}-c{col}  e.g. bb-top-r0-c12
   * nodeId groups the vertical 5-hole column for future electrical use.
   */
  function getBreadboardHoles() {
    const L = BREADBOARD_LAYOUT;
    const holes = [];

    L.strips.forEach(strip => {
      for (let r = 0; r < strip.rows; r++) {
        for (let c = 0; c < L.columns; c++) {
          holes.push({
            id: `bb-${strip.id}-r${r}-c${c}`,
            x: L.holeOriginX + c * L.holeSpacing,
            y: strip.startY + r * L.holeSpacing,
            nodeId: `bb-${strip.id}-c${c}`,
            strip: strip.id,
            row: r,
            column: c
          });
        }
      }
    });

    return holes;
  }

  const BREADBOARD_HOLES = getBreadboardHoles();
  const BREADBOARD_HOLE_BY_ID = Object.fromEntries(
    BREADBOARD_HOLES.map(h => [h.id, h])
  );

  function getBreadboardHoleWorldPosition(hole) {
    const L = BREADBOARD_LAYOUT;
    const cx = L.width / 2;
    const cy = L.height / 2;
    const lx = hole.x - cx;
    const ly = hole.y - cy;
    const rad = (state.breadboardRotation || 0) * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    return {
      x: state.breadboardPos.x + cx + lx * cos - ly * sin,
      y: state.breadboardPos.y + cy + lx * sin + ly * cos
    };
  }


  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }

  function getWorkspacePoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / state.zoom,
      y: (event.clientY - rect.top) / state.zoom
    };
  }

  function resolveColor(color) {
    if (!color) return '#ef4444';
    if (color.startsWith('#')) return color;
    return LED_COLOR_MAP[color] || color;
  }

  /** Local pin → workspace coordinates, accounting for board position & rotation */
  function getPinWorldPosition(component, pin) {
    const def = getDef(component.type);
    if (!def) return { x: component.x, y: component.y };

    const cx = def.width / 2;
    const cy = def.height / 2;
    const lx = pin.x - cx;
    const ly = pin.y - cy;
    const rad = (component.rotation || 0) * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    return {
      x: component.x + cx + lx * cos - ly * sin,
      y: component.y + cy + lx * sin + ly * cos
    };
  }

  function findNearestPin(point, maxDist = SNAP_DISTANCE) {
    let best = null;
    let bestDist = maxDist;

    // Board / sensor pins from COMPONENT_DEFS
    state.components.forEach(component => {
      if (!hasPins(component)) return;
      const def = getDef(component.type);
      if (!def || !def.pins) return;

      def.pins.forEach(pin => {
        const world = getPinWorldPosition(component, pin);
        const dist = Math.hypot(point.x - world.x, point.y - world.y);
        if (dist < bestDist) {
          bestDist = dist;
          best = {
            componentId: component.id,
            pinId: pin.id,
            x: world.x,
            y: world.y,
            pin
          };
        }
      });
    });

    // Breadboard holes
    if (state.hasBreadboard) {
      BREADBOARD_HOLES.forEach(hole => {
        const world = getBreadboardHoleWorldPosition(hole);
        const dist = Math.hypot(point.x - world.x, point.y - world.y);
        if (dist < bestDist) {
          bestDist = dist;
          best = {
            componentId: 'breadboard',
            pinId: hole.id,
            x: world.x,
            y: world.y,
            hole
          };
        }
      });
    }

    return best;
  }

  function resolveAttachmentWorldPosition(attach) {
    if (!attach) return null;
    if (attach.componentId === 'breadboard') {
      const hole = BREADBOARD_HOLE_BY_ID[attach.pinId];
      if (!hole || !state.hasBreadboard) return null;
      return getBreadboardHoleWorldPosition(hole);
    }
    const component = getComponent(attach.componentId);
    if (!component || !hasPins(component)) return null;
    const def = getDef(component.type);
    if (!def) return null;
    const pin = def.pins.find(p => p.id === attach.pinId);
    if (!pin) return null;
    return getPinWorldPosition(component, pin);
  }

  function updateAttachedWires(componentId) {
    state.wires.forEach(wire => {
      if (wire.startAttach && wire.startAttach.componentId === componentId) {
        const pos = resolveAttachmentWorldPosition(wire.startAttach);
        if (pos) {
          wire.x1 = pos.x;
          wire.y1 = pos.y;
        }
      }
      if (wire.endAttach && wire.endAttach.componentId === componentId) {
        const pos = resolveAttachmentWorldPosition(wire.endAttach);
        if (pos) {
          wire.x2 = pos.x;
          wire.y2 = pos.y;
        }
      }
    });
  }

  // ==================== SELECTION ====================

  function setSelection(id, pinRef = null) {
    state.selectedId = id;
    state.selectedPin = pinRef;

    document.querySelectorAll('.placed-component, .breadboard').forEach(element => {
      const elementId =
        element.id === 'breadboard' ? 'breadboard' : element.dataset.id;
      element.classList.toggle('selected', elementId === id && !pinRef);
    });

    document.querySelectorAll('.pin-terminal').forEach(el => {
      const match =
        pinRef &&
        el.dataset.componentId === pinRef.componentId &&
        el.dataset.pinId === pinRef.pinId;
      el.classList.toggle('selected', !!match);
    });

    renderWires();
    updateProperties();
    updateSelectionActions();
  }

  function updateSelectionActions() {
    const actions = $('#selection-actions');
    if (actions) {
      actions.style.display = state.selectedId ? 'flex' : 'none';
    }
  }

  // ==================== HISTORY ====================

  function pushHistory() {
    const snapshot = JSON.stringify({
      components: state.components,
      wires: state.wires,
      hasBreadboard: state.hasBreadboard,
      breadboardPos: state.breadboardPos,
      breadboardRotation: state.breadboardRotation,
      nextId: state.nextId
    });

    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(snapshot);
    if (state.history.length > 100) state.history.shift();
    state.historyIndex = state.history.length - 1;
    updateHistoryButtons();
  }

  function restoreSnapshot(snapshot) {
    const data = JSON.parse(snapshot);
    state.components = data.components || [];
    state.wires = data.wires || [];
    state.hasBreadboard = data.hasBreadboard || false;
    state.breadboardPos = data.breadboardPos || { x: 80, y: 60 };
    state.breadboardRotation = data.breadboardRotation || 0;
    state.nextId = data.nextId || 1;
    state.selectedId = null;
    state.selectedPin = null;
    renderAll();
    updateProperties();
    updateSelectionActions();
  }

  function undo() {
    if (state.historyIndex <= 0) return;
    state.historyIndex--;
    restoreSnapshot(state.history[state.historyIndex]);
    updateHistoryButtons();
  }

  function redo() {
    if (state.historyIndex >= state.history.length - 1) return;
    state.historyIndex++;
    restoreSnapshot(state.history[state.historyIndex]);
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    const undoBtn = $('#btn-undo');
    const redoBtn = $('#btn-redo');
    if (undoBtn) undoBtn.disabled = state.historyIndex <= 0;
    if (redoBtn) redoBtn.disabled = state.historyIndex >= state.history.length - 1;
  }

  // ==================== COMPONENT CREATION ====================

  function addComponent(type, options = {}) {
    if (type === 'breadboard') {
      if (state.hasBreadboard) {
        alert('Only one breadboard is supported currently.');
        return;
      }
      state.hasBreadboard = true;
      state.breadboardPos = { x: options.x ?? 100, y: options.y ?? 100 };
      state.breadboardRotation = 0;
      state.selectedId = 'breadboard';
      state.selectedPin = null;
      pushHistory();
      renderAll();
      updateProperties();
      updateSelectionActions();
      return;
    }

    const def = getDef(type);
    const component = {
      id: createId(),
      type,
      name: options.name || (def && def.name) || type,
      color: resolveColor(options.color),
      x: options.x ?? 180,
      y: options.y ?? 180,
      rotation: 0
    };

    // Board instances carry no mutable pin state yet; pin defs live in COMPONENT_DEFS
    // Future sim can store gpioStates: {} on the component.

    state.components.push(component);
    state.selectedId = component.id;
    state.selectedPin = null;

    pushHistory();
    renderAll();
    updateProperties();
    updateSelectionActions();
  }

  // ==================== RENDERING ====================

  function renderAll() {
    renderBreadboard();
    renderComponents();
    renderWires();
    updateSelectionActions();
  }

  function renderBreadboard() {
    breadboardHost.innerHTML = '';
    if (!state.hasBreadboard) return;

    const L = BREADBOARD_LAYOUT;
    const board = document.createElement('div');
    board.id = 'breadboard';
    board.className = 'breadboard';
    board.style.left = `${state.breadboardPos.x}px`;
    board.style.top = `${state.breadboardPos.y}px`;
    board.style.width = `${L.width}px`;
    board.style.height = `${L.height}px`;
    board.style.transform = `rotate(${state.breadboardRotation}deg)`;
    board.style.transformOrigin = 'center center';
    board.style.zIndex = '2';
    if (state.selectedId === 'breadboard' && !state.selectedPin) {
      board.classList.add('selected');
    }

    const holeCircles = BREADBOARD_HOLES.map(h =>
      `<circle class="bb-hole-mark" data-hole-id="${h.id}" cx="${h.x}" cy="${h.y}" r="2.5" fill="#64748b" stroke="#cbd5e1" stroke-width="0.7"/>`
    ).join('');

    board.innerHTML = `
      <svg width="${L.width}" height="${L.height}" viewBox="0 0 ${L.width} ${L.height}" xmlns="http://www.w3.org/2000/svg">
        <rect x="1" y="1" width="${L.width - 2}" height="${L.height - 2}" rx="9" fill="#f8fafc" stroke="#94a3b8"/>
        <rect x="12" y="12" width="${L.width - 24}" height="12" rx="3" fill="#fee2e2"/>
        <rect x="12" y="${L.height - 24}" width="${L.width - 24}" height="12" rx="3" fill="#dbeafe"/>
        <path d="M20 18 H${L.width - 20}" stroke="#ef4444" stroke-width="1.5"/>
        <path d="M20 ${L.height - 18} H${L.width - 20}" stroke="#2563eb" stroke-width="1.5"/>
        <text x="16" y="16" font-size="9" fill="#dc2626">+</text>
        <text x="16" y="${L.height - 13}" font-size="9" fill="#2563eb">−</text>
        <rect x="12" y="104" width="${L.width - 24}" height="12" fill="#e2e8f0"/>
        <rect x="12" y="27" width="${L.width - 24}" height="166" fill="none" stroke="#cbd5e1" stroke-dasharray="3 3" opacity="0.5"/>
        ${holeCircles}
      </svg>
    `;

    // Interactive hit targets for wire attach / selection
    const pinLayer = document.createElement('div');
    pinLayer.className = 'pin-terminal-layer bb-hole-layer';
    pinLayer.style.cssText = `position:absolute;left:0;top:0;width:${L.width}px;height:${L.height}px;pointer-events:none;`;

    BREADBOARD_HOLES.forEach(hole => {
      const terminal = document.createElement('button');
      terminal.type = 'button';
      terminal.className = 'pin-terminal bb-hole-terminal';
      terminal.dataset.componentId = 'breadboard';
      terminal.dataset.pinId = hole.id;
      terminal.title = `${hole.id} · node ${hole.nodeId}`;
      terminal.style.cssText = `
        position:absolute;
        left:${hole.x - 6}px;
        top:${hole.y - 6}px;
        width:12px;
        height:12px;
        border-radius:50%;
        border:2px solid transparent;
        background:transparent;
        padding:0;
        pointer-events:auto;
        cursor:crosshair;
        z-index:4;
      `;

      if (
        state.selectedPin &&
        state.selectedPin.componentId === 'breadboard' &&
        state.selectedPin.pinId === hole.id
      ) {
        terminal.classList.add('selected');
      }

      terminal.addEventListener('pointerdown', event => {
        event.preventDefault();
        event.stopPropagation();

        const world = getBreadboardHoleWorldPosition(hole);

        if (state.activeTool === 'wire') {
          if (!pointerOperation || pointerOperation.type !== 'drawing-wire') {
            startWireDrawingAt(world, {
              componentId: 'breadboard',
              pinId: hole.id
            });
          }
          return;
        }

        setSelection('breadboard', {
          componentId: 'breadboard',
          pinId: hole.id
        });
      });

      pinLayer.appendChild(terminal);
    });

    board.appendChild(pinLayer);

    board.addEventListener('pointerdown', event => {
      if (state.activeTool === 'wire') return;
      if (event.target.closest('.bb-hole-terminal')) return;
      event.preventDefault();
      event.stopPropagation();
      setSelection('breadboard', null);
      pointerOperation = {
        type: 'breadboard',
        startX: event.clientX,
        startY: event.clientY,
        originalX: state.breadboardPos.x,
        originalY: state.breadboardPos.y,
        moved: false
      };
    });

    breadboardHost.appendChild(board);
  }

  function renderLedSVG(color) {
    return `
      <svg width="40" height="58" viewBox="0 0 40 58" xmlns="http://www.w3.org/2000/svg">
        <line x1="14" y1="29" x2="14" y2="56" stroke="#94a3b8" stroke-width="2"/>
        <line x1="26" y1="29" x2="26" y2="50" stroke="#94a3b8" stroke-width="2"/>
        <path class="led-body" d="M10 29 Q10 12 20 7 Q30 12 30 29 Z"
          fill="${color}" stroke="${color}" stroke-width="1.5"/>
        <ellipse cx="20" cy="29" rx="10" ry="3" fill="${color}" opacity="0.7"/>
        <ellipse cx="16" cy="17" rx="3" ry="5" fill="white" opacity="0.35"/>
      </svg>
    `;
  }

  function renderBoardSVG(component, def) {
    const pins = def.pins || [];
    const pinCircles = pins.map(pin => {
      const isPower = pin.capabilities.some(c =>
        c === 'power_5v' || c === 'power_3v3' || c === 'vin'
      );
      const isGnd = pin.capabilities.includes('gnd');
      const fill = isGnd ? '#334155' : isPower ? '#dc2626' : '#f8fafc';
      const stroke = isGnd ? '#0f172a' : isPower ? '#991b1b' : '#64748b';
      return `
        <g class="pin-group" data-pin-id="${pin.id}">
          <circle class="pin-hole" cx="${pin.x}" cy="${pin.y}" r="5"
            fill="${fill}" stroke="${stroke}" stroke-width="1.2"/>
          <text x="${pin.x + (pin.side === 'right' ? -10 : pin.side === 'left' ? 10 : 0)}"
                y="${pin.y + (pin.side === 'top' ? 14 : pin.side === 'bottom' ? -8 : 3)}"
                font-size="7" fill="#e2e8f0" text-anchor="${
                  pin.side === 'right' ? 'end' : pin.side === 'left' ? 'start' : 'middle'
                }" font-family="JetBrains Mono, monospace">${escapeHTML(pin.label)}</text>
        </g>
      `;
    }).join('');

    const title = def.name.length > 18 ? def.name.slice(0, 16) + '…' : def.name;

    return `
      <svg width="${def.width}" height="${def.height}"
        viewBox="0 0 ${def.width} ${def.height}"
        xmlns="http://www.w3.org/2000/svg">
        <rect x="1" y="1" width="${def.width - 2}" height="${def.height - 2}"
          rx="6" fill="${def.bodyColor || '#1e293b'}" stroke="#0f172a" stroke-width="1.5"/>
        <rect x="12" y="${def.height / 2 - 18}" width="${def.width - 24}" height="36"
          rx="3" fill="rgba(15,23,42,0.35)"/>
        <text x="${def.width / 2}" y="${def.height / 2 - 2}"
          text-anchor="middle" fill="#f8fafc" font-size="11"
          font-weight="600" font-family="Inter, sans-serif">${escapeHTML(title)}</text>
        <text x="${def.width / 2}" y="${def.height / 2 + 12}"
          text-anchor="middle" fill="#94a3b8" font-size="8"
          font-family="JetBrains Mono, monospace">${escapeHTML(def.mcu || '')}</text>
        ${pinCircles}
      </svg>
    `;
  }

  function renderDht11SVG(def) {
    const w = def.width;
    const h = def.height;
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
        <!-- Module PCB base -->
        <rect x="8" y="4" width="56" height="78" rx="4" fill="#1e3a5f" stroke="#0f172a" stroke-width="1"/>
        <!-- Blue sensor housing -->
        <rect x="14" y="10" width="44" height="52" rx="3" fill="#3b82f6" stroke="#1d4ed8" stroke-width="1.2"/>
        <!-- Ventilation grille -->
        <g fill="none" stroke="#93c5fd" stroke-width="1.2" stroke-linecap="round">
          <line x1="20" y1="18" x2="52" y2="18"/>
          <line x1="20" y1="24" x2="52" y2="24"/>
          <line x1="20" y1="30" x2="52" y2="30"/>
          <line x1="20" y1="36" x2="52" y2="36"/>
          <line x1="20" y1="42" x2="52" y2="42"/>
          <line x1="20" y1="48" x2="52" y2="48"/>
        </g>
        <rect x="18" y="16" width="36" height="36" rx="2" fill="none" stroke="#bfdbfe" stroke-width="0.8" opacity="0.7"/>
        <!-- Label -->
        <text x="36" y="70" text-anchor="middle" fill="#e2e8f0" font-size="8"
          font-family="Inter, sans-serif" font-weight="600">DHT11</text>
        <!-- Pin legs -->
        <line x1="18" y1="82" x2="18" y2="92" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="36" y1="82" x2="36" y2="92" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="54" y1="82" x2="54" y2="92" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <!-- Pin pads -->
        <circle cx="18" cy="92" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="36" cy="92" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="54" cy="92" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <!-- Pin labels -->
        <text x="18" y="88" text-anchor="middle" fill="#94a3b8" font-size="6" font-family="JetBrains Mono, monospace">VCC</text>
        <text x="36" y="88" text-anchor="middle" fill="#94a3b8" font-size="6" font-family="JetBrains Mono, monospace">DATA</text>
        <text x="54" y="88" text-anchor="middle" fill="#94a3b8" font-size="6" font-family="JetBrains Mono, monospace">GND</text>
      </svg>
    `;
  }

  function renderSoilMoistureSVG(def) {
    const w = def.width;
    const h = def.height;
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
        <!-- Pin pads (top) -->
        <line x1="16" y1="20" x2="16" y2="14" stroke="#94a3b8" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="32" y1="20" x2="32" y2="14" stroke="#94a3b8" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="48" y1="20" x2="48" y2="14" stroke="#94a3b8" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="16" cy="14" r="4" fill="#f8fafc" stroke="#475569" stroke-width="1.2"/>
        <circle cx="32" cy="14" r="4" fill="#f8fafc" stroke="#475569" stroke-width="1.2"/>
        <circle cx="48" cy="14" r="4" fill="#f8fafc" stroke="#475569" stroke-width="1.2"/>
        <text x="16" y="9" text-anchor="middle" fill="#64748b" font-size="6"
          font-family="JetBrains Mono, monospace">VCC</text>
        <text x="32" y="9" text-anchor="middle" fill="#64748b" font-size="6"
          font-family="JetBrains Mono, monospace">GND</text>
        <text x="48" y="9" text-anchor="middle" fill="#64748b" font-size="6"
          font-family="JetBrains Mono, monospace">AOUT</text>

        <!-- PCB -->
        <rect x="6" y="20" width="52" height="48" rx="4" fill="#166534" stroke="#14532d" stroke-width="1.4"/>
        <rect x="10" y="26" width="18" height="14" rx="2" fill="#22c55e" opacity="0.4"/>
        <rect x="32" y="28" width="20" height="12" rx="1.5" fill="#0f172a" opacity="0.5"/>
        <circle cx="42" cy="34" r="3" fill="#fbbf24" stroke="#b45309" stroke-width="0.8"/>
        <circle cx="14" cy="48" r="1.6" fill="#86efac"/>
        <circle cx="22" cy="48" r="1.6" fill="#86efac"/>
        <text x="32" y="58" text-anchor="middle" fill="#dcfce7" font-size="8"
          font-family="Inter, sans-serif" font-weight="700">SOIL</text>

        <!-- Neck -->
        <rect x="14" y="66" width="36" height="8" rx="1.5" fill="#15803d" stroke="#14532d" stroke-width="1"/>

        <!-- Dual capacitive probes -->
        <path d="M14 74 L14 152 Q14 156 18 156 L24 156 Q28 156 28 152 L28 74 Z"
          fill="#d6d3d1" stroke="#78716c" stroke-width="1.2"/>
        <path d="M36 74 L36 152 Q36 156 40 156 L46 156 Q50 156 50 152 L50 74 Z"
          fill="#d6d3d1" stroke="#78716c" stroke-width="1.2"/>
        <line x1="17" y1="78" x2="17" y2="150" stroke="#fafaf9" stroke-width="1" opacity="0.55"/>
        <line x1="39" y1="78" x2="39" y2="150" stroke="#fafaf9" stroke-width="1" opacity="0.55"/>
        <!-- Moisture sensing strips -->
        <rect x="18" y="90" width="6" height="50" rx="1" fill="#a8a29e" opacity="0.7"/>
        <rect x="40" y="90" width="6" height="50" rx="1" fill="#a8a29e" opacity="0.7"/>
      </svg>
    `;
  }

  function renderHcSr04SVG(def) {
    const w = def.width;
    const h = def.height;
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="8" width="88" height="48" rx="4" fill="#2563eb" stroke="#1e3a8a" stroke-width="1.4"/>
        <!-- Transducers -->
        <circle cx="28" cy="30" r="16" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5"/>
        <circle cx="28" cy="30" r="11" fill="#1e293b" stroke="#64748b" stroke-width="1"/>
        <circle cx="28" cy="30" r="4" fill="#334155"/>
        <circle cx="68" cy="30" r="16" fill="#0f172a" stroke="#94a3b8" stroke-width="1.5"/>
        <circle cx="68" cy="30" r="11" fill="#1e293b" stroke="#64748b" stroke-width="1"/>
        <circle cx="68" cy="30" r="4" fill="#334155"/>
        <text x="48" y="50" text-anchor="middle" fill="#dbeafe" font-size="7"
          font-family="Inter, sans-serif" font-weight="600">HC-SR04</text>
        <!-- Pins -->
        <line x1="18" y1="56" x2="18" y2="64" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="38" y1="56" x2="38" y2="64" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="58" y1="56" x2="58" y2="64" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="78" y1="56" x2="78" y2="64" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="18" cy="64" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="38" cy="64" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="58" cy="64" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="78" cy="64" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <text x="18" y="54" text-anchor="middle" fill="#bfdbfe" font-size="5" font-family="JetBrains Mono, monospace">VCC</text>
        <text x="38" y="54" text-anchor="middle" fill="#bfdbfe" font-size="5" font-family="JetBrains Mono, monospace">TRIG</text>
        <text x="58" y="54" text-anchor="middle" fill="#bfdbfe" font-size="5" font-family="JetBrains Mono, monospace">ECHO</text>
        <text x="78" y="54" text-anchor="middle" fill="#bfdbfe" font-size="5" font-family="JetBrains Mono, monospace">GND</text>
      </svg>
    `;
  }

  function renderLdrSVG(def) {
    const w = def.width;
    const h = def.height;
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
        <!-- Disc body -->
        <circle cx="24" cy="22" r="16" fill="#fef3c7" stroke="#b45309" stroke-width="1.5"/>
        <circle cx="24" cy="22" r="12" fill="#fde68a" stroke="#d97706" stroke-width="1"/>
        <!-- Grid lines (CdS look) -->
        <path d="M14 16 L34 28 M14 22 L34 22 M14 28 L34 16" stroke="#92400e" stroke-width="1.2" fill="none"/>
        <path d="M16 14 L16 30 M24 10 L24 34 M32 14 L32 30" stroke="#b45309" stroke-width="0.8" fill="none" opacity="0.5"/>
        <!-- Legs -->
        <line x1="16" y1="36" x2="16" y2="58" stroke="#94a3b8" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="32" y1="36" x2="32" y2="58" stroke="#94a3b8" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="16" cy="58" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="32" cy="58" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <text x="16" y="50" text-anchor="middle" fill="#64748b" font-size="6" font-family="JetBrains Mono, monospace">A</text>
        <text x="32" y="50" text-anchor="middle" fill="#64748b" font-size="6" font-family="JetBrains Mono, monospace">B</text>
      </svg>
    `;
  }

  function renderHcSr501SVG(def) {
    const w = def.width;
    const h = def.height;
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
        <rect x="8" y="28" width="56" height="40" rx="3" fill="#334155" stroke="#0f172a" stroke-width="1.2"/>
        <!-- Fresnel dome -->
        <ellipse cx="36" cy="28" rx="22" ry="20" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.4"/>
        <ellipse cx="36" cy="28" rx="16" ry="14" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.8"/>
        <ellipse cx="36" cy="26" rx="8" ry="6" fill="#f1f5f9" opacity="0.9"/>
        <text x="36" y="58" text-anchor="middle" fill="#e2e8f0" font-size="7"
          font-family="Inter, sans-serif" font-weight="600">PIR</text>
        <!-- Pins -->
        <line x1="18" y1="68" x2="18" y2="80" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="36" y1="68" x2="36" y2="80" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="54" y1="68" x2="54" y2="80" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="18" cy="80" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="36" cy="80" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="54" cy="80" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <text x="18" y="76" text-anchor="middle" fill="#94a3b8" font-size="5" font-family="JetBrains Mono, monospace">VCC</text>
        <text x="36" y="76" text-anchor="middle" fill="#94a3b8" font-size="5" font-family="JetBrains Mono, monospace">OUT</text>
        <text x="54" y="76" text-anchor="middle" fill="#94a3b8" font-size="5" font-family="JetBrains Mono, monospace">GND</text>
      </svg>
    `;
  }

  function renderIrObstacleSVG(def) {
    const w = def.width;
    const h = def.height;
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
        <rect x="6" y="6" width="60" height="34" rx="3" fill="#1e293b" stroke="#0f172a" stroke-width="1.3"/>
        <!-- IR emitter / receiver pair -->
        <rect x="14" y="12" width="12" height="16" rx="2" fill="#0f172a" stroke="#64748b"/>
        <circle cx="20" cy="20" r="3.5" fill="#ef4444" opacity="0.85"/>
        <rect x="46" y="12" width="12" height="16" rx="2" fill="#0f172a" stroke="#64748b"/>
        <circle cx="52" cy="20" r="3.5" fill="#22c55e" opacity="0.75"/>
        <text x="36" y="34" text-anchor="middle" fill="#94a3b8" font-size="7"
          font-family="Inter, sans-serif" font-weight="600">IR</text>
        <!-- Pins -->
        <line x1="16" y1="40" x2="16" y2="48" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="36" y1="40" x2="36" y2="48" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="56" y1="40" x2="56" y2="48" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="16" cy="48" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="36" cy="48" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="56" cy="48" r="3.5" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <text x="16" y="38" text-anchor="middle" fill="#94a3b8" font-size="5" font-family="JetBrains Mono, monospace">VCC</text>
        <text x="36" y="38" text-anchor="middle" fill="#94a3b8" font-size="5" font-family="JetBrains Mono, monospace">GND</text>
        <text x="56" y="38" text-anchor="middle" fill="#94a3b8" font-size="5" font-family="JetBrains Mono, monospace">OUT</text>
      </svg>
    `;
  }

  function renderBmp280SVG(def) {
    const w = def.width;
    const h = def.height;
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
        <rect x="4" y="4" width="56" height="28" rx="3" fill="#1e293b" stroke="#0f172a" stroke-width="1.3"/>
        <rect x="12" y="10" width="18" height="14" rx="1.5" fill="#334155" stroke="#64748b"/>
        <rect x="16" y="13" width="10" height="8" rx="1" fill="#0ea5e9" opacity="0.7"/>
        <circle cx="42" cy="14" r="2.5" fill="#22c55e"/>
        <text x="42" y="26" text-anchor="middle" fill="#94a3b8" font-size="6"
          font-family="JetBrains Mono, monospace">BMP</text>
        <!-- Pins -->
        <line x1="10" y1="32" x2="10" y2="40" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
        <line x1="24" y1="32" x2="24" y2="40" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
        <line x1="38" y1="32" x2="38" y2="40" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
        <line x1="52" y1="32" x2="52" y2="40" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
        <circle cx="10" cy="40" r="3.2" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="24" cy="40" r="3.2" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="38" cy="40" r="3.2" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <circle cx="52" cy="40" r="3.2" fill="#f8fafc" stroke="#64748b" stroke-width="1"/>
        <text x="10" y="30" text-anchor="middle" fill="#94a3b8" font-size="5" font-family="JetBrains Mono, monospace">VCC</text>
        <text x="24" y="30" text-anchor="middle" fill="#94a3b8" font-size="5" font-family="JetBrains Mono, monospace">GND</text>
        <text x="38" y="30" text-anchor="middle" fill="#94a3b8" font-size="5" font-family="JetBrains Mono, monospace">SCL</text>
        <text x="52" y="30" text-anchor="middle" fill="#94a3b8" font-size="5" font-family="JetBrains Mono, monospace">SDA</text>
      </svg>
    `;
  }


  /** Attach interactive pin terminals for any definition that has pins. */
  function attachPinTerminals(element, component, def) {
    if (!def.pins || !def.pins.length) return;

    const pinLayer = document.createElement('div');
    pinLayer.className = 'pin-terminal-layer';
    pinLayer.style.cssText = `position:absolute;left:0;top:0;width:${def.width}px;height:${def.height}px;pointer-events:none;`;

    def.pins.forEach(pin => {
      const terminal = document.createElement('button');
      terminal.type = 'button';
      terminal.className = 'pin-terminal';
      terminal.dataset.componentId = component.id;
      terminal.dataset.pinId = pin.id;
      terminal.title = `${pin.label}: ${(pin.capabilities || []).join(', ')}`;
      terminal.style.cssText = `
        position:absolute;
        left:${pin.x - 7}px;
        top:${pin.y - 7}px;
        width:14px;
        height:14px;
        border-radius:50%;
        border:2px solid transparent;
        background:transparent;
        padding:0;
        pointer-events:auto;
        cursor:crosshair;
        z-index:4;
      `;
      if (
        state.selectedPin &&
        state.selectedPin.componentId === component.id &&
        state.selectedPin.pinId === pin.id
      ) {
        terminal.classList.add('selected');
      }

      terminal.addEventListener('pointerdown', event => {
        event.preventDefault();
        event.stopPropagation();

        if (state.activeTool === 'wire') {
          const world = getPinWorldPosition(component, pin);
          if (!pointerOperation || pointerOperation.type !== 'drawing-wire') {
            startWireDrawingAt(world, {
              componentId: component.id,
              pinId: pin.id
            });
          }
          return;
        }

        setSelection(component.id, {
          componentId: component.id,
          pinId: pin.id
        });
      });

      pinLayer.appendChild(terminal);
    });

    element.appendChild(pinLayer);
  }

  function renderComponents() {
    componentsLayer.innerHTML = '';

    state.components.forEach(component => {
      const def = getDef(component.type);
      const element = document.createElement('div');
      element.className = 'placed-component';
      if (def && def.category === 'board') element.classList.add('board-component');
      if (def && def.category === 'sensor') element.classList.add('sensor-component');
      element.dataset.id = component.id;
      element.style.left = `${component.x}px`;
      element.style.top = `${component.y}px`;
      // Lock layout size to definition so CSS rotation center matches
      // getPinWorldPosition (def.width/2, def.height/2). Extra labels must
      // not expand the box or wires will drift under rotation.
      if (def && def.width && def.height) {
        element.style.width = `${def.width}px`;
        element.style.height = `${def.height}px`;
      }
      element.style.transform = `rotate(${component.rotation}deg)`;
      element.style.transformOrigin = 'center center';
      element.style.zIndex = '3';

      if (state.selectedId === component.id && !state.selectedPin) {
        element.classList.add('selected');
      }

      if (component.type === 'led' || (def && def.category === 'led')) {
        const color = resolveColor(component.color);
        element.innerHTML = `
          ${renderLedSVG(color)}
          <span class="component-label">${escapeHTML(component.name)}</span>
        `;
      } else if (def && def.category === 'board') {
        element.innerHTML = renderBoardSVG(component, def);
        attachPinTerminals(element, component, def);
      } else if (def && def.category === 'sensor') {
        // Label is position:absolute (CSS) so it does not expand the def box.
        const sensorRenderers = {
          dht11: renderDht11SVG,
          'soil-moisture': renderSoilMoistureSVG,
          'hc-sr04': renderHcSr04SVG,
          ldr: renderLdrSVG,
          'hc-sr501': renderHcSr501SVG,
          'ir-obstacle': renderIrObstacleSVG,
          bmp280: renderBmp280SVG
        };
        const renderFn = sensorRenderers[component.type];
        if (renderFn) {
          element.innerHTML = `
            ${renderFn(def)}
            <span class="component-label">${escapeHTML(component.name)}</span>
          `;
        } else {
          element.innerHTML = `<span class="component-label">${escapeHTML(component.name)}</span>`;
        }
        attachPinTerminals(element, component, def);
      } else {
        element.innerHTML = `<span class="component-label">${escapeHTML(component.name)}</span>`;
      }

      element.addEventListener('pointerdown', event => {
        if (state.activeTool === 'wire') return;
        if (event.target.closest('.pin-terminal')) return;

        event.preventDefault();
        event.stopPropagation();
        setSelection(component.id, null);

        pointerOperation = {
          type: 'component',
          id: component.id,
          startX: event.clientX,
          startY: event.clientY,
          originalX: component.x,
          originalY: component.y,
          moved: false
        };
      });

      componentsLayer.appendChild(element);
    });
  }

  // ==================== WIRES ====================

  function renderWires() {
    wiresLayer.innerHTML = '';

    state.wires.forEach(wire => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', wire.x1);
      line.setAttribute('y1', wire.y1);
      line.setAttribute('x2', wire.x2);
      line.setAttribute('y2', wire.y2);
      line.setAttribute('stroke', wire.color || '#ef4444');
      line.setAttribute('stroke-width', '4');
      line.setAttribute('stroke-linecap', 'round');
      line.style.pointerEvents = 'stroke';
      line.style.cursor = 'pointer';
      line.classList.add('wire-line');
      if (state.selectedId === wire.id) line.classList.add('selected');

      line.addEventListener('pointerdown', event => {
        if (state.activeTool === 'wire') return;
        event.stopPropagation();
        setSelection(wire.id, null);
      });

      wiresLayer.appendChild(line);

      if (state.selectedId === wire.id) {
        createWireHandle(wire, 'start');
        createWireHandle(wire, 'end');
      }
    });
  }

  function createWireHandle(wire, endpoint) {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    const isStart = endpoint === 'start';
    circle.setAttribute('cx', isStart ? wire.x1 : wire.x2);
    circle.setAttribute('cy', isStart ? wire.y1 : wire.y2);
    circle.setAttribute('r', '7');
    circle.setAttribute('fill', '#2563eb');
    circle.setAttribute('stroke', '#ffffff');
    circle.setAttribute('stroke-width', '2');
    circle.style.pointerEvents = 'all';
    circle.style.cursor = 'grab';
    circle.classList.add('wire-handle');

    circle.addEventListener('pointerdown', event => {
      event.preventDefault();
      event.stopPropagation();
      pointerOperation = {
        type: 'wire-endpoint',
        wireId: wire.id,
        endpoint,
        moved: false
      };
    });

    wiresLayer.appendChild(circle);
  }

  function createWire(start, end, startAttach = null, endAttach = null) {
    const wire = {
      id: `wire-${state.nextId++}`,
      x1: start.x,
      y1: start.y,
      x2: end.x,
      y2: end.y,
      color: '#ef4444',
      startAttach: startAttach || null,
      endAttach: endAttach || null
    };
    state.wires.push(wire);
    state.selectedId = wire.id;
    state.selectedPin = null;
    pushHistory();
    renderAll();
    updateProperties();
  }

  function startWireDrawing(event) {
    const start = getWorkspacePoint(event);
    const near = findNearestPin(start);
    const origin = near ? { x: near.x, y: near.y } : start;
    const attach = near
      ? { componentId: near.componentId, pinId: near.pinId }
      : null;
    startWireDrawingAt(origin, attach);
  }

  function startWireDrawingAt(start, attach) {
    wirePreview = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    wirePreview.setAttribute('x1', start.x);
    wirePreview.setAttribute('y1', start.y);
    wirePreview.setAttribute('x2', start.x);
    wirePreview.setAttribute('y2', start.y);
    wirePreview.setAttribute('stroke', '#ef4444');
    wirePreview.setAttribute('stroke-width', '4');
    wirePreview.setAttribute('stroke-linecap', 'round');
    wirePreview.classList.add('wire-preview');
    wiresLayer.appendChild(wirePreview);

    pointerOperation = {
      type: 'drawing-wire',
      start,
      startAttach: attach,
      moved: false
    };
  }

  // ==================== PROPERTIES ====================

  function addPropertyInput(labelText, value, onChange, type = 'text') {
    const group = document.createElement('div');
    group.className = 'prop-group';
    const row = document.createElement('div');
    row.className = 'prop-row';
    const label = document.createElement('label');
    label.className = 'prop-label';
    label.textContent = labelText;
    const input = document.createElement('input');
    input.className = 'prop-input';
    input.type = type;
    input.value = value;

    // Live preview while typing / dragging the color picker — no history yet.
    input.addEventListener('input', () => onChange(input.value));

    // Commit one history entry when editing finishes (blur for text, commit for color).
    input.addEventListener('change', () => {
      onChange(input.value);
      if (input.value !== value) {
        pushHistory();
      }
    });

    row.append(label, input);
    group.appendChild(row);
    propertiesContent.appendChild(group);
    return input;
  }

  function addStaticRow(labelText, valueHtml) {
    const row = document.createElement('div');
    row.className = 'prop-row';
    row.innerHTML = `
      <span class="prop-label">${escapeHTML(labelText)}</span>
      <span class="prop-value">${valueHtml}</span>
    `;
    propertiesContent.appendChild(row);
  }

  function addRotationControl(object, isBreadboard = false) {
    const group = document.createElement('div');
    group.className = 'prop-group';
    const title = document.createElement('div');
    title.className = 'prop-group-title';
    title.textContent = `Rotation: ${object.rotation}°`;
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '359';
    slider.value = object.rotation;
    slider.style.width = '100%';

    slider.addEventListener('input', () => {
      const rotation = Number(slider.value);
      object.rotation = rotation;
      title.textContent = `Rotation: ${rotation}°`;

      if (isBreadboard) {
        state.breadboardRotation = rotation;
        const board = $('#breadboard');
        if (board) board.style.transform = `rotate(${rotation}deg)`;
        updateAttachedWires('breadboard');
        renderWires();
      } else {
        const element = document.querySelector(`[data-id="${object.id}"]`);
        if (element) element.style.transform = `rotate(${rotation}deg)`;
        if (hasPins(object)) {
          updateAttachedWires(object.id);
          renderWires();
        }
      }
    });

    slider.addEventListener('change', () => {
      if (isBreadboard) updateAttachedWires('breadboard');
      else if (hasPins(object)) updateAttachedWires(object.id);
      pushHistory();
      renderAll();
    });

    group.append(title, slider);
    propertiesContent.appendChild(group);
  }

  function capabilityBadges(caps) {
    return (caps || [])
      .map(c => `<span class="cap-badge">${escapeHTML(c)}</span>`)
      .join(' ');
  }

  function updateProperties() {
    propertiesContent.innerHTML = '';

    // Pin / hole selection
    if (state.selectedPin) {
      // Breadboard hole
      if (state.selectedPin.componentId === 'breadboard') {
        const hole = BREADBOARD_HOLE_BY_ID[state.selectedPin.pinId];
        if (hole) {
          const title = document.createElement('div');
          title.className = 'prop-group-title';
          title.textContent = `Hole — ${hole.id}`;
          propertiesContent.appendChild(title);
          addStaticRow('Board', 'Breadboard');
          addStaticRow('Hole ID', escapeHTML(hole.id));
          addStaticRow('Strip', escapeHTML(hole.strip || '—'));
          addStaticRow('Node', escapeHTML(hole.nodeId));
          if (hole.column !== undefined) {
            addStaticRow('Column', String(hole.column + 1));
          }
          if (hole.row !== undefined) {
            addStaticRow('Row', String(hole.row + 1));
          }
          const connected = state.wires.some(
            w =>
              (w.startAttach &&
                w.startAttach.componentId === 'breadboard' &&
                w.startAttach.pinId === hole.id) ||
              (w.endAttach &&
                w.endAttach.componentId === 'breadboard' &&
                w.endAttach.pinId === hole.id)
          );
          addStaticRow(
            'Connection',
            connected
              ? '<span class="status-badge connected"><span class="dot"></span> Wired</span>'
              : '<span class="status-badge disconnected"><span class="dot"></span> Open</span>'
          );
          return;
        }
      }

      const component = getComponent(state.selectedPin.componentId);
      const def = component && getDef(component.type);
      const pin = def && def.pins.find(p => p.id === state.selectedPin.pinId);

      if (component && pin) {
        const title = document.createElement('div');
        title.className = 'prop-group-title';
        title.textContent = `Pin — ${pin.label}`;
        propertiesContent.appendChild(title);

        addStaticRow('Board', escapeHTML(component.name));
        addStaticRow('Pin ID', escapeHTML(pin.id));
        addStaticRow('Side', escapeHTML(pin.side || '—'));
        addStaticRow('Capabilities', capabilityBadges(pin.capabilities) || '—');
        if (pin.notes) {
          const note = document.createElement('div');
          note.className = 'prop-group';
          note.innerHTML = `<div class="prop-note">${escapeHTML(pin.notes)}</div>`;
          propertiesContent.appendChild(note);
        }

        const connected = state.wires.some(
          w =>
            (w.startAttach &&
              w.startAttach.componentId === component.id &&
              w.startAttach.pinId === pin.id) ||
            (w.endAttach &&
              w.endAttach.componentId === component.id &&
              w.endAttach.pinId === pin.id)
        );
        addStaticRow(
          'Connection',
          connected
            ? '<span class="status-badge connected"><span class="dot"></span> Wired</span>'
            : '<span class="status-badge disconnected"><span class="dot"></span> Open</span>'
        );
        return;
      }
    }

    if (state.selectedId === 'breadboard' && state.hasBreadboard) {
      const title = document.createElement('div');
      title.className = 'prop-group-title';
      title.textContent = 'Breadboard';
      propertiesContent.appendChild(title);
      addRotationControl({ rotation: state.breadboardRotation }, true);
      return;
    }

    const component = getComponent(state.selectedId);
    if (component) {
      const def = getDef(component.type);
      const title = document.createElement('div');
      title.className = 'prop-group-title';
      title.textContent = component.name;
      propertiesContent.appendChild(title);

      if (def && def.category === 'board') {
        addStaticRow('Model', escapeHTML(def.model || def.name));
        addStaticRow('MCU', escapeHTML(def.mcu || '—'));
        addStaticRow('Voltage', escapeHTML(def.voltage || '—'));
        addStaticRow('Pins', String((def.pins || []).length));
        addRotationControl(component);

        const pinList = document.createElement('div');
        pinList.className = 'prop-group';
        pinList.innerHTML = '<div class="prop-group-title">Pin list</div>';
        const list = document.createElement('div');
        list.className = 'pin-list';
        (def.pins || []).forEach(pin => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'pin-list-item';
          btn.textContent = pin.label;
          btn.title = (pin.capabilities || []).join(', ');
          btn.addEventListener('click', () => {
            setSelection(component.id, {
              componentId: component.id,
              pinId: pin.id
            });
          });
          list.appendChild(btn);
        });
        pinList.appendChild(list);
        propertiesContent.appendChild(pinList);
        return;
      }

      if (def && def.category === 'sensor') {
        addStaticRow('Model', escapeHTML(def.model || def.name));
        addStaticRow('Sensor type', escapeHTML(def.sensorType || def.name));
        addStaticRow('Voltage', escapeHTML(def.voltage || '—'));
        if (def.measurements) {
          addStaticRow('Measures', escapeHTML(def.measurements));
        }
        addStaticRow('Pins', String((def.pins || []).length));
        addRotationControl(component);

        const pinList = document.createElement('div');
        pinList.className = 'prop-group';
        pinList.innerHTML = '<div class="prop-group-title">Pin list</div>';
        const list = document.createElement('div');
        list.className = 'pin-list';
        (def.pins || []).forEach(pin => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'pin-list-item';
          btn.textContent = pin.label;
          btn.title = (pin.capabilities || []).join(', ');
          btn.addEventListener('click', () => {
            setSelection(component.id, {
              componentId: component.id,
              pinId: pin.id
            });
          });
          list.appendChild(btn);
        });
        pinList.appendChild(list);
        propertiesContent.appendChild(pinList);
        return;
      }

      // LED / generic
      addPropertyInput('Name', component.name, value => {
        component.name = value;
        const label = document.querySelector(
          `[data-id="${component.id}"] .component-label`
        );
        if (label) label.textContent = value;
      });

      addPropertyInput(
        'Color',
        resolveColor(component.color),
        value => {
          component.color = value;
          const body = document.querySelector(
            `[data-id="${component.id}"] .led-body`
          );
          if (body) {
            body.setAttribute('fill', value);
            body.setAttribute('stroke', value);
          }
        },
        'color'
      );

      addRotationControl(component);
      return;
    }

    const wire = getSelectedWire();
    if (wire) {
      const title = document.createElement('div');
      title.className = 'prop-group-title';
      title.textContent = 'Wire';
      propertiesContent.appendChild(title);

      addPropertyInput('Wire color', wire.color || '#ef4444', value => {
        wire.color = value;
        renderWires();
      }, 'color');

      if (wire.startAttach) {
        addStaticRow(
          'Start',
          escapeHTML(`${wire.startAttach.componentId} → ${wire.startAttach.pinId}`)
        );
      }
      if (wire.endAttach) {
        addStaticRow(
          'End',
          escapeHTML(`${wire.endAttach.componentId} → ${wire.endAttach.pinId}`)
        );
      }
      return;
    }

    propertiesContent.innerHTML = `
      <div class="empty-state">
        <p>Select a component, pin, or wire to view its properties.</p>
      </div>
    `;
  }

  // ==================== ROTATE / DELETE ====================

  function rotateSelected() {
    if (state.selectedId === 'breadboard') {
      state.breadboardRotation = (state.breadboardRotation + 90) % 360;
      updateAttachedWires('breadboard');
    } else {
      const component = getComponent(state.selectedId);
      if (!component) return;
      component.rotation = (component.rotation + 90) % 360;
      if (hasPins(component)) updateAttachedWires(component.id);
    }
    pushHistory();
    renderAll();
    updateProperties();
  }

  function deleteSelected() {
    if (!state.selectedId) return;

    if (state.selectedId === 'breadboard') {
      state.hasBreadboard = false;
      state.wires = state.wires.filter(wire => {
        if (wire.startAttach && wire.startAttach.componentId === 'breadboard') return false;
        if (wire.endAttach && wire.endAttach.componentId === 'breadboard') return false;
        return true;
      });
    } else {
      const id = state.selectedId;
      state.components = state.components.filter(c => c.id !== id);
      // Drop wires attached to deleted component or the wire itself
      state.wires = state.wires.filter(wire => {
        if (wire.id === id) return false;
        if (wire.startAttach && wire.startAttach.componentId === id) return false;
        if (wire.endAttach && wire.endAttach.componentId === id) return false;
        return true;
      });
    }

    state.selectedId = null;
    state.selectedPin = null;
    pushHistory();
    renderAll();
    updateProperties();
  }

  // ==================== POINTER ====================

  document.addEventListener('pointermove', event => {
    if (!pointerOperation) return;
    const operation = pointerOperation;

    if (operation.type === 'drawing-wire') {
      const point = getWorkspacePoint(event);
      const near = findNearestPin(point);
      const target = near ? { x: near.x, y: near.y } : point;
      wirePreview.setAttribute('x2', target.x);
      wirePreview.setAttribute('y2', target.y);
      operation.moved = true;
      return;
    }

    if (operation.type === 'wire-endpoint') {
      const wire = state.wires.find(item => item.id === operation.wireId);
      if (!wire) return;
      const point = getWorkspacePoint(event);
      const near = findNearestPin(point);
      const target = near ? { x: near.x, y: near.y } : point;

      if (operation.endpoint === 'start') {
        wire.x1 = target.x;
        wire.y1 = target.y;
        wire.startAttach = near
          ? { componentId: near.componentId, pinId: near.pinId }
          : null;
      } else {
        wire.x2 = target.x;
        wire.y2 = target.y;
        wire.endAttach = near
          ? { componentId: near.componentId, pinId: near.pinId }
          : null;
      }
      operation.moved = true;
      renderWires();
      return;
    }

    const dx = (event.clientX - operation.startX) / state.zoom;
    const dy = (event.clientY - operation.startY) / state.zoom;

    if (operation.type === 'component') {
      const component = getComponent(operation.id);
      if (!component) return;
      component.x = operation.originalX + dx;
      component.y = operation.originalY + dy;
      const element = document.querySelector(`[data-id="${component.id}"]`);
      if (element) {
        element.style.left = `${component.x}px`;
        element.style.top = `${component.y}px`;
      }
      if (hasPins(component)) {
        updateAttachedWires(component.id);
        renderWires();
      }
      operation.moved = true;
      return;
    }

    if (operation.type === 'breadboard') {
      state.breadboardPos.x = operation.originalX + dx;
      state.breadboardPos.y = operation.originalY + dy;
      const board = $('#breadboard');
      if (board) {
        board.style.left = `${state.breadboardPos.x}px`;
        board.style.top = `${state.breadboardPos.y}px`;
      }
      updateAttachedWires('breadboard');
      renderWires();
      operation.moved = true;
    }
  });

  document.addEventListener('pointerup', event => {
    if (!pointerOperation) return;
    const operation = pointerOperation;
    pointerOperation = null;

    if (operation.type === 'drawing-wire') {
      if (wirePreview) {
        const endPoint = getWorkspacePoint(event);
        const near = findNearestPin(endPoint);
        const end = near ? { x: near.x, y: near.y } : endPoint;
        const endAttach = near
          ? { componentId: near.componentId, pinId: near.pinId }
          : null;

        wirePreview.remove();
        wirePreview = null;

        const dx = end.x - operation.start.x;
        const dy = end.y - operation.start.y;
        if (Math.hypot(dx, dy) > 10) {
          createWire(operation.start, end, operation.startAttach, endAttach);
        }
      }
      return;
    }

    if (operation.moved) pushHistory();
    renderAll();
    updateProperties();
  });

  document.addEventListener('pointercancel', () => {
    if (wirePreview) {
      wirePreview.remove();
      wirePreview = null;
    }
    pointerOperation = null;
    renderAll();
    updateProperties();
  });

  // ==================== LIBRARY ====================

  function setupLibraryDrag() {
    document.querySelectorAll('.component-card').forEach(card => {
      if (card.dataset.type === 'wire') {
        card.addEventListener('click', () => {
          setActiveTool(state.activeTool === 'wire' ? null : 'wire');
        });
        return;
      }

      card.addEventListener('dragstart', event => {
        const data = {
          type: card.dataset.type,
          name: card.dataset.name,
          color: card.dataset.color
        };
        event.dataTransfer.setData('application/json', JSON.stringify(data));
        card.classList.add('dragging');
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
      });
    });

    canvasContainer.addEventListener('dragover', event => {
      event.preventDefault();
    });

    canvasContainer.addEventListener('drop', event => {
      event.preventDefault();
      let data;
      try {
        data = JSON.parse(event.dataTransfer.getData('application/json'));
      } catch {
        return;
      }
      if (!data || !data.type) return;

      const point = getWorkspacePoint(event);
      const def = getDef(data.type);
      const offsetX = def ? def.width / 2 : 20;
      const offsetY = def ? def.height / 2 : 30;

      if (data.type === 'breadboard') {
        addComponent('breadboard', { x: point.x - 100, y: point.y - 60 });
      } else {
        addComponent(data.type, {
          name: data.name,
          color: data.color,
          x: point.x - offsetX,
          y: point.y - offsetY
        });
      }
    });
  }

  // ==================== WIRE TOOL ====================

  function setActiveTool(tool) {
    state.activeTool = tool;
    document.querySelectorAll('.component-card').forEach(card => {
      card.classList.toggle(
        'active-tool',
        tool === 'wire' && card.dataset.type === 'wire'
      );
    });
    canvasContainer.style.cursor = tool === 'wire' ? 'crosshair' : 'default';
    const hint = $('#workspace-hint');
    if (hint) {
      hint.textContent =
        tool === 'wire'
          ? 'Click a pin or empty space, drag to connect. Escape to exit.'
          : 'Drag components from the library onto the workspace';
    }
  }

  canvasContainer.addEventListener('pointerdown', event => {
    if (
      event.target.closest('.placed-component') ||
      event.target.closest('.breadboard') ||
      event.target.closest('.wire-handle') ||
      event.target.closest('.wire-line') ||
      event.target.closest('.pin-terminal')
    ) {
      return;
    }

    if (state.activeTool === 'wire') {
      startWireDrawing(event);
      return;
    }

    setSelection(null, null);
  });

  // ==================== ZOOM ====================

  function updateZoom() {
    canvas.style.transform = `scale(${state.zoom})`;
    const label = $('#zoom-level');
    if (label) label.textContent = `${Math.round(state.zoom * 100)}%`;
  }

  function zoomIn() {
    state.zoom = clamp(state.zoom + 0.1, 0.3, 2);
    updateZoom();
  }

  function zoomOut() {
    state.zoom = clamp(state.zoom - 0.1, 0.3, 2);
    updateZoom();
  }

  function resetZoom() {
    state.zoom = 1;
    updateZoom();
  }

  // ==================== SIMULATION (visual only) ====================

  function runSimulation() {
    state.simRunning = true;
    $('#status-text').textContent = 'Running (visual preview only)';
    $('#status-dot').className = 'status-dot running';
    $('#btn-run').disabled = true;
    $('#btn-stop').disabled = false;
    log('Simulation started. Electrical simulation is not implemented yet.', 'info');
  }

  function stopSimulation() {
    state.simRunning = false;
    $('#status-text').textContent = 'Ready';
    $('#status-dot').className = 'status-dot idle';
    $('#btn-run').disabled = false;
    $('#btn-stop').disabled = true;
    log('Simulation stopped.', 'info');
  }

  function resetSimulation() {
    stopSimulation();
    document.querySelectorAll('.placed-component').forEach(element => {
      element.classList.remove('led-on');
    });
    log('Simulation reset.', 'info');
  }

  function log(message, type = 'info') {
    const output = $('#console-output');
    if (!output) return;
    const line = document.createElement('div');
    line.className = `log-line ${type}`;
    line.textContent = `[System] ${message}`;
    output.appendChild(line);
    output.scrollTop = output.scrollHeight;
  }

  // ==================== SAVE ====================

  function saveCircuit() {
    const data = {
      projectName: $('#project-name').value,
      components: state.components,
      wires: state.wires,
      hasBreadboard: state.hasBreadboard,
      breadboardPos: state.breadboardPos,
      breadboardRotation: state.breadboardRotation
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'virtual-iot-circuit.json';
    link.click();
    URL.revokeObjectURL(url);
    log('Circuit saved.', 'success');
  }

  // ==================== UI ====================

  function setupUI() {
    document.querySelectorAll('.category-toggle').forEach(button => {
      button.addEventListener('click', () => {
        if (button.disabled) return;
        button.classList.toggle('open');
      });
    });

    const search = $('#component-search');
    if (search) {
      search.addEventListener('input', event => {
        const query = event.target.value.toLowerCase();
        document.querySelectorAll('.component-card').forEach(card => {
          const name = (card.dataset.name || '').toLowerCase();
          card.style.display = name.includes(query) ? 'flex' : 'none';
        });
      });
    }

    const panelToggle = $('#btn-panel-toggle');
    if (panelToggle) {
      panelToggle.addEventListener('click', () => {
        $('#bottom-panel').classList.toggle('expanded');
      });
    }
  }

  function setupEvents() {
    $('#btn-undo').addEventListener('click', undo);
    $('#btn-redo').addEventListener('click', redo);
    $('#btn-rotate').addEventListener('click', rotateSelected);
    $('#btn-delete').addEventListener('click', deleteSelected);
    $('#btn-zoom-in').addEventListener('click', zoomIn);
    $('#btn-zoom-out').addEventListener('click', zoomOut);
    $('#btn-zoom-reset').addEventListener('click', resetZoom);
    $('#btn-run').addEventListener('click', runSimulation);
    $('#btn-stop').addEventListener('click', stopSimulation);
    $('#btn-reset').addEventListener('click', resetSimulation);
    $('#btn-save').addEventListener('click', saveCircuit);

    document.addEventListener('keydown', event => {
      const tag = event.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (event.key.toLowerCase() === 'r') rotateSelected();
      if (event.key === 'Delete' || event.key === 'Backspace') deleteSelected();
      if (event.key === 'Escape') {
        setActiveTool(null);
        setSelection(null, null);
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        undo();
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
      }
    });
  }

  function init() {
    setupLibraryDrag();
    setupEvents();
    setupUI();
    pushHistory();
    renderAll();
    updateProperties();
    updateZoom();
    updateSelectionActions();
    log('Virtual IoT Lab ready. Arduino Uno R3 and ESP32 DevKit available.');
  }

  init();
})();
