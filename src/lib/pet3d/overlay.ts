import * as THREE from "three";

/**
 * A transparent Three.js layer that can sit on top of a 2D game canvas
 * (Phaser) or stand alone (the pet home viewer). An orthographic camera
 * maps 1 world unit ≈ 1 CSS pixel at `pixelsPerUnit`, so callers can think
 * in the same coordinate space as the 2D game underneath.
 */
export interface Pet3DOverlay {
  scene: THREE.Scene;
  add(object: THREE.Object3D): void;
  /** Convert a 2D canvas-space (x, y from top-left) point to overlay units. */
  setSubjectPosition(object: THREE.Object3D, x: number, y: number, z?: number): void;
  render(): void;
  resize(width: number, height: number): void;
  destroy(): void;
}

export function createPet3DOverlay(
  parent: HTMLElement,
  width: number,
  height: number,
  pixelsPerUnit = 140
): Pet3DOverlay {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.domElement.style.position = "absolute";
  renderer.domElement.style.inset = "0";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.pointerEvents = "none";
  parent.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const sun = new THREE.DirectionalLight(0xfff3d6, 1.1);
  sun.position.set(2, 4, 3);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdceff7, 0.4);
  fill.position.set(-2, 1, -2);
  scene.add(fill);

  let camera: THREE.OrthographicCamera;
  let w = width;
  let h = height;

  function buildCamera() {
    const halfW = w / pixelsPerUnit / 2;
    const halfH = h / pixelsPerUnit / 2;
    camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, -20, 20);
    camera.position.set(0, 0, 10);
    camera.lookAt(0, 0, 0);
  }
  buildCamera();
  renderer.setSize(w, h, false);

  function setSubjectPosition(object: THREE.Object3D, x: number, y: number, z = 0) {
    // Canvas space is top-left origin, +y down; world space here is centred, +y up.
    object.position.set((x - w / 2) / pixelsPerUnit, -(y - h / 2) / pixelsPerUnit, z);
  }

  function resize(newWidth: number, newHeight: number) {
    w = newWidth;
    h = newHeight;
    buildCamera();
    renderer.setSize(w, h, false);
  }

  function destroy() {
    renderer.dispose();
    renderer.domElement.remove();
  }

  return {
    scene,
    add: (object) => scene.add(object),
    setSubjectPosition,
    render: () => renderer.render(scene, camera),
    resize,
    destroy,
  };
}
