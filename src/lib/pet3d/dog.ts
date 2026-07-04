import * as THREE from "three";

/**
 * Spotted Pup — a low-poly, code-generated 3D pet (no external 3D assets;
 * colors match the existing 2D sprite so the species reads the same).
 *
 * Rather than swapping meshes, "becoming a ball" is a genuine pose change:
 * legs rotate and tuck up under the body, ears fold flat, the tail curls
 * in, and the head pulls toward the body — the body itself is already a
 * faceted near-sphere, so a full tuck reads as a believable ball. Running
 * and rolling are procedural (leg-swing / whole-body rotation), not
 * pre-baked animation clips, so any future species can reuse the same
 * pose/run/roll contract (see pose.ts).
 */

const COLORS = {
  body: 0xf2c14e,
  earLeft: 0xe8b23a,
  earRight: 0x9b7fc7,
  belly: 0xfdf0c8,
  dark: 0x3d3d3d,
  spot: 0x9b7fc7,
  nose: 0x6b4a8f,
};

function mat(color: number) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.05 });
}

/** A leg: a pivot at the hip (so rotation tucks it up) with the limb offset below. */
function buildLeg(): THREE.Group {
  const pivot = new THREE.Group();
  const limb = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.22, 2, 6), mat(COLORS.body));
  limb.position.y = -0.16;
  pivot.add(limb);
  return pivot;
}

function buildEar(color: number): THREE.Group {
  const pivot = new THREE.Group();
  const ear = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat(color));
  ear.scale.set(0.55, 1, 0.4);
  ear.position.y = -0.14;
  pivot.add(ear);
  return pivot;
}

export interface DogModel {
  group: THREE.Group;
  /** [frontLeft, frontRight, backLeft, backRight] hip pivots. */
  legs: THREE.Group[];
  /** [left, right] ear pivots. */
  ears: THREE.Group[];
  tail: THREE.Group;
  headPivot: THREE.Group;
  /** 0 = standing, 1 = fully tucked into a ball. */
  setPose(morphT: number): void;
  /** Continuous phase (radians) driving the running leg/tail/ear cycle. */
  setRunPhase(phase: number, intensity?: number): void;
  /** Absolute rotation applied to the whole body — the physical "roll". */
  setRoll(angleRad: number): void;
}

export function createDogModel(): DogModel {
  const group = new THREE.Group();

  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), mat(COLORS.body));
  body.position.y = 0.55;
  body.scale.set(1, 0.92, 1.05);
  group.add(body);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), mat(COLORS.belly));
  belly.position.set(0, 0.42, 0.28);
  belly.scale.set(0.9, 0.8, 0.7);
  group.add(belly);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.92, 0.4);
  group.add(headPivot);

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), mat(COLORS.body));
  head.position.set(0, 0.1, 0.1);
  headPivot.add(head);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), mat(COLORS.belly));
  muzzle.position.set(0, 0.03, 0.32);
  muzzle.scale.set(0.9, 0.75, 0.9);
  headPivot.add(muzzle);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), mat(COLORS.dark));
  nose.position.set(0, 0.06, 0.44);
  headPivot.add(nose);

  const eyeGeo = new THREE.SphereGeometry(0.045, 6, 6);
  const eyeL = new THREE.Mesh(eyeGeo, mat(COLORS.dark));
  eyeL.position.set(-0.11, 0.16, 0.3);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.11;
  headPivot.add(eyeL, eyeR);

  const earLeft = buildEar(COLORS.earLeft);
  earLeft.position.set(-0.24, 0.28, 0.05);
  earLeft.rotation.z = 0.3;
  headPivot.add(earLeft);

  const earRight = buildEar(COLORS.earRight);
  earRight.position.set(0.24, 0.28, 0.05);
  earRight.rotation.z = -0.3;
  headPivot.add(earRight);

  const legPositions: [number, number][] = [
    [-0.22, 0.16],
    [0.22, 0.16],
    [-0.22, -0.16],
    [0.22, -0.16],
  ];
  const legs = legPositions.map(([x, z]) => {
    const pivot = buildLeg();
    pivot.position.set(x, 0.24, z);
    group.add(pivot);
    return pivot;
  });

  const tail = new THREE.Group();
  tail.position.set(0, 0.62, -0.42);
  const tailMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.28, 2, 6), mat(COLORS.earRight));
  tailMesh.position.y = 0.14;
  tail.add(tailMesh);
  group.add(tail);

  // A few spots for the "Spotted" in Spotted Pup.
  const spotGeo = new THREE.SphereGeometry(0.07, 6, 6);
  const spotPositions: [number, number, number][] = [
    [0.28, 0.62, 0.15],
    [-0.22, 0.42, -0.2],
    [0.1, 0.75, -0.25],
  ];
  for (const [x, y, z] of spotPositions) {
    const spot = new THREE.Mesh(spotGeo, mat(COLORS.spot));
    spot.position.set(x * 1.02, y, z * 1.02);
    spot.scale.z = 0.35;
    spot.lookAt(spot.position.clone().multiplyScalar(2));
    group.add(spot);
  }

  function setPose(morphT: number) {
    const t = THREE.MathUtils.clamp(morphT, 0, 1);
    // Legs swing up and inward, tucking under the belly.
    for (const [i, leg] of legs.entries()) {
      const side = i % 2 === 0 ? -1 : 1;
      leg.rotation.x = THREE.MathUtils.lerp(0, Math.PI * 0.62, t);
      leg.rotation.z = THREE.MathUtils.lerp(0, side * 0.5, t);
      leg.scale.setScalar(THREE.MathUtils.lerp(1, 0.6, t));
    }
    // Ears fold flat against the head.
    earLeft.rotation.z = THREE.MathUtils.lerp(0.3, 1.5, t);
    earRight.rotation.z = THREE.MathUtils.lerp(-0.3, -1.5, t);
    // Tail curls up and in.
    tail.rotation.x = THREE.MathUtils.lerp(0, -2.1, t);
    tail.position.z = THREE.MathUtils.lerp(-0.42, -0.2, t);
    // Head tucks down toward the body's centre.
    headPivot.position.y = THREE.MathUtils.lerp(0.92, 0.62, t);
    headPivot.position.z = THREE.MathUtils.lerp(0.4, 0.12, t);
    headPivot.rotation.x = THREE.MathUtils.lerp(0, 0.9, t);
    // The body itself rounds out a touch more.
    body.scale.set(
      THREE.MathUtils.lerp(1, 1.02, t),
      THREE.MathUtils.lerp(0.92, 1.0, t),
      THREE.MathUtils.lerp(1.05, 1.0, t)
    );
    group.position.y = THREE.MathUtils.lerp(0, -0.08, t);
  }

  function setRunPhase(phase: number, intensity = 1) {
    const swing = Math.sin(phase) * 0.5 * intensity;
    legs[0].rotation.x = swing;
    legs[3].rotation.x = swing;
    legs[1].rotation.x = -swing;
    legs[2].rotation.x = -swing;
    body.position.y = 0.55 + Math.abs(Math.sin(phase * 2)) * 0.04 * intensity;
    headPivot.position.y = 0.92 + Math.sin(phase * 2) * 0.02 * intensity;
    tail.rotation.y = Math.sin(phase * 1.6) * 0.5 * intensity;
    earLeft.rotation.x = Math.sin(phase * 2) * 0.2 * intensity;
    earRight.rotation.x = Math.sin(phase * 2 + 0.3) * 0.2 * intensity;
  }

  function setRoll(angleRad: number) {
    // The overlay camera looks straight down -z, so a ball travelling along
    // the (screen-horizontal) x-axis visually spins around z, like a wheel.
    group.rotation.z = angleRad;
  }

  return { group, legs, ears: [earLeft, earRight], tail, headPivot, setPose, setRunPhase, setRoll };
}
