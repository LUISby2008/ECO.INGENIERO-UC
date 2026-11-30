const CONFIG_JUEGO = {
  metaReciclaje: 12,        
  vidasTotales: 3,         
  basuraSimultanea: 5,      
  velocidadCaminar: 3.6,    
  velocidadEscalar: 3.0,   
  fuerzaSalto: -10.2,       
  gravedad: 0.48,         
  puntosAcierto: 100,       
  penalizacionError: 25    
};
const CATEGORIAS = {
  ewaste: {
    id: 'ewaste',
    nombre: 'Electrónicos',
    color: '#e53935',
    borde: '#991b1b',
    etiqueta: 'RAEE',
    items: [
      { nombre: 'Celular viejo', icono: '📱' },
      { nombre: 'Pila usada', icono: '🔋' },
      { nombre: 'Foco quemado', icono: '💡' }
    ]
  },
  plastic: {
    id: 'plastic',
    nombre: 'Plástico',
    color: '#fb8c00',
    borde: '#9a3412',
    etiqueta: 'PLÁSTICO',
    items: [
      { nombre: 'Botella plástica', icono: '🧴' },
      { nombre: 'Bolsa plástica', icono: '🛍️' }
    ]
  },
  metal: {
    id: 'metal',
    nombre: 'Metal',
    color: '#fdd835',
    borde: '#a16207',
    etiqueta: 'METAL',
    items: [
      { nombre: 'Lata de refresco', icono: '🥫' },
      { nombre: 'Aerosol vacío', icono: '🧯' }
    ]
  },
  glass: {
    id: 'glass',
    nombre: 'Vidrio',
    color: '#43a047',
    borde: '#166534',
    etiqueta: 'VIDRIO',
    items: [
      { nombre: 'Botella de vidrio', icono: '🍾' },
      { nombre: 'Frasco de vidrio', icono: '🫙' }
    ]
  },
  paper: {
    id: 'paper',
    nombre: 'Papel/Cartón',
    color: '#1e88e5',
    borde: '#1e3a8a',
    etiqueta: 'PAPEL',
    items: [
      { nombre: 'Periódico viejo', icono: '📰' },
      { nombre: 'Caja de cartón', icono: '📦' }
    ]
  },
  organic: {
    id: 'organic',
    nombre: 'Orgánico',
    color: '#546e7a',
    borde: '#263238',
    etiqueta: 'ORGÁNICO',
    items: [
      { nombre: 'Cáscara de plátano', icono: '🍌' },
      { nombre: 'Resto de manzana', icono: '🍎' },
      { nombre: 'Espina de pescado', icono: '🐟' }
    ]
  }
};

// ============================================================================
// SISTEMA DE AUDIO SINTETIZADO (Web Audio API - No requiere archivos MP3)
// ============================================================================
class AudioControlador {
  constructor() {
    this.ctx = null;
  }

  iniciar() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  tono(freq, tipo, duracion, vol = 0.12, deslizar = null) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = tipo;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    if (deslizar) {
      osc.frequency.exponentialRampToValueAtTime(deslizar, this.ctx.currentTime + duracion);
    }
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duracion);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duracion);
  }

  salto() { this.tono(260, 'square', 0.14, 0.08, 520); }
  recoger() { this.tono(520, 'triangle', 0.12, 0.14, 780); }
  acierto() {
    this.tono(587, 'sine', 0.12, 0.15);
    setTimeout(() => this.tono(880, 'sine', 0.22, 0.15), 90);
  }
  error() { this.tono(180, 'sawtooth', 0.25, 0.12, 110); }
  caida() { this.tono(300, 'sawtooth', 0.4, 0.14, 75); }
  victoria() {
    [523, 659, 784, 1046].forEach((n, i) => {
      setTimeout(() => this.tono(n, 'triangle', 0.22, 0.15), i * 110);
    });
  }
}

// ============================================================================
// DISEÑO DEL MAPA ESTÁTICO (Plataformas, Escaleras, Tachos y Puntos de Basura)
// ============================================================================
const PLATAFORMAS = [
  // Nivel Inferior (Base izquierda, pilares centrales y base derecha)
  { x: 0,   y: 495, w: 350, h: 45 },
  { x: 395, y: 465, w: 55,  h: 75 },
  { x: 495, y: 430, w: 55,  h: 110 },
  { x: 595, y: 395, w: 55,  h: 145 },
  { x: 775, y: 495, w: 185, h: 45 },

  // Torre central alta con repisas laterales (como el mapa de referencia)
  { x: 700, y: 145, w: 50,  h: 395, solida: true },
  { x: 750, y: 270, w: 75,  h: 26 },
  { x: 750, y: 395, w: 75,  h: 26 },

  // Nivel Medio-Bajo Izquierdo
  { x: 45,  y: 375, w: 230, h: 28 },

  // Nivel Medio-Alto Izquierdo
  { x: 35,  y: 245, w: 220, h: 28 },

  // Isla Superior Izquierda
  { x: 15,  y: 115, w: 145, h: 28 },

  // Plataforma Superior Central (con desnivel)
  { x: 205, y: 115, w: 265, h: 28 },
  { x: 470, y: 145, w: 180, h: 28 },

  // Plataforma Flotante Centro-Izquierda
  { x: 290, y: 245, w: 140, h: 28 },

  // Plataforma Centro-Derecha escalonada
  { x: 345, y: 335, w: 145, h: 28 },
  { x: 490, y: 300, w: 175, h: 28 },

  // Sector Derecho (3 niveles)
  { x: 790, y: 115, w: 160, h: 28 },
  { x: 830, y: 245, w: 120, h: 28 },
  { x: 835, y: 375, w: 115, h: 28 }
];

const ESCALERAS = [
  { x: 155, yTop: 375, yBottom: 495, w: 30 }, // Base izq -> Medio-bajo izq
  { x: 75,  yTop: 245, yBottom: 375, w: 30 }, // Medio-bajo izq -> Medio-alto izq
  { x: 335, yTop: 115, yBottom: 245, w: 30 }, // Flotante centro -> Superior centro
  { x: 668, yTop: 145, yBottom: 430, w: 30 }, // Escalera larga junto a torre central
  { x: 885, yTop: 115, yBottom: 245, w: 30 }  // Medio derecho -> Superior derecho
];

// Los 6 Tachos distribuidos estratégicamente en las plataformas
const TACHOS = [
  { categoria: 'ewaste',  x: 35,  y: 451, w: 34, h: 44 }, // Rojo - Abajo Izquierda
  { categoria: 'plastic', x: 215, y: 331, w: 34, h: 44 }, // Naranja - Medio-Bajo Izquierda
  { categoria: 'glass',   x: 415, y: 71,  w: 34, h: 44 }, // Verde - Arriba Centro
  { categoria: 'metal',   x: 605, y: 256, w: 34, h: 44 }, // Amarillo - Centro-Derecha
  { categoria: 'paper',   x: 805, y: 71,  w: 34, h: 44 }, // Azul - Arriba Derecha
  { categoria: 'organic', x: 905, y: 451, w: 34, h: 44 }  // Gris - Abajo Derecha
];

// Coordenadas válidas sobre plataformas donde aparecerá basura aleatoria
const PUNTOS_SPAWN_BASURA = [
  { x: 270, y: 468 }, { x: 120, y: 348 }, { x: 165, y: 218 },
  { x: 65,  y: 88  }, { x: 245, y: 88  }, { x: 560, y: 118 },
  { x: 360, y: 218 }, { x: 390, y: 308 }, { x: 525, y: 273 },
  { x: 915, y: 88  }, { x: 875, y: 218 }, { x: 880, y: 348 },
  { x: 815, y: 468 }, { x: 775, y: 243 }, { x: 775, y: 368 }
];

// Decoraciones ambientales (hongos, rocas, arbustos)
const DECORACIONES = [
  { tipo: 'cartel', x: 105, y: 495 },
  { tipo: 'hongo',  x: 240, y: 495 },
  { tipo: 'roca',   x: 130, y: 245 },
  { tipo: 'hongo',  x: 115, y: 115 },
  { tipo: 'roca',   x: 385, y: 115 },
  { tipo: 'hongo',  x: 530, y: 145 },
  { tipo: 'roca',   x: 420, y: 335 },
  { tipo: 'hongo',  x: 845, y: 115 },
  { tipo: 'roca',   x: 830, y: 495 }
];

// ============================================================================
// CLASE PRINCIPAL DEL JUEGO (GameControlador)
// ============================================================================
class EcoIngenieroGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.audio = new AudioControlador();

    // Estado general
    this.estado = 'START'; // START, PLAYING, PAUSED, GAMEOVER
    this.nombreJugador = 'Estudiante_UC';
    this.puntaje = 0;
    this.reciclados = 0;
    this.vidas = CONFIG_JUEGO.vidasTotales;
    this.tiempoSegundos = 0;
    this.ultimoTickTiempo = 0;
    this.toastTimer = null;

    // Nubes decorativas en movimiento
    this.nubes = [
      { x: 120, y: 55,  s: 1.0, v: 0.22 },
      { x: 430, y: 75,  s: 0.85, v: 0.16 },
      { x: 710, y: 48,  s: 1.15, v: 0.25 }
    ];

    // Controles de teclado
    this.teclas = {};
    this.basurasActivas = [];
    this.particulas = [];

    this.reiniciarJugador();
    this.configurarEventos();
    this.buclePrincipal = this.buclePrincipal.bind(this);
    requestAnimationFrame(this.buclePrincipal);
  }

  reiniciarJugador() {
    this.player = {
      x: 185,
      y: 440,
      w: 28,
      h: 40,
      vx: 0,
      vy: 0,
      enSuelo: false,
      enEscalera: false,
      direccion: 1, // 1 = derecha, -1 = izquierda
      animFrame: 0,
      objetoCargado: null,
      invulnerable: 0,
      cooldownDrop: 0
    };
  }

  iniciarPartida() {
    this.audio.iniciar();
    const input = document.getElementById('input-player-name').value.trim();
    this.nombreJugador = input || 'Ing_Continental';
    document.getElementById('hud-player-name').textContent = this.nombreJugador;

    this.puntaje = 0;
    this.reciclados = 0;
    this.vidas = CONFIG_JUEGO.vidasTotales;
    this.tiempoSegundos = 0;
    this.ultimoTickTiempo = performance.now();
    this.basurasActivas = [];
    this.particulas = [];

    this.reiniciarJugador();
    for (let i = 0; i < CONFIG_JUEGO.basuraSimultanea; i++) {
      this.generarBasuraAleatoria();
    }

    this.actualizarHUD();
    this.estado = 'PLAYING';
    document.getElementById('modal-start').classList.add('hidden');
    document.getElementById('modal-pause').classList.add('hidden');
    document.getElementById('modal-gameover').classList.add('hidden');
  }

  configurarEventos() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (this.estado === 'PLAYING') e.preventDefault();
      }
      this.teclas[e.code] = true;

      // Soltar objeto cargado con tecla Q
      if (e.code === 'KeyQ' && this.estado === 'PLAYING' && this.player.objetoCargado) {
        this.soltarObjetoCargado();
      }

      // Pausar con Escape o P
      if ((e.code === 'Escape' || e.code === 'KeyP') && (this.estado === 'PLAYING' || this.estado === 'PAUSED')) {
        this.alternarPausa();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.teclas[e.code] = false;
    });

    document.getElementById('btn-start').addEventListener('click', () => this.iniciarPartida());
    document.getElementById('input-player-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.iniciarPartida();
    });

    document.getElementById('btn-pause').addEventListener('click', () => this.alternarPausa());
    document.getElementById('btn-resume').addEventListener('click', () => this.alternarPausa());
    document.getElementById('btn-restart-pause').addEventListener('click', () => this.iniciarPartida());
    document.getElementById('btn-restart-over').addEventListener('click', () => this.iniciarPartida());
  }

  alternarPausa() {
    if (this.estado === 'PLAYING') {
      this.estado = 'PAUSED';
      document.getElementById('modal-pause').classList.remove('hidden');
    } else if (this.estado === 'PAUSED') {
      this.estado = 'PLAYING';
      this.ultimoTickTiempo = performance.now();
      document.getElementById('modal-pause').classList.add('hidden');
    }
  }

  mostrarMensaje(texto, tipo = 'ok') {
    const toast = document.getElementById('toast-msg');
    toast.textContent = texto;
    toast.className = `toast ${tipo}`;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      toast.classList.add('hidden');
    }, 2000);
  }

  generarBasuraAleatoria() {
    // Filtrar puntos ocupados
    const libres = PUNTOS_SPAWN_BASURA.filter(pt =>
      !this.basurasActivas.some(b => Math.hypot(b.x - pt.x, b.y - pt.y) < 30)
    );
    if (libres.length === 0) return;

    const punto = libres[Math.floor(Math.random() * libres.length)];
    const keys = Object.keys(CATEGORIAS);
    const catKey = keys[Math.floor(Math.random() * keys.length)];
    const cat = CATEGORIAS[catKey];
    const item = cat.items[Math.floor(Math.random() * cat.items.length)];

    this.basurasActivas.push({
      x: punto.x,
      y: punto.y,
      w: 24,
      h: 24,
      categoria: catKey,
      nombre: item.nombre,
      icono: item.icono,
      flotacion: Math.random() * Math.PI * 2
    });
  }

  soltarObjetoCargado() {
    if (!this.player.objetoCargado) return;
    this.basurasActivas.push({
      x: this.player.x + 2,
      y: this.player.y + 14,
      w: 24,
      h: 24,
      categoria: this.player.objetoCargado.categoria,
      nombre: this.player.objetoCargado.nombre,
      icono: this.player.objetoCargado.icono,
      flotacion: 0
    });
    this.player.objetoCargado = null;
    this.player.cooldownDrop = 45;
    this.actualizarHUD();
    this.mostrarMensaje('Soltaste el residuo', 'err');
  }

  crearParticulas(x, y, color) {
    for (let i = 0; i < 14; i++) {
      this.particulas.push({
        x, y,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 1) * 6,
        vida: 30,
        color
      });
    }
  }

  actualizarLogica(ahora) {
    // Mover nubes siempre
    this.nubes.forEach(n => {
      n.x += n.v;
      if (n.x > this.canvas.width + 80) n.x = -90;
    });

    if (this.estado !== 'PLAYING') return;

    // Cronómetro
    if (ahora - this.ultimoTickTiempo >= 1000) {
      this.tiempoSegundos++;
      this.ultimoTickTiempo = ahora;
      this.actualizarHUD();
    }

    const p = this.player;
    if (p.invulnerable > 0) p.invulnerable--;
    if (p.cooldownDrop > 0) p.cooldownDrop--;

    // Movimiento Horizontal
    const izq = this.teclas['ArrowLeft'] || this.teclas['KeyA'];
    const der = this.teclas['ArrowRight'] || this.teclas['KeyD'];
    const arr = this.teclas['ArrowUp'] || this.teclas['KeyW'];
    const aba = this.teclas['ArrowDown'] || this.teclas['KeyS'];
    const saltar = this.teclas['Space'];

    if (izq) {
      p.vx = -CONFIG_JUEGO.velocidadCaminar;
      p.direccion = -1;
    } else if (der) {
      p.vx = CONFIG_JUEGO.velocidadCaminar;
      p.direccion = 1;
    } else {
      p.vx = 0;
    }

    // Detección de Escaleras
    const centroX = p.x + p.w / 2;
    const piesY = p.y + p.h;
    const escaleraCerca = ESCALERAS.find(esc =>
      Math.abs(centroX - (esc.x + esc.w / 2)) < 18 &&
      piesY >= esc.yTop &&
      p.y <= esc.yBottom
    );

    if (escaleraCerca && (arr || aba)) {
      p.enEscalera = true;
      p.enSuelo = false;
    } else if (!escaleraCerca) {
      p.enEscalera = false;
    }

    if (p.enEscalera) {
      p.vy = 0;
      if (arr) p.y -= CONFIG_JUEGO.velocidadEscalar;
      if (aba) p.y += CONFIG_JUEGO.velocidadEscalar;
      if (saltar) {
        p.enEscalera = false;
        p.vy = CONFIG_JUEGO.fuerzaSalto * 0.85;
        this.audio.salto();
      }
    } else {
      // Salto normal
      if (saltar && p.enSuelo) {
        p.vy = CONFIG_JUEGO.fuerzaSalto;
        p.enSuelo = false;
        this.audio.salto();
      }
      p.vy += CONFIG_JUEGO.gravedad;
    }

    // Aplicar desplazamiento horizontal y colisión con torre sólida
    p.x += p.vx;
    if (p.x < 0) p.x = 0;
    if (p.x + p.w > this.canvas.width) p.x = this.canvas.width - p.w;

    PLATAFORMAS.forEach(plat => {
      if (plat.solida && this.colisionRect(p, plat)) {
        if (p.vx > 0) p.x = plat.x - p.w;
        if (p.vx < 0) p.x = plat.x + plat.w;
      }
    });

    // Aplicar desplazamiento vertical y aterrizaje en plataformas
    const piesPrevios = p.y + p.h;
    p.y += p.vy;
    p.enSuelo = false;

    if (!p.enEscalera && p.vy >= 0) {
      PLATAFORMAS.forEach(plat => {
        const piesActuales = p.y + p.h;
        const dentroX = (p.x + p.w - 5) > plat.x && (p.x + 5) < (plat.x + plat.w);
        if (dentroX && piesPrevios <= plat.y + 10 && piesActuales >= plat.y) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.enSuelo = true;
        }
      });
    }

    // Animación de pasos
    if (Math.abs(p.vx) > 0 || (p.enEscalera && (arr || aba))) {
      p.animFrame += 0.22;
    } else {
      p.animFrame = 0;
    }

    // Caída al vacío (pierde 1 vida y reaparece arriba)
    if (p.y > this.canvas.height + 20) {
      this.audio.caida();
      this.vidas--;
      this.actualizarHUD();
      if (this.vidas <= 0) {
        this.finalizarJuego(false);
        return;
      } else {
        this.mostrarMensaje('¡Cuidado con los abismos! -1 ❤️', 'err');
        const objGuardado = p.objetoCargado;
        this.reiniciarJugador();
        this.player.objetoCargado = objGuardado;
        this.player.invulnerable = 75;
      }
    }

    // Recoger basura del suelo
    if (!p.objetoCargado && p.cooldownDrop === 0) {
      const idx = this.basurasActivas.findIndex(b => this.colisionRect(p, b));
      if (idx !== -1) {
        const recogida = this.basurasActivas.splice(idx, 1)[0];
        p.objetoCargado = recogida;
        this.audio.recoger();
        const catInfo = CATEGORIAS[recogida.categoria];
        this.mostrarMensaje(`Recogiste: ${recogida.nombre} → Tacho ${catInfo.nombre}`, 'ok');
        this.actualizarHUD();
      }
    }

    // Depositar basura en los tachos
    if (p.objetoCargado) {
      const tachoTocado = TACHOS.find(t => this.colisionRect(p, t));
      if (tachoTocado) {
        if (tachoTocado.categoria === p.objetoCargado.categoria) {
          // ¡Acierto!
          this.audio.acierto();
          this.puntaje += CONFIG_JUEGO.puntosAcierto;
          this.reciclados++;
          const catInfo = CATEGORIAS[tachoTocado.categoria];
          this.crearParticulas(tachoTocado.x + 17, tachoTocado.y, catInfo.color);
          this.mostrarMensaje(`¡Correcto! +${CONFIG_JUEGO.puntosAcierto} pts (${catInfo.nombre})`, 'ok');
          p.objetoCargado = null;
          this.generarBasuraAleatoria();
          this.actualizarHUD();

          if (this.reciclados >= CONFIG_JUEGO.metaReciclaje) {
            this.finalizarJuego(true);
            return;
          }
        } else if (p.invulnerable === 0) {
          // Tacho equivocado
          this.audio.error();
          this.puntaje = Math.max(0, this.puntaje - CONFIG_JUEGO.penalizacionError);
          p.invulnerable = 55;
          const catCorrecta = CATEGORIAS[p.objetoCargado.categoria];
          this.mostrarMensaje(`¡Tacho equivocado! Lleva esto al tacho ${catCorrecta.nombre}`, 'err');
          this.actualizarHUD();
        }
      }
    }

    // Actualizar partículas
    this.particulas.forEach(pt => {
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += 0.25;
      pt.vida--;
    });
    this.particulas = this.particulas.filter(pt => pt.vida > 0);
  }

  colisionRect(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  formatearTiempo(seg) {
    const m = String(Math.floor(seg / 60)).padStart(2, '0');
    const s = String(seg % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  actualizarHUD() {
    document.getElementById('hud-score').textContent = this.puntaje;
    document.getElementById('hud-progress').textContent = `${this.reciclados} / ${CONFIG_JUEGO.metaReciclaje}`;
    document.getElementById('hud-timer').textContent = this.formatearTiempo(this.tiempoSegundos);
    document.getElementById('hud-lives').textContent = '❤️'.repeat(Math.max(0, this.vidas));

    const badge = document.getElementById('carried-badge');
    if (this.player.objetoCargado) {
      const cat = CATEGORIAS[this.player.objetoCargado.categoria];
      badge.className = 'carried-active';
      badge.textContent = `${this.player.objetoCargado.icono} ${this.player.objetoCargado.nombre} (${cat.nombre})`;
    } else {
      badge.className = 'carried-empty';
      badge.textContent = 'Manos vacías';
    }
  }

  finalizarJuego(victoria) {
    this.estado = 'GAMEOVER';
    const titulo = document.getElementById('gameover-title');
    const msg = document.getElementById('gameover-msg');
    if (victoria) {
      this.audio.victoria();
      titulo.textContent = '🎉 ¡Misión Ambiental Completada!';
      msg.textContent = `¡Gran trabajo, ${this.nombreJugador}! Clasificaste todos los residuos del mapa.`;
    } else {
      titulo.textContent = '💥 Sin Vidas Restantes';
      msg.textContent = 'Ten más cuidado al saltar entre las plataformas.';
    }
    document.getElementById('final-score').textContent = `${this.puntaje} pts`;
    document.getElementById('final-time').textContent = this.formatearTiempo(this.tiempoSegundos);
    document.getElementById('modal-gameover').classList.remove('hidden');
  }

  // ==========================================================================
  // RENDERIZADO GRÁFICO 2D (Fondo, Terreno, Escaleras, Tachos e Ingeniero)
  // ==========================================================================
  dibujarFondo() {
    const ctx = this.ctx;
    // Degradado de cielo
    const cielo = ctx.createLinearGradient(0, 0, 0, this.canvas.height);
    cielo.addColorStop(0, '#5bc0eb');
    cielo.addColorStop(1, '#bce7fd');
    ctx.fillStyle = cielo;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Sol suave en esquina superior izquierda
    ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
    ctx.beginPath();
    ctx.arc(70, 58, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(70, 58, 22, 0, Math.PI * 2);
    ctx.fill();

    // Montañas lejanas (estilo paisaje andino/plataforma)
    ctx.fillStyle = '#6ec1c9';
    ctx.beginPath();
    ctx.moveTo(0, 540);
    ctx.lineTo(0, 410);
    ctx.lineTo(180, 320);
    ctx.lineTo(360, 420);
    ctx.lineTo(540, 310);
    ctx.lineTo(740, 415);
    ctx.lineTo(960, 330);
    ctx.lineTo(960, 540);
    ctx.closePath();
    ctx.fill();

    // Nubes blancas estilo cartoon
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    this.nubes.forEach(n => {
      ctx.beginPath();
      ctx.arc(n.x, n.y, 18 * n.s, 0, Math.PI * 2);
      ctx.arc(n.x + 20 * n.s, n.y - 6 * n.s, 22 * n.s, 0, Math.PI * 2);
      ctx.arc(n.x + 42 * n.s, n.y, 17 * n.s, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  dibujarTerreno() {
    const ctx = this.ctx;

    // 1. Escaleras de madera
    ESCALERAS.forEach(esc => {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(esc.x + 3, esc.yTop, 5, esc.yBottom - esc.yTop);
      ctx.fillRect(esc.x + esc.w - 8, esc.yTop, 5, esc.yBottom - esc.yTop);

      ctx.fillStyle = '#f59e0b';
      for (let y = esc.yTop + 8; y < esc.yBottom; y += 16) {
        ctx.fillRect(esc.x + 1, y, esc.w - 2, 5);
      }
    });

    // 2. Plataformas de tierra con césped arriba
    PLATAFORMAS.forEach(p => {
      // Tierra marrón
      ctx.fillStyle = '#6b3e26';
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Textura de bloques en la tierra
      ctx.strokeStyle = '#4a2816';
      ctx.lineWidth = 2;
      for (let bx = p.x; bx < p.x + p.w; bx += 24) {
        for (let by = p.y + 8; by < p.y + p.h; by += 18) {
          ctx.strokeRect(bx, by, Math.min(24, p.x + p.w - bx), Math.min(18, p.y + p.h - by));
        }
      }

      // Capa de césped verde brillante en la parte superior
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(p.x, p.y, p.w, 8);
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(p.x, p.y, p.w, 4);
    });

    // 3. Decoraciones (hongos, rocas, cartel indicador)
    DECORACIONES.forEach(d => {
      if (d.tipo === 'cartel') {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(d.x + 12, d.y - 26, 6, 26);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(d.x, d.y - 24, 30, 12);
        ctx.fillStyle = '#78350f';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText('♻️→', d.x + 4, d.y - 14);
      } else if (d.tipo === 'hongo') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(d.x + 5, d.y - 9, 6, 9);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(d.x + 8, d.y - 9, 8, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.fillRect(d.x + 4, d.y - 14, 3, 3);
        ctx.fillRect(d.x + 10, d.y - 13, 2, 2);
      } else if (d.tipo === 'roca') {
        ctx.fillStyle = '#57534e';
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x + 7, d.y - 14);
        ctx.lineTo(d.x + 19, d.y - 12);
        ctx.lineTo(d.x + 25, d.y);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  dibujarTachos() {
    const ctx = this.ctx;
    TACHOS.forEach(t => {
      const cat = CATEGORIAS[t.categoria];

      // Cuerpo del tacho
      ctx.fillStyle = cat.color;
      ctx.fillRect(t.x + 3, t.y + 8, t.w - 6, t.h - 10);
      ctx.strokeStyle = cat.borde;
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x + 3, t.y + 8, t.w - 6, t.h - 10);

      // Tapa superior
      ctx.fillStyle = cat.borde;
      ctx.fillRect(t.x, t.y + 4, t.w, 6);

      // Rueditas inferiores
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(t.x + 7, t.y + t.h - 1, 3.5, 0, Math.PI * 2);
      ctx.arc(t.x + t.w - 7, t.y + t.h - 1, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Símbolo de reciclaje blanco en el frente
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('♻', t.x + t.w / 2, t.y + 29);

      // Etiqueta superior flotante del tacho
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(t.x - 10, t.y - 15, t.w + 20, 14);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText(cat.etiqueta, t.x + t.w / 2, t.y - 5);
    });
  }

  dibujarBasuras(ahora) {
    const ctx = this.ctx;
    this.basurasActivas.forEach(b => {
      const offsetFlotar = Math.sin(ahora * 0.005 + b.flotacion) * 3;
      const cat = CATEGORIAS[b.categoria];

      // Aura de color sutil para ayudar al jugador a identificarla
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(b.x + 12, b.y + 12 + offsetFlotar, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cat.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Ícono del residuo
      ctx.font = '17px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.icono, b.x + 12, b.y + 18 + offsetFlotar);
    });
  }

  dibujarIngeniero() {
    const ctx = this.ctx;
    const p = this.player;

    if (p.invulnerable > 0 && Math.floor(p.invulnerable / 5) % 2 === 0) return;

    const paso = Math.sin(p.animFrame) * 3;

    ctx.save();
    // Voltear horizontalmente según la dirección del ingeniero
    ctx.translate(p.x + p.w / 2, p.y);
    ctx.scale(p.direccion, 1);

    // Piernas / Pantalón azul de trabajo
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(-8, 26 + paso, 6, 11);
    ctx.fillRect(2, 26 - paso, 6, 11);

    // Botas de seguridad
    ctx.fillStyle = '#334155';
    ctx.fillRect(-9, 36 + paso, 8, 4);
    ctx.fillRect(2, 36 - paso, 8, 4);

    // Torso (camisa celeste + chaleco reflectante naranja/amarillo)
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-9, 14, 18, 13);
    ctx.fillStyle = '#f97316'; // Chaleco ingeniero
    ctx.fillRect(-8, 14, 16, 13);
    // Franjas reflectantes amarillas
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-6, 14, 3, 13);
    ctx.fillRect(3, 14, 3, 13);
    ctx.fillRect(-8, 22, 16, 2);

    // Brazo
    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(-2, 16 - paso * 0.5, 5, 9);

    // Cabeza
    ctx.fillStyle = '#fed7aa';
    ctx.fillRect(-7, 4, 14, 10);
    // Ojo mirando hacia adelante
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(3, 7, 2.5, 2.5);

    // Casco de Ingeniero Amarillo con visera
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-8, 0, 16, 5);
    ctx.fillRect(-6, -3, 12, 4);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-8, 4, 19, 2); // Visera hacia adelante

    ctx.restore();

    // Si lleva un residuo, dibujarlo sobre su cabeza
    if (p.objetoCargado) {
      const cat = CATEGORIAS[p.objetoCargado.categoria];
      ctx.fillStyle = cat.color;
      ctx.beginPath();
      ctx.arc(p.x + p.w / 2, p.y - 16, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.objetoCargado.icono, p.x + p.w / 2, p.y - 11);
    }
  }

  dibujarParticulas() {
    const ctx = this.ctx;
    this.particulas.forEach(pt => {
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, 5, 5);
    });
  }

  buclePrincipal(ahora) {
    this.actualizarLogica(ahora);

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.dibujarFondo();
    this.dibujarTerreno();
    this.dibujarTachos();
    this.dibujarBasuras(ahora);
    this.dibujarIngeniero();
    this.dibujarParticulas();

    requestAnimationFrame(this.buclePrincipal);
  }
}

// Arrancar el juego al cargar la página
window.addEventListener('DOMContentLoaded', () => {
  new EcoIngenieroGame();
});