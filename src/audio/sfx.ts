// Efectos de sonido sintetizados con Web Audio API — no dependen de archivos
// de audio externos (no tenemos forma de generar/descargar audio real).

const STORAGE_KEY = "tacombate-sonido";

let ctx: AudioContext | null = null;
let habilitado = leerPreferencia();

function leerPreferencia(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

function guardarPreferencia(v: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, v ? "on" : "off");
  } catch {
    // almacenamiento no disponible; ignorar
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

// Llamar una vez ante el primer gesto del usuario para desbloquear audio en
// navegadores que requieren interacción antes de reproducir sonido.
export function desbloquearAudio() {
  getCtx();
}

export function sonidoHabilitado(): boolean {
  return habilitado;
}

export function alternarSonido(): boolean {
  habilitado = !habilitado;
  guardarPreferencia(habilitado);
  return habilitado;
}

interface Nota {
  freq: number;
  duracion: number;
  tipo?: OscillatorType;
  volumen?: number;
  retraso?: number;
}

function tono(n: Nota) {
  if (!habilitado) return;
  const c = getCtx();
  if (!c) return;
  const t0 = c.currentTime + (n.retraso ?? 0);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = n.tipo ?? "square";
  osc.frequency.setValueAtTime(n.freq, t0);
  const vol = n.volumen ?? 0.15;
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.duracion);
  osc.connect(gain).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + n.duracion + 0.03);
}

function secuencia(notas: Nota[]) {
  notas.forEach(tono);
}

export function sonidoClick() {
  tono({ freq: 440, duracion: 0.05, tipo: "square", volumen: 0.07 });
}

export function sonidoColocar() {
  tono({ freq: 300, duracion: 0.06, tipo: "square", volumen: 0.08 });
}

export function sonidoInvocar() {
  secuencia([
    { freq: 260, duracion: 0.09, tipo: "triangle", volumen: 0.14 },
    { freq: 440, duracion: 0.14, tipo: "triangle", volumen: 0.14, retraso: 0.07 },
  ]);
}

export function sonidoHechizo() {
  secuencia([
    { freq: 520, duracion: 0.07, tipo: "sine", volumen: 0.12 },
    { freq: 780, duracion: 0.09, tipo: "sine", volumen: 0.12, retraso: 0.05 },
    { freq: 1040, duracion: 0.14, tipo: "sine", volumen: 0.12, retraso: 0.1 },
  ]);
}

export function sonidoChispa() {
  secuencia([
    { freq: 900, duracion: 0.05, tipo: "sine", volumen: 0.09 },
    { freq: 1300, duracion: 0.06, tipo: "sine", volumen: 0.09, retraso: 0.04 },
  ]);
}

export function sonidoAtaque() {
  tono({ freq: 140, duracion: 0.15, tipo: "sawtooth", volumen: 0.18 });
}

export function sonidoDestruir() {
  secuencia([
    { freq: 220, duracion: 0.1, tipo: "sawtooth", volumen: 0.16 },
    { freq: 90, duracion: 0.22, tipo: "sawtooth", volumen: 0.16, retraso: 0.06 },
  ]);
}

export function sonidoDano() {
  tono({ freq: 110, duracion: 0.25, tipo: "sawtooth", volumen: 0.2 });
}

export function sonidoCurar() {
  secuencia([
    { freq: 500, duracion: 0.08, tipo: "sine", volumen: 0.12 },
    { freq: 700, duracion: 0.14, tipo: "sine", volumen: 0.12, retraso: 0.06 },
  ]);
}

export function sonidoCancelar() {
  tono({ freq: 300, duracion: 0.14, tipo: "square", volumen: 0.12 });
}

export function sonidoDescartar() {
  tono({ freq: 220, duracion: 0.08, tipo: "square", volumen: 0.08 });
}

export function sonidoTurno() {
  tono({ freq: 660, duracion: 0.1, tipo: "triangle", volumen: 0.1 });
}

export function sonidoVictoria() {
  secuencia([
    { freq: 523, duracion: 0.16, volumen: 0.15 },
    { freq: 659, duracion: 0.16, volumen: 0.15, retraso: 0.15 },
    { freq: 784, duracion: 0.16, volumen: 0.15, retraso: 0.3 },
    { freq: 1047, duracion: 0.35, volumen: 0.16, retraso: 0.45 },
  ]);
}

export function sonidoDerrota() {
  secuencia([
    { freq: 392, duracion: 0.22, tipo: "sawtooth", volumen: 0.14 },
    { freq: 330, duracion: 0.22, tipo: "sawtooth", volumen: 0.14, retraso: 0.2 },
    { freq: 262, duracion: 0.45, tipo: "sawtooth", volumen: 0.14, retraso: 0.4 },
  ]);
}
