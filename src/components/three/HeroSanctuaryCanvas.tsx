"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

export function HeroSanctuaryCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return;
    }

    const width = container.clientWidth || 400;
    const height = container.clientHeight || 400;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000000, 0.028);

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
    camera.position.set(0, 1.0, 7.2);

    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    container.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambientLight);

    const keyLight = new THREE.PointLight(0xffffff, 4.0, 30);
    keyLight.position.set(4, 5, -2);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xd4d4d4, 3.0, 25);
    rimLight.position.set(-5, -2, 2);
    scene.add(rimLight);

    const masterGroup = new THREE.Group();
    scene.add(masterGroup);

    // 1. Levitating Knowledge Crystal (Monochrome)
    const crystalGeo = new THREE.OctahedronGeometry(1.45, 0);
    const crystalMat = new THREE.MeshPhongMaterial({
      color: 0xd4d4d4,
      emissive: 0x171717,
      specular: 0xffffff,
      shininess: 95,
      transparent: true,
      opacity: 0.9,
      flatShading: true,
    });
    const crystalMesh = new THREE.Mesh(crystalGeo, crystalMat);
    crystalMesh.position.set(0, 0.4, 0);
    masterGroup.add(crystalMesh);

    const cageGeo = new THREE.IcosahedronGeometry(1.95, 1);
    const cageMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    cageMesh.position.copy(crystalMesh.position);
    masterGroup.add(cageMesh);

    // 2. Concentric Horizon Rings
    const ringGeo1 = new THREE.TorusGeometry(3.0, 0.025, 16, 100);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI / 2.3;
    masterGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.45, 0.02, 16, 100);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: 0xa3a3a3,
      transparent: true,
      opacity: 0.5,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI / 3;
    ring2.rotation.y = Math.PI / 6;
    masterGroup.add(ring2);

    // 3. Orbiting Study Pods / Tablets
    const podGroup = new THREE.Group();
    const podGeo = new THREE.BoxGeometry(0.46, 0.64, 0.06);
    const podMat = new THREE.MeshPhongMaterial({
      color: 0x404040,
      emissive: 0x141414,
      specular: 0xffffff,
      shininess: 70,
    });

    const pods: {
      mesh: THREE.Mesh;
      angle: number;
      speed: number;
      yBase: number;
      radius: number;
    }[] = [];

    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      const radius = 3.35 + (i % 2) * 0.7;
      const pod = new THREE.Mesh(podGeo, podMat);
      const yBase = Math.sin(i * 1.5) * 0.85 - 0.1;
      pod.position.set(Math.cos(angle) * radius, yBase, Math.sin(angle) * radius);
      pod.rotation.set((i % 3) * 0.12, angle + Math.PI / 2, (i % 2) * 0.1);
      podGroup.add(pod);
      pods.push({
        mesh: pod,
        angle,
        speed: 0.0028 + (i % 3) * 0.0014,
        yBase,
        radius,
      });
    }
    masterGroup.add(podGroup);

    // 4. Ambient Monochrome Dust Motes
    const particleCount = 220;
    const particleGeo = new THREE.BufferGeometry();
    const particlePos = new Float32Array(particleCount * 3);
    const particleColors = new Float32Array(particleCount * 3);

    const col1 = new THREE.Color(0xffffff);
    const col2 = new THREE.Color(0xb0b0b0);
    const col3 = new THREE.Color(0x737373);

    for (let i = 0; i < particleCount; i++) {
      particlePos[i * 3] = (Math.random() - 0.5) * 14;
      particlePos[i * 3 + 1] = (Math.random() - 0.5) * 12;
      particlePos[i * 3 + 2] = (Math.random() - 0.5) * 10;

      const choice = Math.random();
      const c = choice < 0.4 ? col1 : choice < 0.78 ? col2 : col3;
      particleColors[i * 3] = c.r;
      particleColors[i * 3 + 1] = c.g;
      particleColors[i * 3 + 2] = c.b;
    }

    particleGeo.setAttribute("position", new THREE.BufferAttribute(particlePos, 3));
    particleGeo.setAttribute("color", new THREE.BufferAttribute(particleColors, 3));

    const particleMat = new THREE.PointsMaterial({
      size: 0.075,
      vertexColors: true,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    let targetMouseX = 0;
    let targetMouseY = 0;
    let mouseX = 0;
    let mouseY = 0;

    const onPointerMove = (e: MouseEvent | TouchEvent) => {
      const clientX =
        "touches" in e ? (e.touches[0]?.clientX ?? 0) : e.clientX;
      const clientY =
        "touches" in e ? (e.touches[0]?.clientY ?? 0) : e.clientY;
      targetMouseX = (clientX / window.innerWidth - 0.5) * 1.4;
      targetMouseY = (clientY / window.innerHeight - 0.5) * 1.1;
    };

    window.addEventListener("mousemove", onPointerMove, { passive: true });
    window.addEventListener("touchmove", onPointerMove, { passive: true });

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(entry.contentRect.width, 1);
      const h = Math.max(entry.contentRect.height, 1);
      camera.aspect = w / h;
      camera.fov = w < 500 ? 70 : 60;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let animFrameId = 0;

    const animate = () => {
      animFrameId = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      mouseX += (targetMouseX - mouseX) * 0.05;
      mouseY += (targetMouseY - mouseY) * 0.05;

      crystalMesh.rotation.y = elapsedTime * 0.42;
      crystalMesh.rotation.x = Math.sin(elapsedTime * 0.5) * 0.2;
      crystalMesh.position.y = 0.4 + Math.sin(elapsedTime * 1.2) * 0.16;

      cageMesh.rotation.y = -elapsedTime * 0.24;
      cageMesh.rotation.z = Math.cos(elapsedTime * 0.3) * 0.15;
      cageMesh.position.y = crystalMesh.position.y;

      ring1.rotation.z = elapsedTime * 0.15;
      ring2.rotation.z = -elapsedTime * 0.18;

      pods.forEach((p, idx) => {
        p.angle += p.speed;
        p.mesh.position.x = Math.cos(p.angle) * p.radius;
        p.mesh.position.z = Math.sin(p.angle) * p.radius;
        p.mesh.position.y = p.yBase + Math.sin(elapsedTime * 1.5 + idx) * 0.14;
        p.mesh.rotation.y = p.angle + Math.PI / 2;
      });

      particles.rotation.y = elapsedTime * 0.03;
      particles.rotation.x = Math.sin(elapsedTime * 0.02) * 0.05;

      camera.position.x += (mouseX * 1.15 - camera.position.x) * 0.04;
      camera.position.y += (-mouseY * 0.75 + 1.0 - camera.position.y) * 0.04;
      camera.lookAt(0, 0.35, 0);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animFrameId);
      resizeObserver.disconnect();
      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("touchmove", onPointerMove);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      crystalGeo.dispose();
      crystalMat.dispose();
      cageGeo.dispose();
      cageMat.dispose();
      ringGeo1.dispose();
      ringMat1.dispose();
      ringGeo2.dispose();
      ringMat2.dispose();
      podGeo.dispose();
      podMat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="h-full w-full"
    />
  );
}
