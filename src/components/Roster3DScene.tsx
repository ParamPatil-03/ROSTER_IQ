"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

interface Roster3DSceneProps {
  activeFocus: number; // -1 default, 0..3 highlights pod/conflict/arc groups
  scrollProgress: number; // 0..1 across landing page
}

export function Roster3DScene({
  activeFocus,
  scrollProgress,
}: Roster3DSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef(activeFocus);
  const scrollRef = useRef(scrollProgress);

  useEffect(() => {
    focusRef.current = activeFocus;
  }, [activeFocus]);

  useEffect(() => {
    scrollRef.current = scrollProgress;
  }, [scrollProgress]);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    const getSize = () => ({
      w: Math.max(host.clientWidth, 1),
      h: Math.max(host.clientHeight, 1),
    });

    const { w: initW, h: initH } = getSize();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initW, initH);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 100);
    camera.position.set(6.8, 5.6, 8.4);
    camera.lookAt(0, 0.4, 0);

    // Warm studio daylight rig
    const hemi = new THREE.HemisphereLight(0xfbf8f1, 0xcfc7b4, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.65);
    keyLight.position.set(7, 11, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const skyFill = new THREE.DirectionalLight(0x8ccbf5, 0.85);
    skyFill.position.set(-7, 5, -5);
    scene.add(skyFill);

    const warmRim = new THREE.PointLight(0xd9481c, 0.7, 14);
    warmRim.position.set(3.2, 2.5, 3.2);
    scene.add(warmRim);

    const root = new THREE.Group();
    scene.add(root);

    // 1. Supply & Demand Architectural Plinths
    const creamMat = new THREE.MeshStandardMaterial({
      color: 0xf6f3ec,
      roughness: 0.65,
      metalness: 0.04,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xe3dccd,
      roughness: 0.75,
      metalness: 0.04,
    });
    const inkMat = new THREE.MeshStandardMaterial({
      color: 0x161513,
      roughness: 0.4,
      metalness: 0.25,
    });

    const supplyBase = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.26, 4.4),
      stoneMat
    );
    supplyBase.position.y = -0.32;
    supplyBase.receiveShadow = true;
    supplyBase.castShadow = true;
    root.add(supplyBase);

    const demandDeck = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 0.22, 4.0),
      creamMat
    );
    demandDeck.position.y = -0.06;
    demandDeck.receiveShadow = true;
    demandDeck.castShadow = true;
    root.add(demandDeck);

    // Subtle crisp ink wireframe border on the deck
    const deckEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(5.42, 0.23, 4.02)),
      new THREE.LineBasicMaterial({ color: 0x161513, transparent: true, opacity: 0.28 })
    );
    deckEdges.position.y = -0.06;
    root.add(deckEdges);

    // 2. 5 Pods × 7 Days Shift Tiles (35 interactive 3D roster blocks)
    const tileMatOk = new THREE.MeshStandardMaterial({
      color: 0xfbf8f1,
      roughness: 0.45,
      metalness: 0.05,
    });
    const tileMatSky = new THREE.MeshStandardMaterial({
      color: 0x8ccbf5,
      roughness: 0.35,
      metalness: 0.08,
    });
    const tileMatOff = new THREE.MeshStandardMaterial({
      color: 0xcfc7b4,
      roughness: 0.7,
      metalness: 0.02,
    });
    const tileMatMin = new THREE.MeshStandardMaterial({
      color: 0xec7a4e,
      roughness: 0.38,
      metalness: 0.1,
    });
    const tileMatGap = new THREE.MeshStandardMaterial({
      color: 0xd9481c,
      roughness: 0.3,
      metalness: 0.12,
      emissive: 0xae330f,
      emissiveIntensity: 0.22,
    });

    interface TileMeta {
      mesh: THREE.Mesh;
      baseY: number;
      baseScaleY: number;
      podIndex: number;
      dayIndex: number;
      kind: "OK" | "SKY" | "OFF" | "MIN" | "GAP";
      phase: number;
    }

    const tiles: TileMeta[] = [];
    const podCount = 5;
    const dayCount = 7;

    // Pattern matching our June 2026 mock: Sunday column off/365 gap, Monday peak, midweek leave gap
    const pattern: TileMeta["kind"][][] = [
      ["OK", "SKY", "GAP", "OK", "SKY", "OK", "GAP"], // Pod Alpha (Kaveri 365 + Ananya leave)
      ["SKY", "OK", "OK", "GAP", "OK", "MIN", "OFF"], // Pod Beta (Karthik ripple)
      ["OK", "MIN", "SKY", "OK", "OK", "MIN", "OFF"], // Pod Gamma
      ["MIN", "OK", "GAP", "SKY", "OK", "OK", "OFF"], // Pod Delta (Verve comp-off)
      ["SKY", "OK", "OK", "OK", "SKY", "OK", "OFF"], // Pod Epsilon
    ];

    for (let r = 0; r < podCount; r++) {
      for (let c = 0; c < dayCount; c++) {
        const kind = pattern[r][c];
        const mat =
          kind === "GAP"
            ? tileMatGap
            : kind === "MIN"
              ? tileMatMin
              : kind === "SKY"
                ? tileMatSky
                : kind === "OFF"
                  ? tileMatOff
                  : tileMatOk;

        const h =
          kind === "GAP"
            ? 0.62
            : kind === "MIN"
              ? 0.44
              : kind === "SKY"
                ? 0.36
                : kind === "OFF"
                  ? 0.14
                  : 0.28;

        const geo = new THREE.BoxGeometry(0.58, 1, 0.58);
        const mesh = new THREE.Mesh(geo, mat);
        const x = (c - (dayCount - 1) / 2) * 0.68;
        const z = (r - (podCount - 1) / 2) * 0.68;
        mesh.scale.y = h;
        mesh.position.set(x, 0.06 + h / 2, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        root.add(mesh);

        // Crisp subtle ink outline on conflict & sky tiles
        if (kind === "GAP" || kind === "SKY") {
          const edge = new THREE.LineSegments(
            new THREE.EdgesGeometry(geo),
            new THREE.LineBasicMaterial({
              color: 0x161513,
              transparent: true,
              opacity: kind === "GAP" ? 0.55 : 0.22,
            })
          );
          mesh.add(edge);
        }

        tiles.push({
          mesh,
          baseY: 0.06 + h / 2,
          baseScaleY: h,
          podIndex: r,
          dayIndex: c,
          kind,
          phase: r * 0.8 + c * 0.45,
        });
      }
    }

    // 3. Supply <-> Demand Routing Arcs (Multi-brand & Backup connections)
    const arcConfigs = [
      {
        pts: [
          new THREE.Vector3(-2.0, 0.4, -1.36),
          new THREE.Vector3(-0.6, 1.85, -0.4),
          new THREE.Vector3(0.68, 0.5, 0.68),
        ],
        color: 0xd9481c,
        radius: 0.032,
      },
      {
        pts: [
          new THREE.Vector3(-1.36, 0.38, 0.68),
          new THREE.Vector3(0.2, 1.55, 0.0),
          new THREE.Vector3(2.04, 0.65, -1.36),
        ],
        color: 0x8ccbf5,
        radius: 0.028,
      },
      {
        pts: [
          new THREE.Vector3(0.0, 0.42, -0.68),
          new THREE.Vector3(0.9, 1.4, 0.3),
          new THREE.Vector3(1.36, 0.35, 1.36),
        ],
        color: 0x161513,
        radius: 0.022,
      },
    ];

    const arcMeshes: THREE.Mesh[] = [];
    arcConfigs.forEach((cfg) => {
      const curve = new THREE.QuadraticBezierCurve3(
        cfg.pts[0],
        cfg.pts[1],
        cfg.pts[2]
      );
      const tube = new THREE.TubeGeometry(curve, 36, cfg.radius, 8, false);
      const mat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        roughness: 0.35,
        metalness: 0.15,
      });
      const m = new THREE.Mesh(tube, mat);
      m.castShadow = true;
      root.add(m);
      arcMeshes.push(m);
    });

    // 4. Orbital Eligibility Ring & Pod Nodes
    const orbitGroup = new THREE.Group();
    orbitGroup.position.y = 0.75;
    orbitGroup.rotation.x = 0.18;
    orbitGroup.rotation.z = -0.1;
    root.add(orbitGroup);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.45, 0.018, 10, 96),
      inkMat
    );
    ring.rotation.x = Math.PI / 2;
    orbitGroup.add(ring);

    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const node = new THREE.Mesh(
        new THREE.SphereGeometry(i === 0 ? 0.11 : 0.085, 16, 16),
        i === 0 ? tileMatGap : i % 2 === 1 ? tileMatSky : inkMat
      );
      node.position.set(Math.cos(a) * 3.45, 0, Math.sin(a) * 3.45);
      orbitGroup.add(node);
    }

    // Pointer tracking
    let targetMx = 0;
    let targetMy = 0;
    let mx = 0;
    let my = 0;

    const onPointerMove = (e: PointerEvent) => {
      targetMx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      targetMy = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const ro = new ResizeObserver(() => {
      const { w, h } = getSize();
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(host);

    let rafId = 0;
    let clock = 0;
    let prev = performance.now();

    const animate = (now: number) => {
      const dt = Math.min((now - prev) / 1000, 0.05);
      prev = now;
      if (!reducedMotion) {
        clock += dt;
      }

      mx += (targetMx - mx) * Math.min(1, dt * 4);
      my += (targetMy - my) * Math.min(1, dt * 4);

      const s = scrollRef.current;
      const focus = focusRef.current;

      // Gentle architectural camera & root motion
      const baseRotY = -0.35 + s * 0.7 + mx * 0.14;
      const baseRotX = 0.05 + my * 0.06;
      root.rotation.y += (baseRotY - root.rotation.y) * Math.min(1, dt * 5);
      root.rotation.x += (baseRotX - root.rotation.x) * Math.min(1, dt * 5);

      if (!reducedMotion) {
        orbitGroup.rotation.y = clock * 0.16;
      }

      // Animate shift tiles gently, emphasizing conflict tiles or active focus
      tiles.forEach((t) => {
        let boost = 1;
        if (focus === 0 && t.kind === "SKY") boost = 1.35;
        else if (focus === 1 && t.kind === "OK") boost = 1.25;
        else if (focus === 2 && t.kind === "GAP") boost = 1.45;
        else if (focus === 3 && t.podIndex === 0) boost = 1.35;

        const pulse = reducedMotion
          ? 0
          : t.kind === "GAP"
            ? Math.sin(clock * 2.6 + t.phase) * 0.06
            : Math.sin(clock * 1.1 + t.phase) * 0.02;

        const targetScale = t.baseScaleY * boost + pulse;
        t.mesh.scale.y += (targetScale - t.mesh.scale.y) * Math.min(1, dt * 6);
        t.mesh.position.y = 0.06 + t.mesh.scale.y / 2;
      });

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[360px] select-none"
      aria-label="Interactive 3D Roster Scheduling Matrix"
    />
  );
}
