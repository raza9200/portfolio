/* ---- scroll reveal ---- */
const io = new IntersectionObserver((entries)=>{
  entries.forEach(e=>{ if(e.isIntersecting) e.target.classList.add('in-view'); });
}, { threshold:0.12 });
document.querySelectorAll('.reveal').forEach(el=>io.observe(el));

/* ---- 3D background: liquid metaball + synthwave horizon grid ---- */
let THREE;
function initBackground(){
  THREE = window.THREE;
  if(!THREE) return;

  const canvas = document.getElementById('bg-canvas');
  if(!canvas) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, window.innerWidth/window.innerHeight, 0.1, 100);
  camera.position.set(0, 1.2, 10);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  // ----- Liquid blob -----
  const blobGeo = new THREE.IcosahedronGeometry(2.4, 64);

  const blobMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0,0) },
      uColorA: { value: new THREE.Color(0xFF2E97) },
      uColorB: { value: new THREE.Color(0x00F0FF) },
      uColorC: { value: new THREE.Color(0xFF7A3D) }
    },
    vertexShader: `
      uniform float uTime;
      uniform vec2 uMouse;
      varying vec3 vNormal;
      varying float vNoise;
      varying vec3 vPos;

      float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
      float noise(vec3 p){
        vec3 i = floor(p); vec3 f = fract(p);
        f = f*f*(3.0-2.0*f);
        float n000 = hash(i);
        float n100 = hash(i+vec3(1,0,0));
        float n010 = hash(i+vec3(0,1,0));
        float n110 = hash(i+vec3(1,1,0));
        float n001 = hash(i+vec3(0,0,1));
        float n101 = hash(i+vec3(1,0,1));
        float n011 = hash(i+vec3(0,1,1));
        float n111 = hash(i+vec3(1,1,1));
        float nx00 = mix(n000,n100,f.x);
        float nx10 = mix(n010,n110,f.x);
        float nx01 = mix(n001,n101,f.x);
        float nx11 = mix(n011,n111,f.x);
        float nxy0 = mix(nx00,nx10,f.y);
        float nxy1 = mix(nx01,nx11,f.y);
        return mix(nxy0,nxy1,f.z);
      }

      void main(){
        vNormal = normal;
        vPos = position;
        float n1 = noise(position * 0.9 + uTime * 0.15);
        float n2 = noise(position * 1.8 + uTime * 0.25 + 10.0) * 0.5;
        float mouseInfluence = (uMouse.x * normal.x + uMouse.y * normal.y) * 0.35;
        float displacement = (n1 + n2) * 0.55 + mouseInfluence;
        vNoise = displacement;
        vec3 newPos = position + normal * displacement;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(newPos, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorC;
      varying vec3 vNormal;
      varying float vNoise;
      varying vec3 vPos;

      void main(){
        float mixA = smoothstep(-0.3, 0.5, vNoise);
        float mixB = smoothstep(0.0, 0.9, vPos.y * 0.3 + 0.5);
        vec3 col = mix(uColorA, uColorB, mixA);
        col = mix(col, uColorC, mixB * 0.4);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), vec3(0.0,0.0,1.0))), 2.2);
        col += fresnel * 0.5;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const blob = new THREE.Mesh(blobGeo, blobMat);
  blob.position.set(0, 0.4, 0);
  scene.add(blob);

  const wireGeo2 = new THREE.IcosahedronGeometry(2.65, 2);
  const wireMat2 = new THREE.MeshBasicMaterial({ color:0x00F0FF, wireframe:true, transparent:true, opacity:0.06 });
  const wireBlob = new THREE.Mesh(wireGeo2, wireMat2);
  wireBlob.position.copy(blob.position);
  scene.add(wireBlob);

  // ----- Horizon grid floor -----
  const gridSize = 40;
  const gridDivisions = 40;
  const grid = new THREE.GridHelper(gridSize, gridDivisions, 0xFF2E97, 0x3A1E52);
  grid.position.y = -4;
  grid.material.transparent = true;
  grid.material.opacity = 0.35;
  scene.add(grid);

  const grid2 = new THREE.GridHelper(gridSize*1.6, gridDivisions, 0x00F0FF, 0x2A1440);
  grid2.position.y = -4.02;
  grid2.material.transparent = true;
  grid2.material.opacity = 0.12;
  scene.add(grid2);

  // ----- Particles -----
  const particleCount = 90;
  const particleGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  for(let i=0;i<particleCount;i++){
    positions[i*3] = (Math.random()-0.5) * 26;
    positions[i*3+1] = (Math.random()-0.5) * 14 + 2;
    positions[i*3+2] = (Math.random()-0.5) * 18 - 4;
  }
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particleMat = new THREE.PointsMaterial({ color:0xFFF1F7, size:0.045, transparent:true, opacity:0.5 });
  const particles = new THREE.Points(particleGeo, particleMat);
  scene.add(particles);

  // ----- Mouse parallax -----
  let mouseX = 0, mouseY = 0;
  let curRotX = 0, curRotY = 0;

  window.addEventListener('mousemove', e=>{
    mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseY = (e.clientY / window.innerHeight) * 2 - 1;
  });
  window.addEventListener('touchmove', e=>{
    if(!e.touches[0]) return;
    mouseX = (e.touches[0].clientX / window.innerWidth) * 2 - 1;
    mouseY = (e.touches[0].clientY / window.innerHeight) * 2 - 1;
  }, {passive:true});

  const clock = new THREE.Clock();

  function animate(){
    requestAnimationFrame(animate);
    const t = clock.getElapsedTime();

    blobMat.uniforms.uTime.value = t;
    blobMat.uniforms.uMouse.value.set(mouseX, -mouseY);

    const targetRotY = mouseX * 0.35;
    const targetRotX = -mouseY * 0.2;
    curRotX += (targetRotX - curRotX) * 0.04;
    curRotY += (targetRotY - curRotY) * 0.04;
    blob.rotation.y = t * 0.08 + curRotY;
    blob.rotation.x = curRotX;
    wireBlob.rotation.copy(blob.rotation);

    camera.position.x += ((mouseX*1.3) - camera.position.x) * 0.02;
    camera.position.y += (1.2 + (-mouseY*0.6) - camera.position.y) * 0.02;
    camera.lookAt(0, 0.2, 0);

    grid.position.z = (t * 1.2) % (gridSize / gridDivisions * 2);
    particles.rotation.y = t * 0.01;

    renderer.render(scene, camera);
  }
  animate();

  window.addEventListener('resize', ()=>{
    camera.aspect = window.innerWidth/window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

if(document.readyState === 'loading'){
  window.addEventListener('DOMContentLoaded', initBackground);
}else{
  initBackground();
}
