'use client';

import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { usePerformanceTier } from '@/utils/ResponsivePerformanceManager';

const RESERVED_OPENINGS = [-15, -35];
const Z_MIN = -54.0;
const Z_MAX = 11.2;
const Y_MIN = 0.28;
const Y_MAX = 2.28;

// Exact rack front-face planes matching EnterpriseServerRacks.jsx (LED matrix sits at x = ±2.05)
const WALL_HOVER_X = 1.955; // Hover slightly in front of LED matrix so cursors stay crisp with zero Z-fighting
const WALL_CLICK_X = 2.025; // Nudges inward toward server blade when clicking

// Deterministic seeded PRNG so SSR/hydration and renders are stable
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isInOpening(z) {
  return RESERVED_OPENINGS.some((oz) => Math.abs(z - oz) < 2.8);
}

function pickValidZ(rng, anchorZ, spread) {
  for (let i = 0; i < 12; i++) {
    const candidate = Math.max(Z_MIN, Math.min(Z_MAX, anchorZ + (rng() * 2 - 1) * spread));
    if (!isInOpening(candidate)) return candidate;
  }
  return anchorZ;
}

/**
 * Builds a sharp, unmistakable 3D pointer/arrow cursor geometry with its TIP at (0, 0, 0)
 * so click ripples and blade selection reticles emit directly from the pointer tip.
 * Lies in the XY plane facing +Z (oriented onto left/right server walls per instance).
 */
function createCursorGeometry() {
  const shape = new THREE.Shape();
  // Classic sharp UI pointer arrow pointing toward origin (0, 0)
  shape.moveTo(0, 0);
  shape.lineTo(0.0, -0.195);
  shape.lineTo(0.048, -0.148);
  shape.lineTo(0.088, -0.228);
  shape.lineTo(0.118, -0.214);
  shape.lineTo(0.078, -0.134);
  shape.lineTo(0.142, -0.134);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.002,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.006);
  geo.computeVertexNormals();
  return geo;
}

/**
 * ServerCursorSwarm
 * High-performance GPU-instanced swarm of autonomous cursors continuously working on
 * the background data-centre server racks in a seamless loop.
 *
 * Each cursor cycles infinitely through:
 *   1. Glide  — smoothly travels across rack faces to a target compute blade
 *   2. Work   — subtly hovers/scans a server slot as if inspecting or patching
 *   3. Click  — taps inward against the rack face, emitting a ripple ring & focus reticle
 *
 * Only 4 instanced draw calls for the entire swarm. Zero React re-renders.
 */
export default function ServerCursorSwarm({
  scrollProgress = 0,
  scrollProgressRef,
}) {
  const tierState = usePerformanceTier();
  const isLowTier = tierState.tier === 'low';
  const cursorCount = isLowTier ? 36 : 84;

  const cursorMeshRef = useRef();
  const rippleMeshRef = useRef();
  const reticleMeshRef = useRef();
  const dotMeshRef = useRef();

  const isReducedMotionRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    isReducedMotionRef.current = mq.matches;
    const onChange = (e) => {
      isReducedMotionRef.current = e.matches;
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const cursorGeo = useMemo(() => createCursorGeometry(), []);
  useEffect(() => {
    return () => {
      cursorGeo.dispose();
    };
  }, [cursorGeo]);

  // Seeded swarm state (mutated directly in useFrame — zero GC allocations)
  const agents = useMemo(() => {
    const rng = mulberry32(42197);
    const list = [];

    // Spread cursors evenly along both corridor walls and all 3 rack clusters
    const palette = [
      new THREE.Color('#FFFFFF'),
      new THREE.Color('#E2E8F0'),
      new THREE.Color('#CBD5E1'),
      new THREE.Color('#BAE6FD'),
    ];

    for (let i = 0; i < cursorCount; i++) {
      const side = i % 2 === 0 ? -1 : 1; // -1 = left rack wall, +1 = right rack wall
      const t = i / Math.max(1, cursorCount - 1);
      // Anchor along the whole corridor Z with slight jitter
      let anchorZ = Z_MAX - t * (Z_MAX - Z_MIN);
      if (isInOpening(anchorZ)) {
        anchorZ += anchorZ > -25 ? 3.2 : -3.2;
      }
      anchorZ = Math.max(Z_MIN, Math.min(Z_MAX, anchorZ));

      const startZ = pickValidZ(rng, anchorZ, 4.2);
      const startY = Y_MIN + rng() * (Y_MAX - Y_MIN);
      const targetZ = pickValidZ(rng, anchorZ, 4.8);
      const targetY = Y_MIN + rng() * (Y_MAX - Y_MIN);

      // Stagger initial phases so the whole swarm looks alive on frame 1
      const initRoll = rng();
      const phase = initRoll < 0.55 ? 'move' : initRoll < 0.85 ? 'work' : 'click';

      list.push({
        side,
        anchorZ,
        z: startZ,
        y: startY,
        startZ,
        startY,
        targetZ,
        targetY,
        phase,
        timer: rng() * 0.8,
        duration: phase === 'move' ? 0.9 + rng() * 1.4 : phase === 'work' ? 0.5 + rng() * 1.1 : 0.42,
        scale: 0.78 + rng() * 0.46,
        tiltSeed: rng() * Math.PI * 2,
        color: palette[Math.floor(rng() * palette.length)],
        rippleZ: startZ,
        rippleY: startY,
        rippleAge: phase === 'click' ? rng() * 0.35 : 99,
        rippleDuration: 0.65 + rng() * 0.25,
        clickDepth: 0,
        workOffsetZ: 0,
        workOffsetY: 0,
        nextRngState: 1000 + i * 97,
      });
    }
    return list;
  }, [cursorCount]);

  // Fast inline PRNG per agent inside useFrame (zero allocations)
  const agentRand = (agent) => {
    let x = (agent.nextRngState + 0x6d2b79f5) | 0;
    agent.nextRngState = x;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Pre-allocated scratch Object3D (zero GC in useFrame)
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const rippleDummy = useMemo(() => new THREE.Object3D(), []);
  const reticleDummy = useMemo(() => new THREE.Object3D(), []);
  const dotDummy = useMemo(() => new THREE.Object3D(), []);

  // Initialize instance colors once
  useEffect(() => {
    if (!cursorMeshRef.current) return;
    for (let i = 0; i < agents.length; i++) {
      cursorMeshRef.current.setColorAt(i, agents[i].color);
    }
    if (cursorMeshRef.current.instanceColor) {
      cursorMeshRef.current.instanceColor.needsUpdate = true;
    }
    if (rippleMeshRef.current) {
      for (let i = 0; i < agents.length; i++) {
        rippleMeshRef.current.setColorAt(i, agents[i].color);
      }
      if (rippleMeshRef.current.instanceColor) {
        rippleMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
    if (reticleMeshRef.current) {
      for (let i = 0; i < agents.length; i++) {
        reticleMeshRef.current.setColorAt(i, agents[i].color);
      }
      if (reticleMeshRef.current.instanceColor) {
        reticleMeshRef.current.instanceColor.needsUpdate = true;
      }
    }
  }, [agents]);

  useFrame(({ clock }, delta) => {
    const cursorMesh = cursorMeshRef.current;
    const rippleMesh = rippleMeshRef.current;
    const reticleMesh = reticleMeshRef.current;
    const dotMesh = dotMeshRef.current;
    if (!cursorMesh || !rippleMesh || !reticleMesh || !dotMesh) return;

    const dt = isReducedMotionRef.current ? 0 : Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    // Gentle emphasis near current camera depth (optional soft scale boost keeps distant swarm calm)
    const rawP = scrollProgressRef?.current !== undefined ? scrollProgressRef.current : scrollProgress;
    const focusZ = 8.0 - Math.max(0, Math.min(1, rawP)) * 52.0;

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      a.timer += dt;
      a.rippleAge += dt;

      if (a.phase === 'move') {
        const u = Math.min(1, a.timer / Math.max(0.05, a.duration));
        // Smooth cubic ease-in-out
        const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        const arc = Math.sin(u * Math.PI) * 0.045 * (i % 2 === 0 ? 1 : -1);
        a.z = a.startZ + (a.targetZ - a.startZ) * ease;
        a.y = a.startY + (a.targetY - a.startY) * ease + arc;
        a.clickDepth *= Math.exp(-dt * 14);
        a.workOffsetZ = 0;
        a.workOffsetY = 0;

        if (u >= 1) {
          a.z = a.targetZ;
          a.y = a.targetY;
          a.phase = 'work';
          a.timer = 0;
          a.duration = 0.45 + agentRand(a) * 0.9;
        }
      } else if (a.phase === 'work') {
        const u = Math.min(1, a.timer / Math.max(0.05, a.duration));
        // Subtle scanning/editing micro-motion on the rack face
        a.workOffsetZ = Math.sin(t * 9.0 + a.tiltSeed) * 0.022;
        a.workOffsetY = Math.cos(t * 7.2 + a.tiltSeed) * 0.016;
        a.clickDepth *= Math.exp(-dt * 14);

        if (u >= 1) {
          a.phase = 'click';
          a.timer = 0;
          a.duration = 0.34 + agentRand(a) * 0.16;
          a.rippleZ = a.z + a.workOffsetZ;
          a.rippleY = a.y + a.workOffsetY;
          a.rippleAge = 0;
        }
      } else {
        // 'click' phase: tap inward against the server blade and trigger ripple
        const u = Math.min(1, a.timer / Math.max(0.05, a.duration));
        const tap = Math.sin(u * Math.PI);
        a.clickDepth = tap;

        if (u >= 1) {
          // Loop to a new rack slot within the cursor's working zone (keeps full corridor populated)
          a.startZ = a.z;
          a.startY = a.y;
          let nz = a.anchorZ + (agentRand(a) * 2 - 1) * 5.2;
          nz = Math.max(Z_MIN, Math.min(Z_MAX, nz));
          if (isInOpening(nz)) {
            nz = nz > -25 ? Math.max(Z_MIN, nz - 3.6) : Math.min(Z_MAX, nz + 3.6);
          }
          a.targetZ = nz;
          a.targetY = Y_MIN + agentRand(a) * (Y_MAX - Y_MIN);
          a.phase = 'move';
          a.timer = 0;
          a.duration = 0.85 + agentRand(a) * 1.35;
        }
      }

      // Compute position on left (-1) or right (+1) rack face
      const isLeft = a.side === -1;
      const baseX = WALL_HOVER_X + (WALL_CLICK_X - WALL_HOVER_X) * a.clickDepth;
      const x = isLeft ? -baseX : baseX;
      const z = a.z + a.workOffsetZ;
      const y = a.y + a.workOffsetY;

      // Subtle boost when inside the active corridor band (keeps background alive everywhere)
      const dist = Math.abs(z - focusZ);
      const proximityBoost = dist < 16 ? 1.0 + (1 - dist / 16) * 0.22 : 0.92;
      const clickPunch = 1 - a.clickDepth * 0.16;
      const finalScale = a.scale * proximityBoost * clickPunch;

      // Orient cursor flat against the server wall facing into the center corridor
      const wallRotY = isLeft ? Math.PI / 2 : -Math.PI / 2;
      const subtleRoll =
        a.phase === 'move'
          ? Math.sin(t * 2.4 + a.tiltSeed) * 0.08
          : Math.sin(t * 5.0 + a.tiltSeed) * 0.04;

      dummy.position.set(x, y, z);
      dummy.rotation.set(subtleRoll, wallRotY, 0);
      dummy.scale.set(finalScale, finalScale, finalScale);
      dummy.updateMatrix();
      cursorMesh.setMatrixAt(i, dummy.matrix);

      // Tiny crisp glowing tip dot directly at cursor tip (highlights active point)
      const dotX = isLeft ? x + 0.014 : x - 0.014;
      const dotScale = (a.phase === 'work' || a.phase === 'click' ? 1.35 : 0.72) * finalScale;
      dotDummy.position.set(dotX, y, z);
      dotDummy.rotation.set(0, wallRotY, 0);
      dotDummy.scale.set(dotScale, dotScale, dotScale);
      dotDummy.updateMatrix();
      dotMesh.setMatrixAt(i, dotDummy.matrix);

      // Expanding click ripple ring right on the rack face
      const rippleX = isLeft ? -2.028 : 2.028;
      if (a.rippleAge < a.rippleDuration) {
        const ru = a.rippleAge / a.rippleDuration;
        const rEase = 1 - Math.pow(1 - ru, 3);
        const ringScale = 0.25 + rEase * 2.15;
        // Fade ring out smoothly by thinning scale toward the end
        const visibleScale = ru > 0.85 ? ringScale * ((1 - ru) / 0.15) : ringScale;
        rippleDummy.position.set(rippleX, a.rippleY, a.rippleZ);
        rippleDummy.rotation.set(0, wallRotY, 0);
        rippleDummy.scale.set(visibleScale, visibleScale, 1);
        rippleDummy.updateMatrix();
      } else {
        rippleDummy.position.set(0, -100, 0);
        rippleDummy.scale.set(0, 0, 0);
        rippleDummy.updateMatrix();
      }
      rippleMesh.setMatrixAt(i, rippleDummy.matrix);

      // Sharp square selection reticle while hovering/working or right after clicking a blade
      if (a.phase === 'work' || a.phase === 'click') {
        const retScale = (0.78 + Math.sin(t * 10 + a.tiltSeed) * 0.06) * proximityBoost;
        reticleDummy.position.set(rippleX, y, z);
        reticleDummy.rotation.set(0, wallRotY, Math.PI / 4);
        reticleDummy.scale.set(retScale, retScale, 1);
        reticleDummy.updateMatrix();
      } else {
        reticleDummy.position.set(0, -100, 0);
        reticleDummy.scale.set(0, 0, 0);
        reticleDummy.updateMatrix();
      }
      reticleMesh.setMatrixAt(i, reticleDummy.matrix);
    }

    cursorMesh.instanceMatrix.needsUpdate = true;
    dotMesh.instanceMatrix.needsUpdate = true;
    rippleMesh.instanceMatrix.needsUpdate = true;
    reticleMesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group name="server-cursor-swarm">
      {/* 1. 3D Pointer Cursor Swarm (crisp luminous monochrome arrows) */}
      <instancedMesh
        ref={cursorMeshRef}
        args={[cursorGeo, undefined, cursorCount]}
        frustumCulled={false}
      >
        <meshBasicMaterial
          color="#FFFFFF"
          transparent
          opacity={0.95}
          toneMapped={false}
        />
      </instancedMesh>

      {/* 2. Glowing Tip Spark Dots */}
      <instancedMesh
        ref={dotMeshRef}
        args={[undefined, undefined, cursorCount]}
        frustumCulled={false}
      >
        <circleGeometry args={[0.022, 8]} />
        <meshBasicMaterial
          color="#FFFFFF"
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>

      {/* 3. Expanding Click Ripple Rings on Server Blades */}
      <instancedMesh
        ref={rippleMeshRef}
        args={[undefined, undefined, cursorCount]}
        frustumCulled={false}
      >
        <ringGeometry args={[0.095, 0.12, 20]} />
        <meshBasicMaterial
          color="#FFFFFF"
          transparent
          opacity={0.55}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>

      {/* 4. Active Blade Work Reticles (Diamond/Square Lock-On Frame) */}
      <instancedMesh
        ref={reticleMeshRef}
        args={[undefined, undefined, cursorCount]}
        frustumCulled={false}
      >
        <ringGeometry args={[0.075, 0.09, 4]} />
        <meshBasicMaterial
          color="#FFFFFF"
          transparent
          opacity={0.42}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}
