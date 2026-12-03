/* =====================================================================
   OCCASIO · Cosi en 3D
   El modelo del camaleón (cosi/cosi.glb, aligerado a ~23.000 vértices)
   con la textura de marca. Se mueve solo (respira, se balancea, mira a
   los lados), se puede girar arrastrando con el dedo o el ratón y cambia
   de expresión y de color. Lo carga cosi.js solo al abrir el chat.
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V = '?v=3d1';
const RUTA = 'cosi/';
const cargarTex = (url, srgb = true) => new Promise((ok, mal) => new THREE.TextureLoader().load(url, t => {
  t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ok(t);
}, undefined, mal));

export async function crear(cont, opciones = {}) {
  const quieto = !!opciones.reducido;
  const [gltf, tex, texOjos, mascara] = await Promise.all([
    new GLTFLoader().loadAsync(RUTA + 'cosi.glb' + V),
    cargarTex(RUTA + 'cosi-textura.webp' + V),
    cargarTex(RUTA + 'cosi-textura-ojos.webp' + V),
    cargarTex(RUTA + 'cosi-textura-mascara.png' + V, false)
  ]);

  /* Escena */
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.setClearColor(0, 0);
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  r.domElement.className = 'cosi-3d';
  const escena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(24, 1, 0.01, 100);
  escena.add(new THREE.HemisphereLight(0xffffff, 0xa08888, 2.0));
  const luz = new THREE.DirectionalLight(0xfff4ee, 1.6); luz.position.set(1.5, 2.5, 3); escena.add(luz);
  const luz2 = new THREE.DirectionalLight(0xffeef4, 0.5); luz2.position.set(-2, 1, 1); escena.add(luz2);

  /* Modelo: se centra en un pivote que apoya en el suelo */
  let malla;
  gltf.scene.traverse(o => { if (o.isMesh) malla = o; });
  const caja = new THREE.Box3().setFromObject(gltf.scene);
  const centro = caja.getCenter(new THREE.Vector3()), tam = caja.getSize(new THREE.Vector3());
  gltf.scene.position.set(-centro.x, -caja.min.y, -centro.z);
  const cuerpo = new THREE.Group(); cuerpo.add(gltf.scene);     // giro, balanceo y saltos
  const pivote = new THREE.Group(); pivote.add(cuerpo); escena.add(pivote);

  /* Material con tinte de camaleón: mezcla el color del look solo en el cuerpo (máscara) */
  const U = { uTinte: { value: new THREE.Color('#8E5468') }, uMezcla: { value: 0 }, uMascara: { value: mascara } };
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTinte;\nuniform float uMezcla;\nuniform sampler2D uMascara;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float cm = texture2D(uMascara, vMapUv).r;
        float lum = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        float lt = max(dot(uTinte, vec3(0.299, 0.587, 0.114)), 0.04);
        vec3 tn = clamp(uTinte * (lum / lt), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, tn, cm * uMezcla);`);
  };
  malla.material = mat;

  /* Encuadre: cámara de frente y algo elevada; Cosi mira un poco hacia el chat (derecha) */
  const radio = tam.length() / 2;
  const altoCentro = tam.y * 0.5;
  function encuadrar() {
    const w = cont.clientWidth || 1, h = cont.clientHeight || 1;
    r.setSize(w, h, false);
    cam.aspect = w / h;
    const dist = radio * 0.74 / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) / Math.min(1, cam.aspect);
    cam.position.set(0, altoCentro + dist * 0.2, dist);
    cam.lookAt(0, altoCentro * 0.92, 0);
    cam.updateProjectionMatrix();
  }
  cont.appendChild(r.domElement);
  encuadrar();
  const ro = new ResizeObserver(encuadrar); ro.observe(cont);

  /* Estado de la animación */
  const BASE_GIRO = 0.45;                     // de tres cuartos, mirando hacia el chat
  const st = {
    animo: 'neutro', giro: BASE_GIRO, giroV: 0, arrastre: null, soltado: -1e9,
    mirada: 0, miradaObj: 0, proxMirada: 2, salto: -1, tinteObj: null, mezcla: 0
  };

  /* Arrastrar para girar (con inercia) */
  const el = r.domElement;
  el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', e => {
    st.arrastre = { x: e.clientX, y: e.clientY, t: performance.now(), mov: 0 };
    el.setPointerCapture(e.pointerId);
    cont.classList.add('girando');
  });
  el.addEventListener('pointermove', e => {
    const a = st.arrastre; if (!a) return;
    const dx = e.clientX - a.x, ahora = performance.now();
    st.giro += dx * 0.012;
    st.giroV = dx * 0.012 / Math.max(8, ahora - a.t) * 16;
    a.mov += Math.abs(dx) + Math.abs(e.clientY - a.y);
    a.x = e.clientX; a.y = e.clientY; a.t = ahora;
  });
  const soltar = () => {
    const a = st.arrastre; if (!a) return;
    st.arrastre = null; st.soltado = performance.now() / 1000;
    cont.classList.remove('girando');
    if (a.mov < 6) saltar();                 // un toque: da un saltito
    opciones.alGirar && a.mov >= 6 && opciones.alGirar();
  };
  el.addEventListener('pointerup', soltar);
  el.addEventListener('pointercancel', soltar);

  function saltar() { if (st.salto < 0) st.salto = 0; }

  /* Parpadeo: cambia a la textura con los ojos cerrados un instante */
  let tParpadeo;
  const parpadeo = () => {
    mat.map = texOjos;
    setTimeout(() => { mat.map = tex; }, 130);
  };
  const cicloParpadeo = () => {
    tParpadeo = setTimeout(() => {
      parpadeo(); if (Math.random() < 0.22) setTimeout(parpadeo, 260);
      cicloParpadeo();
    }, 2200 + Math.random() * 3800);
  };
  cicloParpadeo();

  /* Bucle */
  const reloj = new THREE.Clock();
  let vivo = true, visible = true;
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); io.observe(cont);
  const suave = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  const colObj = new THREE.Color();

  function cuadro() {
    if (!vivo) return;
    requestAnimationFrame(cuadro);
    const dt = Math.min(reloj.getDelta(), 0.05), t = reloj.elapsedTime;
    if (!visible || document.hidden) return;

    // Giro: inercia tras soltar y vuelta suave a su postura
    if (!st.arrastre) {
      st.giro += st.giroV; st.giroV *= Math.pow(0.9, dt * 60);
      if (t - st.soltado > 2.2 || st.soltado < 0) {
        // vuelve a la vuelta más cercana de su postura base
        const base = BASE_GIRO + Math.round((st.giro - BASE_GIRO) / (Math.PI * 2)) * Math.PI * 2;
        st.giro = suave(st.giro, base, 1.6, dt);
      }
    }
    // Mirar a los lados de vez en cuando
    if (!quieto && t > st.proxMirada) { st.miradaObj = st.animo === 'piensa' ? 0.25 : (Math.random() - 0.5) * 0.7; st.proxMirada = t + 2.5 + Math.random() * 4; }
    st.mirada = suave(st.mirada, quieto ? 0 : st.miradaObj, 2.2, dt);

    const vaiven = quieto ? 0 : Math.sin(t * 0.9) * 0.05;
    pivote.rotation.y = st.giro + st.mirada + vaiven;

    // Expresión: inclinación de la cabeza (todo el cuerpo, el modelo no tiene esqueleto)
    const inc = { piensa: -0.1, duda: 0.09 }[st.animo] || 0;
    const cab = { piensa: -0.06 }[st.animo] || 0;
    cuerpo.rotation.z = suave(cuerpo.rotation.z, inc, 5, dt);
    cuerpo.rotation.x = suave(cuerpo.rotation.x, cab + (quieto ? 0 : Math.sin(t * 1.3) * 0.012), 5, dt);

    // Respiración y saltito
    const resp = quieto ? 0 : Math.sin(t * 1.5);
    let y = 0, sq = 1;
    if (st.salto >= 0) {
      st.salto += dt / 0.55;
      const p = st.salto;
      if (p < 0.15) sq = 1 - p / 0.15 * 0.06;                    // se agacha
      else if (p < 0.75) { const q = (p - 0.15) / 0.6; y = Math.sin(q * Math.PI) * tam.y * 0.12; sq = 1.03; }
      else if (p < 1) sq = 1 - Math.sin((p - 0.75) / 0.25 * Math.PI) * 0.04;   // aterriza
      else st.salto = -1;
    }
    cuerpo.position.y = y;
    cuerpo.scale.set(1 + (1 - sq) * 0.5, sq * (1 + resp * 0.008), 1 + (1 - sq) * 0.5);

    // Color de camaleón
    if (st.tinteObj) colObj.set(st.tinteObj);
    U.uTinte.value.lerp(colObj, 1 - Math.exp(-3 * dt));
    U.uMezcla.value = suave(U.uMezcla.value, st.tinteObj ? 0.62 : 0, 2.5, dt);

    r.render(escena, cam);
  }
  cuadro();

  return {
    animo(a) { st.animo = a; if (a === 'feliz' && !quieto) saltar(); },
    tenir(hex) { st.tinteObj = hex || null; if (hex && U.uMezcla.value < 0.01) U.uTinte.value.set(hex); },
    destruir() {
      vivo = false; clearTimeout(tParpadeo); ro.disconnect(); io.disconnect();
      r.dispose(); mat.dispose(); tex.dispose(); texOjos.dispose(); mascara.dispose(); malla.geometry.dispose();
      r.domElement.remove();
    }
  };
}
