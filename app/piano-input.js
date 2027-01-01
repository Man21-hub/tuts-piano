import { createBleMidiParser } from './ble-midi.js';

const MIDI_SERVICE = '03b80e5a-ede8-4b33-a751-6ce34ec4c700';
const MIDI_CHAR = '7772e5db-3868-4112-a1a9-f2669d106bf3';

// Sambungan ke piano sebenar. Panggil onNote(midi, velocity); velocity 0 = key dilepas.
export class PianoInput {
  constructor({ onNote, onStatus }) {
    this.onNote = onNote;
    this.onStatus = onStatus;
    this.device = null;
    this.access = null;
    this.handle = (status, a, b) => {
      const type = status & 0xf0;
      if (type === 0x90) this.onNote(a, b);
      else if (type === 0x80) this.onNote(a, 0);
    };
    this.onDrop = () => this.reconnect();
  }

  async connectBluetooth(showAll = false) {
    if (!navigator.bluetooth) throw new Error('Browser ini tiada Web Bluetooth. Guna Chrome atau Edge.');
    let device;
    try {
      device = await navigator.bluetooth.requestDevice(showAll
        ? { acceptAllDevices: true, optionalServices: [MIDI_SERVICE] }
        : { filters: [{ services: [MIDI_SERVICE] }] });
    } catch (e) {
      if (e.name === 'NotFoundError') return false; // pengguna tutup senarai
      throw e;
    }
    this.disconnect();
    this.device = device;
    this.onStatus('connecting', device.name || 'Piano');
    try {
      await this.openGatt(device);
    } catch (e) {
      this.disconnect();
      if (e.name === 'NotFoundError') {
        throw new Error(`“${device.name || 'Peranti ini'}” tidak menghantar MIDI melalui Bluetooth. Kemungkinan Bluetoothnya untuk audio sahaja. Cuba kabel USB.`);
      }
      throw new Error('Gagal menyambung. Pastikan piano hidup, dekat, dan tidak sedang disambung ke telefon.');
    }
    device.addEventListener('gattserverdisconnected', this.onDrop);
    return true;
  }

  async openGatt(device) {
    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(MIDI_SERVICE);
    const ch = await service.getCharacteristic(MIDI_CHAR);
    const parse = createBleMidiParser(this.handle);
    ch.addEventListener('characteristicvaluechanged', e => {
      const v = e.target.value;
      if (this.device === device) parse(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    });
    await ch.startNotifications();
    this.char = ch; // simpan rujukan supaya tidak dibuang garbage collector
    if (this.device === device) this.onStatus('connected', device.name || 'Piano Bluetooth');
  }

  async reconnect() {
    const device = this.device;
    if (!device) return;
    for (let n = 0; n < 5 && this.device === device; n++) {
      this.onStatus('connecting', device.name || 'Piano');
      try { await this.openGatt(device); return; }
      catch { await new Promise(r => setTimeout(r, 1500)); }
    }
    if (this.device === device) this.disconnect();
  }

  async connectUsb() {
    if (!navigator.requestMIDIAccess) throw new Error('Browser ini tiada Web MIDI. Guna Chrome atau Edge.');
    let access;
    try { access = await navigator.requestMIDIAccess(); }
    catch { throw new Error('Akses MIDI tidak dibenarkan. Klik ikon di sebelah alamat web dan benarkan MIDI.'); }
    this.disconnect();
    this.access = access;
    const refresh = () => {
      if (this.access !== access) return;
      const inputs = [...access.inputs.values()].filter(i => i.state === 'connected');
      for (const input of inputs) {
        input.onmidimessage = e => { if (e.data.length > 1) this.handle(e.data[0], e.data[1], e.data[2] ?? 0); };
      }
      if (inputs.length) this.onStatus('connected', inputs.map(i => i.name).join(', '));
      else this.onStatus('waiting', 'Menunggu piano USB');
    };
    access.onstatechange = refresh;
    refresh();
    return access.inputs.size > 0;
  }

  // Sambung semula USB secara automatik jika sudah pernah dibenarkan.
  async autoUsb() {
    try {
      const p = await navigator.permissions.query({ name: 'midi' });
      if (p.state !== 'granted') return;
      const access = await navigator.requestMIDIAccess();
      if (access.inputs.size && !this.device) await this.connectUsb();
    } catch { /* tiada sokongan: pengguna boleh sambung sendiri */ }
  }

  disconnect() {
    const d = this.device;
    this.device = null;
    if (d) {
      d.removeEventListener('gattserverdisconnected', this.onDrop);
      d.gatt.disconnect();
    }
    if (this.access) {
      this.access.onstatechange = null;
      for (const i of this.access.inputs.values()) i.onmidimessage = null;
      this.access = null;
    }
    this.onStatus('off', '');
  }
}
