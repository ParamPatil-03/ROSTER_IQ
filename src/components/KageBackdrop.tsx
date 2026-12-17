"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Ambient dark Kage night WebGL canvas + smooth scroll-driven dim veil.
 * Preserves the moody night temple silhouette, crimson moon, atmospheric haze,
 * subtle particle glow, and scroll-linked camera drift at the hero, while
 * smoothly dimming behind scrolled workspace sections so dense data stays crisp.
 */
export function KageBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const veil = veilRef.current;
    if (!canvas) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
      });
    } catch {
      document.documentElement.classList.add("no-webgl");
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.setClearColor(0x05070a, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05070a);
    scene.fog = new THREE.FogExp2(0x050a0e, 0.0175);

    const camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      200
    );
    camera.position.set(0, 3.3, 19.5);
    camera.lookAt(0, 4.8, -24);

    // Subtle crimson-ember night lighting
    scene.add(new THREE.HemisphereLight(0x2d3a42, 0x05070a, 0.72));
    const moonLight = new THREE.DirectionalLight(0xe85a48, 1.2);
    moonLight.position.set(16, 22, -20);
    scene.add(moonLight);

    const rimLight = new THREE.DirectionalLight(0x6e8fa3, 0.6);
    rimLight.position.set(-14, 12, 16);
    scene.add(rimLight);

    const warmCore = new THREE.PointLight(0xe0231c, 2.2, 34, 1.5);
    warmCore.position.set(0, 8.2, -20);
    scene.add(warmCore);

    // Moon canvas texture (crimson nocturnal disc matching Kage mood)
    const moonCanvas = document.createElement("canvas");
    moonCanvas.width = 512;
    moonCanvas.height = 512;
    const mx = moonCanvas.getContext("2d");
    if (mx) {
      const rg = mx.createRadialGradient(256, 256, 20, 256, 256, 240);
      rg.addColorStop(0, "rgba(255, 138, 114, 0.96)");
      rg.addColorStop(0.55, "rgba(218, 48, 36, 0.85)");
      rg.addColorStop(0.84, "rgba(130, 18, 18, 0.35)");
      rg.addColorStop(1, "rgba(5, 7, 10, 0)");
      mx.fillStyle = rg;
      mx.fillRect(0, 0, 512, 512);
    }
    const moonTex = new THREE.CanvasTexture(moonCanvas);
    const moonMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshBasicMaterial({
        map: moonTex,
        transparent: true,
        depthWrite: false,
        fog: false,
      })
    );
    moonMesh.position.set(9.2, 11.4, -46);
    scene.add(moonMesh);

    // Subtle dark mountain silhouette ridge
    const ridgeGeo = new THREE.PlaneGeometry(140, 26, 36, 4);
    const rPos = ridgeGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const x = rPos.getX(i);
      const y = rPos.getY(i);
      if (y > 0) {
        const crest =
          Math.sin(x * 0.085) * 3.8 +
          Math.cos(x * 0.21 + 1.4) * 2.2 +
          Math.sin(x * 0.42) * 0.9;
        rPos.setY(i, y + crest);
      }
    }
    ridgeGeo.computeVertexNormals();
    const ridge = new THREE.Mesh(
      ridgeGeo,
      new THREE.MeshBasicMaterial({ color: 0x070a0d, fog: true })
    );
    ridge.position.set(0, 1.5, -52);
    scene.add(ridge);

    // Dark wet slate courtyard + reflective sheen
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 110),
      new THREE.MeshStandardMaterial({
        color: 0x090d11,
        roughness: 0.28,
        metalness: 0.35,
      })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    // Architectural obsidian tiered structure & lit schedule windows
    const archGroup = new THREE.Group();
    const slateMat = new THREE.MeshStandardMaterial({
      color: 0x0b1014,
      roughness: 0.65,
      metalness: 0.18,
    });
    const darkBeamMat = new THREE.MeshStandardMaterial({
      color: 0x12181e,
      roughness: 0.45,
      metalness: 0.3,
    });
    const vermilionBeamMat = new THREE.MeshStandardMaterial({
      color: 0x8f1814,
      roughness: 0.42,
      metalness: 0.22,
      emissive: 0x3b0806,
      emissiveIntensity: 0.7,
    });
    const amberPaneMat = new THREE.MeshBasicMaterial({ color: 0xd99b52 });
    const redPaneMat = new THREE.MeshBasicMaterial({ color: 0xe0231c });

    // Stepped stone stair tiers
    for (let s = 0; s < 16; s++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(11 - s * 0.1, 0.28, 1.0),
        slateMat
      );
      step.position.set(0, s * 0.26, -3.5 - s * 0.92);
      archGroup.add(step);
    }

    // Upper sanctuary facade with warm lit grid bays
    const podium = new THREE.Mesh(new THREE.BoxGeometry(36, 4.4, 10), slateMat);
    podium.position.set(0, 2.2, -23);
    archGroup.add(podium);

    const hall = new THREE.Mesh(new THREE.BoxGeometry(16, 4.6, 7.5), slateMat);
    hall.position.set(0, 6.7, -26);
    archGroup.add(hall);

    for (let i = -2; i <= 2; i++) {
      const pane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 2.4),
        i === 1 ? redPaneMat : amberPaneMat
      );
      pane.position.set(i * 2.8, 6.7, -22.2);
      archGroup.add(pane);
    }

    const roofLower = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.45, 10.5), darkBeamMat);
    roofLower.position.set(0, 9.2, -26);
    archGroup.add(roofLower);

    const upperHall = new THREE.Mesh(new THREE.BoxGeometry(10.5, 3.2, 5.5), slateMat);
    upperHall.position.set(0, 11.0, -26);
    archGroup.add(upperHall);

    const roofUpper = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.45, 8.2), darkBeamMat);
    roofUpper.position.set(0, 12.8, -26);
    archGroup.add(roofUpper);

    // Threshold portal columns (crimson lacquer silhouette)
    [-1, 1].forEach((side) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 6.8, 14), vermilionBeamMat);
      col.position.set(side * 3.4, 3.4, -7.8);
      archGroup.add(col);
    });
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.38, 0.52), vermilionBeamMat);
    lintel.position.set(0, 6.5, -7.8);
    archGroup.add(lintel);
    const subLintel = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.24, 0.36), darkBeamMat);
    subLintel.position.set(0, 5.5, -7.8);
    archGroup.add(subLintel);

    scene.add(archGroup);

    // Subtle rising crimson-gold atmospheric embers
    const emberCount = 180;
    const emberPos = new Float32Array(emberCount * 3);
    const emberSpeed = new Float32Array(emberCount);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (Math.random() - 0.5) * 32;
      emberPos[i * 3 + 1] = Math.random() * 14;
      emberPos[i * 3 + 2] = -28 + Math.random() * 34;
      emberSpeed[i] = 0.25 + Math.random() * 0.45;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
    const emberPoints = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({
        color: 0xff6b4a,
        size: 0.085,
        transparent: true,
        opacity: 0.58,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(emberPoints);

    // Pointer parallax & scroll camera progression
    let ptrX = 0;
    let ptrY = 0;
    let curX = 0;
    let curY = 0;
    let scrollNorm = 0;

    const onPointerMove = (e: PointerEvent) => {
      ptrX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      ptrY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    const updateScrollState = () => {
      const sy = window.scrollY || 0;
      const vh = Math.max(1, window.innerHeight);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
      scrollNorm = Math.min(1, sy / maxScroll);

      // Keep hero 100% vivid at scrollY=0, then smoothly dim WebGL background as user reads/works below
      if (veil) {
        const raw = Math.min(1, Math.max(0, (sy - vh * 0.08) / (vh * 0.68)));
        const eased = raw * raw * (3 - 2 * raw);
        veil.style.opacity = (eased * 0.88).toFixed(3);
      }
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      updateScrollState();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    updateScrollState();

    let raf = 0;
    let lastRender = 0;
    const lookTarget = new THREE.Vector3(0, 4.8, -24);

    const renderFrame = (now: number) => {
      raf = requestAnimationFrame(renderFrame);

      // When user is deep in the dense workspace below, cap WebGL updates to ~15fps so UI stays 100% snappy
      const veiled = (window.scrollY || 0) > window.innerHeight * 0.85;
      if (veiled && now - lastRender < 66) return;
      lastRender = now;

      if (!reduceMotion) {
        curX += (ptrX - curX) * 0.05;
        curY += (ptrY - curY) * 0.05;
      }

      const camZ = 19.5 - scrollNorm * 14.0;
      const camY = 3.3 + scrollNorm * 2.6 - curY * 0.35;
      const camX = curX * 0.85;
      camera.position.set(camX, camY, camZ);
      lookTarget.set(curX * 0.4, 4.8 + scrollNorm * 1.4, -24);
      camera.lookAt(lookTarget);

      if (!reduceMotion) {
        const posAttr = emberGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < emberCount; i++) {
          let y = posAttr.getY(i) + emberSpeed[i] * 0.016;
          if (y > 14) y = 0;
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;
      }

      renderer.render(scene, camera);
    };

    if (reduceMotion) {
      renderer.render(scene, camera);
    } else {
      raf = requestAnimationFrame(renderFrame);
    }

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", onResize);
      moonTex.dispose();
      ridgeGeo.dispose();
      emberGeo.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        id="gl"
        aria-hidden="true"
        className="fixed inset-0 w-full h-full pointer-events-none z-0 bg-[#05070a]"
      />
      <div
        ref={veilRef}
        id="gl-veil"
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-[1] bg-[#05070a] opacity-0 transition-opacity duration-150"
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-[2]"
        style={{
          background:
            "radial-gradient(125% 95% at 50% 42%, transparent 45%, rgba(2,4,6,0.58) 100%)",
        }}
      />
    </>
  );
}
