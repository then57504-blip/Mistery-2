import * as THREE from 'three';

export class Escena {
  constructor({ contenedor, tactil = false, calidad = 0.65 }) {
    this.contenedor = contenedor;
    this.tactil = tactil;
    this.calidad = calidad;

    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(calidad);
    this.renderer.setClearColor(0x000000);
    this.renderer.shadowMap.enabled = !tactil;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.imageRendering = 'pixelated';
    contenedor.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070a);
    this.scene.fog = new THREE.FogExp2(0x05070a, 0.07);

    this.camara = new THREE.PerspectiveCamera(72, 1, 0.05, 70);
    this.camara.rotation.order = 'YXZ';
    this.camara.position.set(0, 1.6, 0);
    this.scene.add(this.camara);

    // Todo lo de un nivel va aquí dentro para poder borrarlo de una vez.
    this.mundo = new THREE.Group();
    this.scene.add(this.mundo);

    this.ambiente = new THREE.HemisphereLight(0x223048, 0x0a0806, 0.35);
    this.scene.add(this.ambiente);

    this.linterna = new THREE.SpotLight(0xffe9b0, 0, 32, 0.55, 0.55, 2);
    this.linterna.position.set(0.15, -0.1, 0);
    this.linterna.castShadow = !tactil;
    this.linterna.shadow.mapSize.set(1024, 1024);
    this.linterna.shadow.bias = -0.0005;
    this.camara.add(this.linterna);
    this.camara.add(this.linterna.target);
    this.linterna.target.position.set(0, 0, -5);

    this.intensidadBase = 70;
    this._intensidad = 0;

    this._sacudida = { mag: 0, restante: 0, total: 0 };

    this.redimensionar(window.innerWidth, window.innerHeight);
  }

  redimensionar(w, h) {
    this.renderer.setPixelRatio(this.calidad);
    this.renderer.setSize(w, h, false);
    this.camara.aspect = w / h;
    this.camara.updateProjectionMatrix();
  }

  fijarAmbiente({
    fondo = 0x05070a,
    niebla = fondo,
    densidad = 0.07,
    cielo = 0x223048,
    suelo = 0x0a0806,
    intensidad = 0.35
  } = {}) {
    this.scene.background = new THREE.Color(fondo);
    this.scene.fog = new THREE.FogExp2(niebla, densidad);
    this.ambiente.color.set(cielo);
    this.ambiente.groundColor.set(suelo);
    this.ambiente.intensity = intensidad;
  }

  // bateria va de 0 a 1. Con poca batería la luz parpadea y se debilita.
  actualizarLinterna(dt, encendida, bateria = 1) {
    let objetivo = 0;
    if (encendida && bateria > 0) {
      objetivo = this.intensidadBase;
      if (bateria < 0.2) {
        objetivo *= 0.35 + bateria * 3;
        if (Math.random() < 0.08) objetivo *= Math.random() * 0.5;
      }
    }
    this._intensidad += (objetivo - this._intensidad) * Math.min(1, dt * 18);
    this.linterna.intensity = this._intensidad;
  }

  sacudir(magnitud = 0.05, duracion = 0.4) {
    this._sacudida = { mag: magnitud, restante: duracion, total: duracion };
  }

  render() {
    const s = this._sacudida;
    let px = 0;
    let py = 0;
    let rz = 0;

    if (s.restante > 0) {
      const f = s.restante / s.total;
      px = (Math.random() - 0.5) * s.mag * f;
      py = (Math.random() - 0.5) * s.mag * f;
      rz = (Math.random() - 0.5) * s.mag * f * 0.6;
      s.restante -= 1 / 60;
    }

    this.camara.position.x += px;
    this.camara.position.y += py;
    this.camara.rotation.z += rz;

    this.renderer.render(this.scene, this.camara);

    this.camara.position.x -= px;
    this.camara.position.y -= py;
    this.camara.rotation.z -= rz;
  }

  // Borra todo lo del nivel anterior y libera memoria.
  limpiar() {
    this.mundo.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const materiales = Array.isArray(obj.material) ? obj.material : [obj.material];
        materiales.forEach((m) => {
          Object.values(m).forEach((v) => {
            if (v && v.isTexture) v.dispose();
          });
          m.dispose();
        });
      }
    });
    this.mundo.clear();
  }
}
