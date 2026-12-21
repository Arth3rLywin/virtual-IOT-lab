
import { state, ui, getDef, escapeHTML, resolveColor } from '../state.js';
import { RESISTOR_BAND_COLORS } from '../component-definitions.js';
import { getPinWorldPosition } from '../circuit/breadboard.js';
import { simulationState } from '../simulation/simulation-state.js';

// RESISTOR

export function getResistorBands(resistance) {
  const r = Number(resistance);

  if (!Number.isFinite(r) || r <= 0) {
    return ['#dc2626', '#dc2626', '#78350f', '#d4af37'];
  }

  const exp = Math.floor(Math.log10(r));
  const scale = Math.pow(10, exp - 1);
  const digits = Math.max(10, Math.min(99, Math.round(r / scale)));

  return [
    RESISTOR_BAND_COLORS[Math.floor(digits / 10)] || '#dc2626',
    RESISTOR_BAND_COLORS[digits % 10] || '#dc2626',
    RESISTOR_BAND_COLORS[Math.max(0, Math.min(9, exp - 1))] || '#78350f',
    '#d4af37'
  ];
}

export function renderResistorSVG(component, def) {
  const bands = getResistorBands(
    component.resistance ?? def?.defaultResistance ?? 220
  );

  const gradId = `resBody-${component.id}`;
  const w = def?.width || 116;
  const h = def?.height || 36;

  return `
    <svg
      width="${w}"
      height="${h}"
      viewBox="0 0 ${w} ${h}"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ebd5b3"/>
          <stop offset="50%" stop-color="#cfa472"/>
          <stop offset="100%" stop-color="#9a6b3b"/>
        </linearGradient>
      </defs>

      <line
        x1="6" y1="18" x2="28" y2="18"
        stroke="#94a3b8"
        stroke-width="2.6"
        stroke-linecap="round"
      />

      <line
        x1="84" y1="18" x2="110" y2="18"
        stroke="#94a3b8"
        stroke-width="2.6"
        stroke-linecap="round"
      />

      <rect
        x="28" y="8"
        width="56" height="20"
        rx="7"
        fill="url(#${gradId})"
        stroke="#78350f"
        stroke-width="1.4"
      />

      <rect x="36" y="8" width="5" height="20" fill="${bands[0]}"/>
      <rect x="46" y="8" width="5" height="20" fill="${bands[1]}"/>
      <rect x="56" y="8" width="5" height="20" fill="${bands[2]}"/>
      <rect x="70" y="8" width="4.5" height="20" fill="${bands[3]}"/>

      <circle
        cx="6" cy="18" r="3.8"
        fill="#f8fafc"
        stroke="#475569"
        stroke-width="1.2"
      />

      <circle
        cx="110" cy="18" r="3.8"
        fill="#f8fafc"
        stroke="#475569"
        stroke-width="1.2"
      />
    </svg>
  `;
}

// SHARED PIN RENDERING

function renderHeaderPins(pins, color = '#eab308') {
  return (pins || []).map(pin => `
    <rect
      x="${pin.x - 3.5}"
      y="${pin.y - 3.5}"
      width="7"
      height="7"
      rx="1.2"
      fill="${color}"
      stroke="#0f172a"
      stroke-width="0.9"
    />

    <circle
      cx="${pin.x}"
      cy="${pin.y}"
      r="1.5"
      fill="#0f172a"
    />
  `).join('');
}

// SENSOR RENDERING

export function renderSensorSVG(component, def) {
  const w = def?.width || 72;
  const h = def?.height || 88;
  const pins = def?.pins || [];
  const pirGradId = `pirDome-${component.id}`;

  switch (component.type) {
    case 'dht11': {
      const pinLabels = pins.map(pin => `
        <text
          x="${pin.x}"
          y="${pin.y - 10}"
          text-anchor="middle"
          fill="#0f172a"
          font-size="7.5"
          font-weight="700"
          font-family="monospace"
        >${escapeHTML(pin.id)}</text>
      `).join('');

      return `
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
          <rect
            x="6" y="6"
            width="${w - 12}"
            height="${h - 14}"
            rx="4"
            fill="#2563eb"
            stroke="#1e3a8a"
            stroke-width="1.5"
          />

          <rect
            x="14" y="14"
            width="${w - 28}"
            height="52"
            rx="3"
            fill="#dbeafe"
            stroke="#64748b"
            stroke-width="1.2"
          />

          <path
            d="M18 22 H54 M18 29 H54 M18 36 H54 M18 43 H54 M18 50 H54 M18 57 H54"
            stroke="#475569"
            stroke-width="1.4"
          />

          <rect
            x="10" y="76"
            width="${w - 20}"
            height="18"
            rx="2"
            fill="#0f172a"
          />

          ${pinLabels}
          ${renderHeaderPins(pins, '#cbd5e1')}
        </svg>
      `;
    }

    case 'hc-sr04': {
      const pinLabels = pins.map(pin => `
        <text
          x="${pin.x}"
          y="${pin.y - 10}"
          text-anchor="middle"
          fill="#f8fafc"
          font-size="7.5"
          font-weight="700"
          font-family="monospace"
        >${escapeHTML(pin.id)}</text>
      `).join('');

      return `
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
          <rect
            x="2" y="4"
            width="${w - 4}"
            height="${h - 8}"
            rx="5"
            fill="#1d4ed8"
            stroke="#1e3a8a"
            stroke-width="1.6"
          />

          <circle cx="24" cy="31" r="15" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
          <circle cx="24" cy="31" r="10.5" fill="#334155"/>
          <circle cx="24" cy="31" r="4" fill="#0f172a"/>

          <circle cx="72" cy="31" r="15" fill="#cbd5e1" stroke="#475569" stroke-width="2"/>
          <circle cx="72" cy="31" r="10.5" fill="#334155"/>
          <circle cx="72" cy="31" r="4" fill="#0f172a"/>

          <rect x="42" y="22" width="12" height="16" rx="1.5" fill="#0f172a"/>
          <rect x="12" y="53" width="${w - 24}" height="16" rx="2" fill="#0f172a"/>

          ${pinLabels}
          ${renderHeaderPins(pins, '#e2e8f0')}
        </svg>
      `;
    }

    case 'hc-sr501': {
      const pinLabels = pins.map(pin => `
        <text
          x="${pin.x}"
          y="${pin.y - 10}"
          text-anchor="middle"
          fill="#334155"
          font-size="7.5"
          font-weight="700"
          font-family="monospace"
        >${escapeHTML(pin.id)}</text>
      `).join('');

      return `
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <radialGradient id="${pirGradId}" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="65%" stop-color="#f1f5f9"/>
              <stop offset="100%" stop-color="#cbd5e1"/>
            </radialGradient>
          </defs>

          <rect
            x="3" y="4"
            width="${w - 6}"
            height="${h - 8}"
            rx="6"
            fill="#e2e8f0"
            stroke="#64748b"
            stroke-width="1.5"
          />

          <circle
            cx="${w / 2}" cy="39" r="24"
            fill="url(#${pirGradId})"
            stroke="#94a3b8"
            stroke-width="1.5"
          />

          <circle
            cx="${w / 2}" cy="39" r="16"
            fill="none"
            stroke="#cbd5e1"
            stroke-width="1"
            stroke-dasharray="3 2"
          />

          <circle cx="15" cy="14" r="4" fill="#d97706" stroke="#78350f" stroke-width="0.9"/>
          <circle cx="${w - 15}" cy="14" r="4" fill="#d97706" stroke="#78350f" stroke-width="0.9"/>

          ${pinLabels}
          ${renderHeaderPins(pins, '#eab308')}
        </svg>
      `;
    }

    case 'soil-moisture': {
      const pinLabels = pins.map(pin => `
        <text
          x="${pin.x}"
          y="${pin.y + 13}"
          text-anchor="middle"
          fill="#f8fafc"
          font-size="7.5"
          font-weight="700"
          font-family="monospace"
        >${escapeHTML(pin.id)}</text>
      `).join('');

      return `
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
          <rect
            x="4" y="4"
            width="${w - 8}"
            height="42"
            rx="4"
            fill="#15803d"
            stroke="#14532d"
            stroke-width="1.5"
          />

          <path
            d="M12 46 H26 V154 Q26 158 22 158 H16 Q12 158 12 154 Z"
            fill="#166534"
            stroke="#14532d"
            stroke-width="1.4"
          />

          <path
            d="M38 46 H52 V154 Q52 158 48 158 H42 Q38 158 38 154 Z"
            fill="#166534"
            stroke="#14532d"
            stroke-width="1.4"
          />

          <rect x="16" y="64" width="6" height="74" rx="2" fill="#eab308" opacity="0.85"/>
          <rect x="42" y="64" width="6" height="74" rx="2" fill="#eab308" opacity="0.85"/>

          <circle cx="32" cy="34" r="6" fill="#0f172a"/>

          ${pinLabels}
          ${renderHeaderPins(pins, '#eab308')}
        </svg>
      `;
    }

    case 'ldr': {
      const pinLabels = pins.map(pin => `
        <text
          x="${pin.x}"
          y="${pin.y - 10}"
          text-anchor="middle"
          fill="#78350f"
          font-size="7.5"
          font-weight="700"
          font-family="monospace"
        >${escapeHTML(pin.id)}</text>
      `).join('');

      return `
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
          <line x1="16" y1="36" x2="16" y2="58" stroke="#94a3b8" stroke-width="2.2"/>
          <line x1="32" y1="36" x2="32" y2="58" stroke="#94a3b8" stroke-width="2.2"/>

          <circle
            cx="24" cy="23" r="15"
            fill="#f59e0b"
            stroke="#b45309"
            stroke-width="1.6"
          />

          <path
            d="M13 18 L20 23 L13 28 M20 23 L27 18 L20 23 M27 18 L35 23 L27 28 M20 23 L27 28 L35 23"
            fill="none"
            stroke="#78350f"
            stroke-width="1.6"
            stroke-linecap="round"
          />

          ${pinLabels}
          ${renderHeaderPins(pins, '#cbd5e1')}
        </svg>
      `;
    }

    case 'ir-obstacle': {
      return `
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
          <rect
            x="2" y="2"
            width="${w - 4}"
            height="${h - 4}"
            rx="4"
            fill="#0f172a"
            stroke="#334155"
            stroke-width="1.5"
          />

          <circle cx="20" cy="22" r="9" fill="#1e293b" stroke="#64748b" stroke-width="1.2"/>
          <circle cx="20" cy="22" r="5" fill="#e2e8f0"/>

          <circle cx="52" cy="22" r="9" fill="#1e293b" stroke="#64748b" stroke-width="1.2"/>
          <circle cx="52" cy="22" r="5" fill="#312e81"/>

          <circle cx="36" cy="11" r="2.6" fill="#22c55e"/>
          <circle cx="36" cy="21" r="2.6" fill="#ef4444"/>

          ${renderHeaderPins(pins, '#eab308')}
        </svg>
      `;
    }

    case 'bmp280': {
      const pinLabels = pins.map(pin => `
        <text
          x="${pin.x}"
          y="${pin.y - 8}"
          text-anchor="middle"
          fill="#e2e8f0"
          font-size="6.5"
          font-family="monospace"
        >${escapeHTML(pin.id)}</text>
      `).join('');

      return `
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
          <rect
            x="2" y="2"
            width="${w - 4}"
            height="${h - 4}"
            rx="4"
            fill="#312e81"
            stroke="#1e1b4b"
            stroke-width="1.5"
          />

          <rect
            x="20" y="9"
            width="24"
            height="18"
            rx="2"
            fill="#cbd5e1"
            stroke="#475569"
            stroke-width="1.2"
          />

          <circle cx="32" cy="18" r="4" fill="#334155"/>

          ${pinLabels}
          ${renderHeaderPins(pins, '#eab308')}
        </svg>
      `;
    }

    default: {
      return `
        <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
          <rect
            x="2" y="2"
            width="${w - 4}"
            height="${h - 4}"
            rx="6"
            fill="${def?.bodyColor || '#334155'}"
            stroke="#0f172a"
            stroke-width="1.5"
          />

          <text
            x="${w / 2}"
            y="${h / 2 + 3}"
            text-anchor="middle"
            fill="#f8fafc"
            font-size="9"
            font-weight="700"
          >${escapeHTML((component.type || 'SENSOR').toUpperCase())}</text>

          ${renderHeaderPins(pins, '#eab308')}
        </svg>
      `;
    }
  }
}

// LED RENDERING

export function renderLedSVG(color, id = 'default', isOn = false) {
  const gradId = `ledGlow-${id}`;
  const filterId = `ledLight-${id}`;

  return `
    <svg
      width="40"
      height="58"
      viewBox="0 0 40 58"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id="${gradId}" cx="38%" cy="30%" r="65%">
          <stop
            offset="0%"
            stop-color="#ffffff"
            stop-opacity="${isOn ? 1 : 0.75}"
          />
          <stop offset="45%" stop-color="${color}" stop-opacity="0.95"/>
          <stop offset="100%" stop-color="${color}" stop-opacity="0.75"/>
        </radialGradient>

        <filter
          id="${filterId}"
          x="-100%"
          y="-100%"
          width="300%"
          height="300%"
        >
          <feGaussianBlur stdDeviation="5" result="blur"/>
          <feMerge>
            <feMergeNode in="blur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>

      ${isOn ? `
        <ellipse
          cx="20"
          cy="19"
          rx="17"
          ry="17"
          fill="${color}"
          opacity="0.45"
          filter="url(#${filterId})"
        />
      ` : ''}

      <line
        x1="14" y1="29" x2="14" y2="56"
        stroke="#cbd5e1"
        stroke-width="2.2"
      />

      <line
        x1="27" y1="29" x2="27" y2="56"
        stroke="#94a3b8"
        stroke-width="2.2"
      />

      <rect
        x="8" y="27"
        width="24" height="5"
        rx="2"
        fill="#e2e8f0"
        stroke="#64748b"
        stroke-width="1"
      />

      <path
        class="led-body"
        d="M10 29 Q10 12 20 7 Q30 12 30 29 Z"
        fill="url(#${gradId})"
        stroke="${color}"
        stroke-width="1.5"
        ${isOn ? `filter="url(#${filterId})"` : ''}
      />
    </svg>
  `;
}


export function renderBoardSVG(component, def) {
  const w = def?.width || 220;
  const h = def?.height || 160;
  const pins = def?.pins || [];

  if (component.type === 'esp32-devkit') {
    const leftLabels = pins.filter(p => p.side === 'left').map(p =>
      `<text x="${p.x + 9}" y="${p.y + 3}" text-anchor="start" fill="#e2e8f0" font-size="7" font-family="monospace">${escapeHTML(p.label || p.id)}</text>`
    ).join('');

    const rightLabels = pins.filter(p => p.side === 'right').map(p =>
      `<text x="${p.x - 9}" y="${p.y + 3}" text-anchor="end" fill="#e2e8f0" font-size="7" font-family="monospace">${escapeHTML(p.label || p.id)}</text>`
    ).join('');

    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
        <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="8" fill="#1e293b" stroke="#0f172a" stroke-width="1.8"/>
        <rect x="52" y="10" width="96" height="58" rx="4" fill="#cbd5e1" stroke="#475569" stroke-width="1.5"/>
        <rect x="66" y="22" width="68" height="34" rx="2" fill="#94a3b8"/>
        <rect x="60" y="112" width="80" height="72" rx="4" fill="#0f172a" stroke="#64748b" stroke-width="1.5"/>
        <text x="100" y="146" text-anchor="middle" fill="#f8fafc" font-size="11" font-weight="700">ESP32</text>
        <text x="100" y="162" text-anchor="middle" fill="#94a3b8" font-size="8">WROOM-32</text>
        <rect x="76" y="215" width="48" height="22" rx="2" fill="#334155" stroke="#64748b" stroke-width="1"/>
        <circle cx="88" cy="226" r="3" fill="#22c55e"/>
        <circle cx="112" cy="226" r="3" fill="#ef4444"/>
        <rect x="${w / 2 - 22}" y="${h - 20}" width="44" height="20" rx="2" fill="#e2e8f0" stroke="#475569" stroke-width="1.4"/>
        ${leftLabels}
        ${rightLabels}
        ${renderHeaderPins(pins, '#eab308')}
      </svg>
    `;
  }

  const topLabels = pins.filter(p => p.side === 'top').map(p =>
    `<text x="${p.x}" y="${p.y + 13}" text-anchor="middle" fill="#f8fafc" font-size="6.8" font-family="monospace">${escapeHTML(p.label || p.id)}</text>`
  ).join('');

  const bottomLabels = pins.filter(p => p.side === 'bottom').map(p =>
    `<text x="${p.x}" y="${p.y - 8}" text-anchor="middle" fill="#f8fafc" font-size="6.8" font-family="monospace">${escapeHTML(p.label || p.id)}</text>`
  ).join('');

  return `
    <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="10" fill="#008184" stroke="#005f61" stroke-width="2"/>
      <rect x="0" y="66" width="34" height="68" rx="3" fill="#cbd5e1" stroke="#475569" stroke-width="1.6"/>
      <rect x="8" y="76" width="24" height="48" fill="#94a3b8"/>
      <rect x="48" y="34" width="22" height="32" rx="2" fill="#0f172a"/>
      <rect x="116" y="78" width="96" height="34" rx="2" fill="#0f172a" stroke="#334155" stroke-width="1.4"/>
      <text x="164" y="99" text-anchor="middle" fill="#e2e8f0" font-size="9.5" font-weight="700">ATMEGA328P</text>
      <circle cx="278" cy="112" r="4.5" fill="#22c55e"/>
      <circle cx="278" cy="128" r="4.5" fill="#f59e0b"/>
      <text x="164" y="144" text-anchor="middle" fill="#e0f2fe" font-size="13" font-weight="700">ARDUINO UNO</text>
      ${topLabels}
      ${bottomLabels}
      ${renderHeaderPins(pins, '#0f172a')}
    </svg>
  `;
}


// PIN TERMINALS AND INTERACTIONS

export function attachPinTerminals(element, component, def, hooks = {}) {
  if (!def.pins || !def.pins.length) return;

  const pinLayer = document.createElement('div');
  pinLayer.className = 'pin-terminal-layer';

  pinLayer.style.cssText = `
    position: absolute;
    left: 0;
    top: 0;
    width: ${def.width}px;
    height: ${def.height}px;
    pointer-events: none;
  `;

  def.pins.forEach(pin => {
    const terminal = document.createElement('button');

    terminal.type = 'button';
    terminal.className = 'pin-terminal';

    terminal.dataset.componentId = component.id;
    terminal.dataset.pinId = pin.id;

    terminal.style.cssText = `
      position: absolute;
      left: ${pin.x - 7}px;
      top: ${pin.y - 7}px;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      border: 2px solid transparent;
      background: transparent;
      padding: 0;
      pointer-events: auto;
      cursor: crosshair;
      z-index: 4;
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

      if (state.activeTool === 'wire' && hooks.startWireDrawingAt) {
        const world = getPinWorldPosition(component, pin);

        if (!ui.pointerOperation || ui.pointerOperation.type !== 'drawing-wire') {
          hooks.startWireDrawingAt(world, {
            componentId: component.id,
            pinId: pin.id
          });
        }

        return;
      }

      if (hooks.setSelection) {
        hooks.setSelection(component.id, {
          componentId: component.id,
          pinId: pin.id
        });
      }
    });

    pinLayer.appendChild(terminal);
  });

  element.appendChild(pinLayer);
}

// MAIN COMPONENT RENDERER

export function renderComponents(componentsLayer, hooks = {}) {
  componentsLayer.innerHTML = '';

  state.components.forEach(component => {
    const def = getDef(component.type);
    const element = document.createElement('div');

    element.className = 'placed-component';

    if (def?.category === 'board') {
      element.classList.add('board-component');
    }

    if (def?.category === 'sensor') {
      element.classList.add('sensor-component');
    }

    element.dataset.id = component.id;
    element.style.left = `${component.x}px`;
    element.style.top = `${component.y}px`;

    if (def && def.width && def.height) {
      element.style.width = `${def.width}px`;
      element.style.height = `${def.height}px`;
    }

    element.style.transform = `rotate(${component.rotation || 0}deg)`;
    element.style.transformOrigin = 'center center';
    element.style.zIndex = '3';

    const isSelected =
      state.selectedId === component.id && !state.selectedPin;

    if (isSelected) {
      element.classList.add('selected');
    }

    // Resistor
    if (component.type === 'resistor' || def?.category === 'passive') {
      const ohms =
        component.resistance ?? def.defaultResistance ?? 220;

      element.innerHTML = `
        ${renderResistorSVG(component, def)}
        <span class="component-label">
          ${escapeHTML(`${component.name} (${ohms} Ω)`)}
        </span>
      `;
    }

    // LED
    else if (component.type === 'led' || def?.category === 'led') {
      const ledResult = simulationState.ledResults.get(component.id);
      const isOn =
        simulationState.running && ledResult?.on === true;

      if (isOn) {
        element.classList.add('led-on');
      }

      element.innerHTML = `
        ${renderLedSVG(resolveColor(component.color), component.id, isOn)}
        <span class="component-label">
          ${escapeHTML(component.name)}
        </span>
      `;
    }

    // Sensors
    else if (def?.category === 'sensor') {
      element.innerHTML = `
        ${renderSensorSVG(component, def)}
        <span class="component-label">
          ${escapeHTML(component.name)}
        </span>
      `;
    }

    // Boards
    else if (def?.category === 'board') {
      element.innerHTML = `
        ${renderBoardSVG(component, def)}
        <span class="component-label">
          ${escapeHTML(component.name)}
        </span>
      `;
    }

    // Other components
    else {
      element.innerHTML = `
        <span class="component-label">
          ${escapeHTML(component.name)}
        </span>
      `;
    }

    if (def) {
      attachPinTerminals(element, component, def, hooks);
    }

    // Component pointer interaction
    element.addEventListener('pointerdown', event => {
      if (
        state.activeTool === 'wire' ||
        event.target.closest('.pin-terminal, .rotate-handle')
      ) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (hooks.setSelection) {
        hooks.setSelection(component.id, null);
      }

      ui.pointerOperation = {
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
