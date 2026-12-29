import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export default function ModelViewer({ className = '', variant = 'hero' }) {
  const hostRef = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 50);
    camera.position.set(2.2, 1.55, 2.5);
    scene.add(new THREE.HemisphereLight(0xc6d3ff, 0x11172a, 1.15));
    scene.add(new THREE.AmbientLight(0xffffff, 0.55));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.7);
    keyLight.position.set(3, 4, 3);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.camera.near = 0.1;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0x718bff, 1.25);
    fillLight.position.set(-3, 1, -2);
    scene.add(fillLight);
    const rimLight = new THREE.DirectionalLight(0xd4f53c, 0.75);
    rimLight.position.set(-2, 3, -4);
    scene.add(rimLight);
    const modelStage = new THREE.Group();
    modelStage.scale.setScalar(0.001);
    scene.add(modelStage);
    const shadowCatcher = new THREE.Mesh(
      new THREE.PlaneGeometry(5, 5),
      new THREE.ShadowMaterial({ opacity: 0.2 }),
    );
    shadowCatcher.rotation.x = -Math.PI / 2;
    shadowCatcher.position.y = -0.48;
    shadowCatcher.receiveShadow = true;
    scene.add(shadowCatcher);

    const compactScreen = window.matchMedia('(max-width: 760px)').matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !compactScreen, powerPreference: 'low-power' });
    } catch {
      setFailed(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compactScreen ? 1.2 : 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    let modelRoot = null;
    let frame = 0;
    let lastFrame = 0;
    let disposed = false;
    let pointerX = 0;
    let pointerY = 0;
    let entrance = 0;
    const onPointerMove = (event) => {
      const bounds = host.getBoundingClientRect();
      pointerX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
      pointerY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
    };
    const resetPointer = () => { pointerX = 0; pointerY = 0; };
    host.addEventListener('pointermove', onPointerMove);
    host.addEventListener('pointerleave', resetPointer);
    host.style.cursor = 'grab';
    const resize = () => {
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);

    const loader = new GLTFLoader();
    loader.load('/models/toy-car.glb', (gltf) => {
      if (disposed) return;
      modelRoot = gltf.scene;
      let bounds = new THREE.Box3().setFromObject(modelRoot);
      const size = bounds.getSize(new THREE.Vector3());
      const largestSide = Math.max(size.x, size.y, size.z) || 1;
      const targetScale = variant === 'corner' ? 1.25 : 1.65;
      modelRoot.scale.setScalar(targetScale / largestSide);
      bounds = new THREE.Box3().setFromObject(modelRoot);
      modelRoot.position.sub(bounds.getCenter(new THREE.Vector3()));
      modelRoot.traverse((object) => {
        if (object.isMesh) {
          object.castShadow = true;
          object.receiveShadow = true;
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => {
            if (!material) return;
            material.envMapIntensity = 0.42;
            if ('roughness' in material) material.roughness = Math.min(0.88, Math.max(0.25, material.roughness ?? 0.55));
            material.needsUpdate = true;
          });
        }
      });
      modelStage.add(modelRoot);
    }, undefined, () => {
      if (!disposed) setFailed(true);
    });

    const render = (time) => {
      frame = requestAnimationFrame(render);
      if (time - lastFrame < 1000 / 30) return;
      lastFrame = time;
      if (modelRoot) {
        entrance = Math.min(1, entrance + 0.018);
        const easedEntrance = entrance * entrance * (3 - 2 * entrance);
        modelStage.scale.setScalar(easedEntrance);
        modelStage.position.y = Math.sin(time * (variant === 'corner' ? 0.00085 : 0.0011)) * (variant === 'corner' ? 0.025 : 0.035);
        modelRoot.rotation.y += variant === 'corner' ? 0.00135 : 0.0022;
        modelRoot.rotation.x += (pointerY * 0.11 - modelRoot.rotation.x) * 0.035;
        modelRoot.rotation.z += (-pointerX * 0.09 - modelRoot.rotation.z) * 0.035;
      }
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(render);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', resetPointer);
      scene.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => {
          Object.values(material).forEach((value) => { if (value?.isTexture) value.dispose(); });
          material.dispose();
        });
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [variant]);

  return <div className={`model-preview ${className} ${failed ? 'model-preview-fallback' : ''}`} ref={hostRef} aria-label={variant === 'corner' ? 'Animated 3D model design element' : 'Slowly rotating 3D preview of the supplied toy car model'} role="img">
    {failed && <span className="model-fallback-mark">&lt;3D /&gt;</span>}
  </div>;
}
