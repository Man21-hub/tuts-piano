// Penghurai paket Bluetooth LE MIDI. Satu paket boleh ada banyak mesej.
// Susunan: [header][timestamp][status][data...] dengan running status dibenarkan.
export function createBleMidiParser(onMessage) {
  let inSysex = false; // SysEx boleh bersambung merentas paket
  return bytes => {
    let running = 0;
    let i = 1; // langkau header
    while (i < bytes.length) {
      if (bytes[i] & 0x80) {
        i++; // timestamp
        if (i >= bytes.length) break;
        if (bytes[i] & 0x80) {
          const status = bytes[i++];
          if (status >= 0xf8) continue;           // real-time (clock, active sensing)
          inSysex = status === 0xf0;
          if (status >= 0xf0) {                   // system common
            running = 0;
            if (status === 0xf2) i += 2;
            else if (status === 0xf1 || status === 0xf3) i += 1;
            continue;
          }
          running = status;
        }
      }
      if (inSysex || !running) { i++; continue; }
      const size = (running & 0xe0) === 0xc0 ? 1 : 2;
      if (i + size > bytes.length) break;
      onMessage(running, bytes[i], size === 2 ? bytes[i + 1] : 0);
      i += size;
    }
  };
}
